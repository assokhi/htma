import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { findChromiumBinary } from "../htma/oracle.mjs";
import { VIEWPORT_PROFILES } from "../htma/spec.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PLAIN_DIR = join(ROOT, "comparison/plain-html");
const HTMA_DIR = process.argv[2] ? resolve(ROOT, process.argv[2]) : join(ROOT, "comparison/htma/out");
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json" };

const PROFILE_IDS = ["mobile", "tablet", "desktop", "mobile.land", "tablet.land", "desktop.wide"];

const server = createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = null;
  if (urlPath.startsWith("/plain")) {
    const rel = urlPath.slice(6) || "/index.html";
    filePath = join(PLAIN_DIR, rel === "/" ? "index.html" : rel);
  } else if (urlPath.startsWith("/htma")) {
    const rel = urlPath.slice(5) || "/index.html";
    filePath = join(HTMA_DIR, rel === "/" ? "index.html" : rel);
  }
  if (filePath && existsSync(filePath)) {
    res.writeHead(200, { "content-type": MIME[extname(filePath)] || "text/plain" });
    res.end(readFileSync(filePath));
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
});

await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browserPath = findChromiumBinary();
const isHeadlessShell = browserPath.toLowerCase().includes("headless-shell");
const proc = spawn(browserPath, [
  ...(isHeadlessShell ? [] : ["--headless=new"]),
  "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage", "--remote-debugging-port=0", "about:blank",
], { stdio: ["ignore", "pipe", "pipe"] });

const dbgPort = await new Promise((resolveP, rejectP) => {
  let buf = "";
  const timer = setTimeout(() => rejectP(new Error("timeout")), 15000);
  proc.stderr.on("data", (c) => {
    buf += c.toString();
    const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (m) { clearTimeout(timer); resolveP(Number(m[1])); }
  });
});

const targets = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
const ws = new WebSocket((targets.find((t) => t.type === "page") || targets[0]).webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(String(ev.data));
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise((r) => ws.addEventListener("open", r));
const send = (method, params = {}) => new Promise((r) => { const id = nextId++; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });

await send("Page.enable");
await send("Runtime.enable");

const auditExpr = `(() => {
  const isVis = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
  };
  const docOverflowPx = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const interactive = [...document.querySelectorAll("button, a, input, select")].filter(isVis);
  const smallTargets = [];
  const unlabeled = [];
  for (const el of interactive) {
    const r = el.getBoundingClientRect();
    const label = (el.getAttribute("aria-label") || el.textContent || "").trim();
    if (!label) unlabeled.push(el.tagName + "#" + (el.id || el.getAttribute("data-htma-id") || ""));
    if (r.width < 43.5 || r.height < 43.5) {
      smallTargets.push({
        id: el.id || el.getAttribute("data-htma-id") || el.textContent.trim().slice(0, 18),
        tag: el.tagName.toLowerCase(),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    }
  }
  const grid = document.querySelector("#productGrid, #hGrid, [data-htma-id='product_grid']");
  let gridInfo = null;
  if (grid) {
    const cards = [...grid.children].filter(isVis);
    const tops = cards.map((c) => Math.round(c.getBoundingClientRect().top));
    const rowBuckets = [];
    for (const y of tops) {
      const hit = rowBuckets.find((b) => Math.abs(b.y - y) < 8);
      if (hit) hit.count++; else rowBuckets.push({ y, count: 1 });
    }
    const counts = rowBuckets.map((b) => b.count);
    const cols = counts[0] || 0;
    const orphan = counts.length > 1 && counts[counts.length - 1] < cols;
    gridInfo = { itemCount: cards.length, cols, rows: counts, orphan };
  }
  const landmarks = ["header", "nav", "main", "footer"].filter((t) => document.querySelector(t));
  const rawDomSize = document.documentElement.outerHTML.length;
  return { docOverflowPx, interactiveCount: interactive.length, smallTargets, unlabeled, gridInfo, landmarks, rawDomSize };
})()`;

const results = { plain: {}, htma: {} };

for (const site of ["plain", "htma"]) {
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/${site}/index.html` });
  await new Promise((r) => setTimeout(r, 150));
  for (const pid of PROFILE_IDS) {
    const vp = VIEWPORT_PROFILES[pid];
    await send("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.pointer === "coarse" });
    await send("Emulation.setTouchEmulationEnabled", { enabled: vp.pointer === "coarse", maxTouchPoints: vp.pointer === "coarse" ? 5 : 1 });
    await new Promise((r) => setTimeout(r, 80));
    const res = await send("Runtime.evaluate", { expression: auditExpr, returnByValue: true });
    results[site][pid] = res?.result?.value;
  }
}

ws.close();
proc.kill("SIGKILL");
server.close();

// Source size / token comparison
const plainSrcLen =
  readFileSync(join(PLAIN_DIR, "index.html"), "utf8").length +
  readFileSync(join(PLAIN_DIR, "styles.css"), "utf8").length +
  readFileSync(join(PLAIN_DIR, "app.js"), "utf8").length;
const htmaSrcFile = process.argv[3] ? resolve(ROOT, process.argv[3]) : join(ROOT, "comparison/htma/novastore.htma");
const htmaSrcLen = readFileSync(htmaSrcFile, "utf8").length;
const htmaJsFile = existsSync(join(HTMA_DIR, "app.js")) ? "app.js" : "runtime.js";
const htmaOutLen =
  readFileSync(join(HTMA_DIR, "index.html"), "utf8").length +
  readFileSync(join(HTMA_DIR, "styles.css"), "utf8").length +
  readFileSync(join(HTMA_DIR, htmaJsFile), "utf8").length;

const summarize = (siteData) => {
  const coarseIds = ["mobile", "mobile.land", "tablet", "tablet.land"];
  let coarseSmallTotal = 0;
  const coarseSmallDetails = [];
  let docOverflows = 0;
  const orphanViewports = [];
  let unlabeledTotal = 0;
  for (const [pid, d] of Object.entries(siteData)) {
    if (d.docOverflowPx > 0) docOverflows++;
    unlabeledTotal += d.unlabeled.length;
    if (d.gridInfo?.orphan) orphanViewports.push(`${pid}(${d.gridInfo.rows.join("+")})`);
    if (coarseIds.includes(pid)) {
      coarseSmallTotal += d.smallTargets.length;
      if (d.smallTargets.length > 0) {
        coarseSmallDetails.push({ vp: pid, count: d.smallTargets.length, sample: d.smallTargets.slice(0, 5) });
      }
    }
  }
  return { docOverflows, coarseSmallTotal, coarseSmallDetails, orphanViewports, unlabeledTotal, landmarks: siteData.desktop.landmarks, gridByVp: Object.fromEntries(Object.entries(siteData).map(([k, v]) => [k, v.gridInfo?.rows.join("+") || "-"])) };
};

const report = {
  sources: {
    plainHtmlCssJsBytes: plainSrcLen,
    plainEstTokens: Math.ceil(plainSrcLen / 4),
    htmaSourceBytes: htmaSrcLen,
    htmaSourceEstTokens: Math.ceil(htmaSrcLen / 4),
    htmaCompiledBytes: htmaOutLen,
  },
  plain: summarize(results.plain),
  htma: summarize(results.htma),
  raw: results,
};

writeFileSync(join(ROOT, "comparison/report.json"), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify({ sources: report.sources, plain: report.plain, htma: report.htma }, null, 2));
