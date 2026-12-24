import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { VIEWPORT_PROFILES, makeDiagnostic } from "./spec.mjs";
export function findChromiumBinary() {
    const localAppData = process.env["LOCALAPPDATA"];
    if (localAppData) {
        const pwDir = join(localAppData, "ms-playwright");
        if (existsSync(pwDir)) {
            const entries = readdirSync(pwDir).sort().reverse();
            for (const e of entries) {
                if (e.startsWith("chromium_headless_shell-")) {
                    const p = join(pwDir, e, "chrome-headless-shell-win64", "chrome-headless-shell.exe");
                    if (existsSync(p))
                        return p;
                }
                if (e.startsWith("chromium-")) {
                    const p = join(pwDir, e, "chrome-win64", "chrome.exe");
                    if (existsSync(p))
                        return p;
                    const p2 = join(pwDir, e, "chrome-win", "chrome.exe");
                    if (existsSync(p2))
                        return p2;
                }
            }
        }
    }
    const candidates = [
        process.env["HTMA_BROWSER_PATH"],
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        "/usr/bin/chromium",
        "/usr/bin/google-chrome",
    ].filter((x) => Boolean(x));
    for (const c of candidates) {
        if (existsSync(c))
            return c;
    }
    return null;
}
class CdpClient {
    ws;
    nextId = 1;
    pending = new Map();
    constructor(ws) {
        this.ws = ws;
        ws.addEventListener("message", (ev) => {
            const msg = JSON.parse(String(ev.data));
            if (msg.id && this.pending.has(msg.id)) {
                const p = this.pending.get(msg.id);
                this.pending.delete(msg.id);
                if (msg.error)
                    p.reject(new Error(msg.error.message));
                else
                    p.resolve(msg.result);
            }
        });
    }
    send(method, params = {}) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, {
                resolve: (v) => resolve((v ?? {})),
                reject,
            });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }
    close() {
        try {
            this.ws.close();
        }
        catch {
            // ignore
        }
    }
}
async function openCdp(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Timed out connecting to Chromium CDP.")), 10000);
        ws.addEventListener("open", () => {
            clearTimeout(timer);
            resolve();
        });
        ws.addEventListener("error", (err) => {
            clearTimeout(timer);
            reject(new Error(`CDP WebSocket error: ${String(err)}`));
        });
    });
    return new CdpClient(ws);
}
async function waitForDevToolsPort(proc) {
    return new Promise((resolve, reject) => {
        let buf = "";
        const timer = setTimeout(() => reject(new Error(`Timed out starting Chromium. stderr=${buf}`)), 15000);
        const onData = (chunk) => {
            buf += chunk.toString("utf8");
            const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
            if (m) {
                clearTimeout(timer);
                resolve(Number(m[1]));
            }
        };
        proc.stderr?.on("data", onData);
        proc.stdout?.on("data", onData);
        proc.once("exit", (code) => {
            clearTimeout(timer);
            reject(new Error(`Chromium exited early with code ${code}. output=${buf}`));
        });
    });
}
function percentile(values, p) {
    if (values.length === 0)
        return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return Number(sorted[idx].toFixed(2));
}
export async function runBrowserProbeOnPages(pages, browserPathOverride) {
    const browserPath = browserPathOverride ?? findChromiumBinary();
    if (!browserPath) {
        throw new Error("No Chromium/Chrome/Edge binary found for HTMA browser oracle.");
    }
    // Serve all pages from a single ephemeral localhost server & reuse ONE Chromium process!
    const assetMap = new Map();
    for (const p of pages)
        assetMap.set(p.key, p.built);
    const server = createServer((req, res) => {
        const url = (req.url ?? "/").split("?")[0];
        const parts = url.split("/").filter(Boolean);
        const key = parts[0] ?? "";
        const file = parts[1] ?? "index.html";
        const entry = assetMap.get(key);
        if (!entry) {
            res.writeHead(404);
            res.end("Not found");
            return;
        }
        if (file === "styles.css") {
            res.writeHead(200, { "content-type": "text/css; charset=utf-8" });
            res.end(entry.css);
        }
        else if (file === "runtime.js") {
            res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
            res.end(entry.runtimeJs);
        }
        else {
            res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
            res.end(entry.html);
        }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const port = server.address().port;
    const isHeadlessShell = browserPath.toLowerCase().includes("headless-shell");
    const args = [
        ...(isHeadlessShell ? [] : ["--headless=new"]),
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-background-networking",
        "--disable-extensions",
        "--remote-debugging-port=0",
        "about:blank",
    ];
    const proc = spawn(browserPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    const results = {};
    try {
        const dbgPort = await waitForDevToolsPort(proc);
        const targetsRes = await fetch(`http://127.0.0.1:${dbgPort}/json/list`);
        const targets = (await targetsRes.json());
        const pageTarget = targets.find((t) => t.type === "page") ?? targets[0];
        if (!pageTarget)
            throw new Error("No Chromium page target available.");
        const cdp = await openCdp(pageTarget.webSocketDebuggerUrl);
        try {
            await cdp.send("Page.enable");
            await cdp.send("Runtime.enable");
            for (const page of pages) {
                const pageSnaps = {};
                const url = `http://127.0.0.1:${port}/${encodeURIComponent(page.key)}/index.html`;
                await cdp.send("Page.navigate", { url });
                await new Promise((r) => setTimeout(r, 80));
                for (const vp of page.profiles) {
                    await cdp.send("Emulation.setDeviceMetricsOverride", {
                        width: vp.width,
                        height: vp.height,
                        deviceScaleFactor: 1,
                        mobile: vp.pointer === "coarse",
                    });
                    await cdp.send("Emulation.setTouchEmulationEnabled", {
                        enabled: vp.pointer === "coarse",
                        maxTouchPoints: vp.pointer === "coarse" ? 5 : 1,
                    });
                    await cdp.send("Emulation.setEmulatedMedia", {
                        features: [
                            { name: "pointer", value: vp.pointer },
                            { name: "hover", value: vp.hover ? "hover" : "none" },
                        ],
                    });
                    // Simulate device safe-area insets matching the declared viewport profile!
                    await cdp.send("Runtime.evaluate", {
                        expression: `(() => {
              const s = document.documentElement.style;
              s.setProperty("--htma-safe-top", "${vp.safeAreaInsets.top}px");
              s.setProperty("--htma-safe-right", "${vp.safeAreaInsets.right}px");
              s.setProperty("--htma-safe-bottom", "${vp.safeAreaInsets.bottom}px");
              s.setProperty("--htma-safe-left", "${vp.safeAreaInsets.left}px");
            })()`,
                    });
                    await new Promise((r) => setTimeout(r, 40));
                    const evalRes = await cdp.send("Runtime.evaluate", {
                        expression: "window.__HTMA_PROBE__ && window.__HTMA_PROBE__()",
                        returnByValue: true,
                    });
                    const val = evalRes["result"]?.value;
                    if (val)
                        pageSnaps[vp.id] = val;
                }
                results[page.key] = pageSnaps;
            }
        }
        finally {
            cdp.close();
        }
    }
    finally {
        try {
            proc.kill("SIGKILL");
        }
        catch {
            // ignore
        }
        server.close();
    }
    return { browserPath, results };
}
export function compareManifestWithSnapshots(manifest, snapshots, tolerancePx = 2, browserPath = "chromium") {
    const items = [];
    const diagnostics = [];
    const errWs = [];
    const errHs = [];
    let wrapChecked = 0;
    let wrapMatched = 0;
    let unexpectedDocScrollbars = 0;
    let unexpectedNodeScrollbars = 0;
    for (const [vpId, snap] of Object.entries(snapshots)) {
        const predMap = manifest.nodesByViewport[vpId];
        if (!predMap)
            continue;
        if (snap.docScrollW > snap.docClientW + 1) {
            unexpectedDocScrollbars++;
            diagnostics.push(makeDiagnostic("HTMA-D503", `Unexpected root horizontal scrollbar in real Chromium on ${vpId}: scrollWidth=${snap.docScrollW}px > clientWidth=${snap.docClientW}px.`, { viewports: [vpId], math: { docScrollW: snap.docScrollW, docClientW: snap.docClientW } }));
        }
        for (const [nodeId, actual] of Object.entries(snap.nodes)) {
            const pred = predMap[nodeId];
            if (!pred || !pred.visible || !actual.visible || pred.kind === "repeat")
                continue;
            const errW = Math.abs(actual.w - pred.box.w);
            const errH = Math.abs(actual.h - pred.box.h);
            errWs.push(errW);
            errHs.push(errH);
            const unexpectedScroll = actual.overflowX !== "auto" &&
                actual.overflowX !== "scroll" &&
                actual.overflowX !== "hidden" &&
                actual.overflowX !== "clip" &&
                actual.clientW > 0 &&
                actual.scrollW > actual.clientW + 2 &&
                pred.overflowPx.x === 0;
            if (unexpectedScroll)
                unexpectedNodeScrollbars++;
            if (pred.wrapLines !== undefined && actual.lines !== undefined) {
                wrapChecked++;
                if (pred.wrapLines === actual.lines)
                    wrapMatched++;
                else {
                    diagnostics.push(makeDiagnostic("HTMA-D502", `Wrap-line drift on #${nodeId} at ${vpId}: predicted ${pred.wrapLines}L vs Chromium ${actual.lines}L.`, { nodeId, viewports: [vpId], math: { predLines: pred.wrapLines, actualLines: actual.lines } }));
                }
            }
            if (errW > tolerancePx || errH > tolerancePx) {
                diagnostics.push(makeDiagnostic("HTMA-D501", `Geometry drift on #${nodeId} (${pred.kind}) at ${vpId}: predicted ${pred.box.w}x${pred.box.h} vs Chromium ${actual.w}x${actual.h} (Î”w=${errW}px, Î”h=${errH}px).`, {
                    nodeId,
                    viewports: [vpId],
                    math: { predW: pred.box.w, predH: pred.box.h, actualW: actual.w, actualH: actual.h, errW, errH },
                }));
            }
            items.push({
                viewportId: vpId,
                nodeId,
                kind: pred.kind,
                predW: pred.box.w,
                actualW: actual.w,
                predH: pred.box.h,
                actualH: actual.h,
                errW,
                errH,
                ...(pred.wrapLines !== undefined ? { predLines: pred.wrapLines } : {}),
                ...(actual.lines !== undefined ? { actualLines: actual.lines } : {}),
                unexpectedScrollbar: unexpectedScroll,
            });
        }
    }
    return {
        browserPath,
        viewportsTested: Object.keys(snapshots),
        nodesCompared: items.length,
        medianWidthErrorPx: percentile(errWs, 50),
        medianHeightErrorPx: percentile(errHs, 50),
        p95WidthErrorPx: percentile(errWs, 95),
        p95HeightErrorPx: percentile(errHs, 95),
        wrapLineMatchRate: wrapChecked > 0 ? Number(((wrapMatched / wrapChecked) * 100).toFixed(1)) : 100,
        unexpectedDocScrollbars,
        unexpectedNodeScrollbars,
        diagnostics,
        items,
        snapshots,
    };
}
export async function verifyScreenInBrowser(manifest, built, profileIds = ["mobile", "tablet", "desktop", "mobile.land", "tablet.land", "desktop.wide"], tolerancePx = 2) {
    const profiles = profileIds
        .map((id) => VIEWPORT_PROFILES[id])
        .filter((v) => Boolean(v));
    const { browserPath, results } = await runBrowserProbeOnPages([{ key: manifest.screen, built, profiles }]);
    return compareManifestWithSnapshots(manifest, results[manifest.screen] ?? {}, tolerancePx, browserPath);
}

export async function calibrateFontsInBrowser(families = ["Inter", "system-ui", "monospace"], browserPathOverride) {
    const browserPath = browserPathOverride ?? findChromiumBinary();
    if (!browserPath) {
        throw new Error("No Chromium/Chrome/Edge binary found for HTMA font calibration.");
    }
    const isHeadlessShell = browserPath.toLowerCase().includes("headless-shell");
    const proc = spawn(browserPath, [
        ...(isHeadlessShell ? [] : ["--headless=new"]),
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--remote-debugging-port=0",
        "about:blank",
    ], { stdio: ["ignore", "pipe", "pipe"] });
    try {
        const dbgPort = await waitForDevToolsPort(proc);
        const targetsRes = await fetch(`http://127.0.0.1:${dbgPort}/json/list`);
        const targets = await targetsRes.json();
        const pageTarget = targets.find((t) => t.type === "page") ?? targets[0];
        if (!pageTarget) throw new Error("No Chromium page target available.");
        const cdp = await openCdp(pageTarget.webSocketDebuggerUrl);
        try {
            await cdp.send("Runtime.enable");
            const evalRes = await cdp.send("Runtime.evaluate", {
                expression: `(() => {
                    const families = ${JSON.stringify(families)};
                    const canvas = document.createElement("canvas");
                    const ctx = canvas.getContext("2d");
                    const size = 100;
                    const out = {};
                    for (const fam of families) {
                        const key = fam.replace(/["']/g, "").trim().toLowerCase();
                        ctx.font = "400 " + size + "px " + (fam === "monospace" ? "monospace" : JSON.stringify(fam) + ", system-ui, -apple-system, Segoe UI, Roboto, sans-serif");
                        const charWidths = {};
                        let sum = 0, count = 0;
                        for (let code = 32; code <= 126; code++) {
                            const ch = String.fromCharCode(code);
                            const w = Number((ctx.measureText(ch).width / size).toFixed(4));
                            charWidths[ch] = w;
                            if (ch >= "a" && ch <= "z") { sum += w; count++; }
                        }
                        const digits = "0123456789".split("").map((d) => charWidths[d] || 0.56);
                        out[key] = {
                            family: fam,
                            avgAdvanceEm: Number((sum / Math.max(1, count)).toFixed(4)),
                            tabularDigitEm: Number((digits.reduce((a, b) => a + b, 0) / digits.length).toFixed(4)),
                            spaceEm: charWidths[" "] ?? 0.25,
                            capAdvanceEm: charWidths["H"] ?? 0.65,
                            zeroCharEm: charWidths["0"] ?? 0.58,
                            charWidths,
                        };
                    }
                    return out;
                })()`,
                returnByValue: true,
            });
            return {
                calibrationVersion: "0.1.0",
                browserPath,
                generatedAt: new Date().toISOString(),
                fonts: evalRes.result?.value ?? {},
            };
        } finally {
            cdp.close();
        }
    } finally {
        try { proc.kill("SIGKILL"); } catch {}
    }
}

