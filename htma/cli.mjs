#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { computeAstHash, formatModule, serializeAstJson } from "./ast.mjs";
import { emitWebTarget } from "./emitter-web.mjs";
import { calibrateFontsInBrowser, verifyScreenInBrowser } from "./oracle.mjs";
import { buildIr } from "./ir.mjs";
import { copyUsedImages } from "./media.mjs";
import { parseHtma } from "./parser.mjs";
import { analyzeBlastRadius, applyPatch, extractContracts } from "./patch.mjs";
import { explainNode, formatSpatialDigest, solveScreen } from "./solver.mjs";
import { startStudioServer } from "./studio.mjs";
import { compileHtmaApp, isHtmaAppSource } from "./v2-compiler.mjs";
import { getCatalogPayload, updateHtmaSourceLookAndTheme } from "./variants.mjs";
function loadCalibratedFonts() {
    const p = resolve(".htma.fontmetrics.json");
    if (!existsSync(p)) return undefined;
    try {
        const data = JSON.parse(readFileSync(p, "utf8"));
        return data && typeof data.fonts === "object" ? data.fonts : undefined;
    } catch {
        return undefined;
    }
}
function loadFile(filePath) {
    const abs = resolve(filePath);
    const src = readFileSync(abs, "utf8");
    const parsed = parseHtma(src, filePath);
    const ir = buildIr(parsed.ast);
    ir.diagnostics.unshift(...parsed.diagnostics);
    return { abs, src, ast: parsed.ast, ir };
}
function printUsage() {
    console.log(`HTMA CLI v0.1.0
Usage:
  htma fmt <file> [--write]
  htma ast <file>
  htma check <file> [--json] [--conservative] [--i18n-expand]
  htma digest <file> [--conservative] [--i18n-expand]
  htma explain <file> <nodeId> [viewport]
  htma manifest <file> [--extended]
  htma patch <file> <patch.json> [--dry-run] [--write]
  htma blast-radius <file> <patch.json>
  htma contracts <file>
  htma build <file> --out <dir>
  htma studio [app.htma] [--port 4175] [--open]   without a file, starts with the design questions
  htma verify-browser <file> [--json]
  htma calibrate-fonts [file] [--out .htma.fontmetrics.json]
  htma init <name>
  htma mcp`);
}
function runMcpServer() {
    const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
    const respond = (id, result, error) => {
        const msg = error
            ? { jsonrpc: "2.0", id, error }
            : { jsonrpc: "2.0", id, result };
        process.stdout.write(JSON.stringify(msg) + "\n");
    };
    rl.on("line", (line) => {
        const trimmed = line.trim();
        if (!trimmed)
            return;
        let req;
        try {
            req = JSON.parse(trimmed);
        }
        catch {
            respond(null, undefined, { code: -32700, message: "Parse error" });
            return;
        }
        const { id, method, params } = req;
        if (method === "initialize") {
            respond(id, {
                protocolVersion: "2024-11-05",
                capabilities: { tools: {} },
                serverInfo: { name: "htma-mcp", version: "0.1.0" },
            });
            return;
        }
        if (method === "tools/list") {
            respond(id, {
                tools: [
                    { name: "htma.check", description: "Parse, type-check, and solve HTMA UI across mobile/tablet/desktop.", inputSchema: { type: "object", required: ["path"], properties: { path: { type: "string" } } } },
                    { name: "htma.digest", description: "Return compact Spatial Tree Digest across mobile, tablet, and desktop.", inputSchema: { type: "object", required: ["path"], properties: { path: { type: "string" } } } },
                    { name: "htma.explain", description: "Explain exact layout resolution trace for one node and viewport.", inputSchema: { type: "object", required: ["path", "nodeId"], properties: { path: { type: "string" }, nodeId: { type: "string" }, viewport: { type: "string" } } } },
                    { name: "htma.blast_radius", description: "Simulate scoped AST patch operations and report downstream impact.", inputSchema: { type: "object", required: ["path", "ops"], properties: { path: { type: "string" }, ops: { type: "array" } } } },
                    { name: "htma.contracts", description: "Extract interface contracts for multi-agent parallel authoring.", inputSchema: { type: "object", required: ["path"], properties: { path: { type: "string" } } } },
                    { name: "htma.showroom_catalog", description: "Return all 7 Showroom slots, 31 design variants, style dials, and 6 WCAG-AA theme presets.", inputSchema: { type: "object", properties: {} } },
                    { name: "htma.showroom_get", description: "Read an app .htma file's current look variants, theme tokens, source, and text contrast checks. Layout is not checked.", inputSchema: { type: "object", required: ["path"], properties: { path: { type: "string" } } } },
                    { name: "htma.showroom_patch", description: "Surgically update look variants and/or theme tokens in an app .htma file on disk (live Studio auto-updates via SSE).", inputSchema: { type: "object", required: ["path"], properties: { path: { type: "string" }, lookPatch: { type: "object" }, themePatch: { type: "object" } } } },
                    { name: "htma.showroom_write", description: "Validate and write a complete HTMA app { ... } file to disk (live Studio auto-updates via SSE).", inputSchema: { type: "object", required: ["path", "source"], properties: { path: { type: "string" }, source: { type: "string" } } } },
                ],
            });
            return;
        }
        if (method === "tools/call") {
            try {
                const name = String(params?.["name"] ?? "");
                const args = (params?.["arguments"] ?? {});
                if (name === "htma.showroom_catalog") {
                    respond(id, { content: [{ type: "text", text: JSON.stringify(getCatalogPayload(), null, 2) }] });
                    return;
                }
                if (name === "htma.showroom_get") {
                    const p = resolve(String(args["path"] ?? ""));
                    const src = readFileSync(p, "utf8");
                    const out = compileHtmaApp(src);
                    respond(id, { content: [{ type: "text", text: JSON.stringify({ path: p, look: out.model.look, theme: out.model.theme, proof: out.proof, source: src }, null, 2) }] });
                    return;
                }
                if (name === "htma.showroom_patch") {
                    const p = resolve(String(args["path"] ?? ""));
                    const src = readFileSync(p, "utf8");
                    const next = updateHtmaSourceLookAndTheme(src, { lookPatch: args["lookPatch"] ?? {}, themePatch: args["themePatch"] ?? {} });
                    const out = compileHtmaApp(next);
                    writeFileSync(p, next, "utf8");
                    respond(id, { content: [{ type: "text", text: JSON.stringify({ ok: true, path: p, look: out.model.look, theme: out.model.theme, proof: out.proof }, null, 2) }] });
                    return;
                }
                if (name === "htma.showroom_write") {
                    const p = resolve(String(args["path"] ?? ""));
                    const next = String(args["source"] ?? "");
                    if (!isHtmaAppSource(next)) throw new Error("Source must be a valid `app <Name> { ... }` HTMA file.");
                    const out = compileHtmaApp(next);
                    writeFileSync(p, next, "utf8");
                    respond(id, { content: [{ type: "text", text: JSON.stringify({ ok: true, path: p, name: out.model.name, proof: out.proof, stats: out.stats }, null, 2) }] });
                    return;
                }
                const { ast, ir } = loadFile(String(args["path"] ?? ""));
                if (name === "htma.check") {
                    const manifest = solveScreen(ir, 0);
                    respond(id, { content: [{ type: "text", text: JSON.stringify({ summary: manifest.summary, diagnostics: manifest.diagnostics }, null, 2) }] });
                }
                else if (name === "htma.digest") {
                    const manifest = solveScreen(ir, 0);
                    respond(id, { content: [{ type: "text", text: formatSpatialDigest(ir, manifest) }] });
                }
                else if (name === "htma.explain") {
                    const manifest = solveScreen(ir, 0);
                    respond(id, { content: [{ type: "text", text: explainNode(manifest, String(args["nodeId"] ?? ""), String(args["viewport"] ?? "mobile")) }] });
                }
                else if (name === "htma.blast_radius") {
                    const report = analyzeBlastRadius(ast, (args["ops"] ?? []));
                    respond(id, { content: [{ type: "text", text: JSON.stringify(report, null, 2) }] });
                }
                else if (name === "htma.contracts") {
                    respond(id, { content: [{ type: "text", text: JSON.stringify(extractContracts(ast), null, 2) }] });
                }
                else {
                    respond(id, undefined, { code: -32601, message: `Unknown tool '${name}'` });
                }
            }
            catch (err) {
                respond(id, undefined, { code: -32603, message: err instanceof Error ? err.message : String(err) });
            }
            return;
        }
        respond(id, undefined, { code: -32601, message: `Method not found: ${String(method)}` });
    });
}
const args = process.argv.slice(2);
const cmd = args[0];
if (!cmd || cmd === "--help" || cmd === "-h") {
    printUsage();
    process.exit(0);
}
if (cmd === "mcp") {
    runMcpServer();
}
else if (cmd === "studio") {
    const file = args[1] && !args[1].startsWith("--") ? args[1] : undefined;
    const pIdx = args.indexOf("--port");
    const port = pIdx !== -1 && args[pIdx + 1] ? Number(args[pIdx + 1]) : 4175;
    startStudioServer(file, port, { desktop: args.includes("--open") });
}
else if (cmd === "init") {
    const name = args[1] || "app";
    const file = name.endsWith(".htma") ? name : `${name}.htma`;
    const pascal = file.replace(/\.htma$/, "").replace(/[^A-Za-z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^(.)/, (c) => c.toUpperCase());
    const template = `module ${file.replace(/\.htma$/, "").replace(/[^A-Za-z0-9_]/g, "_")} version 0.1.0

tokens design {
  baseFont: 16px
  space: { sm: 8px, md: 16px, lg: 24px }
  radius: { md: 12px }
  color: { bg: #0F172A, surface: #1E293B, text: #F8FAFC, muted: #CBD5E1, accent: #38BDF8 }
  type: {
    title: { size: fluid(22px..34px @ 390px..1440px), weight: 700, line: 1.2, font: "Inter" }
    body: { size: 15px, weight: 400, line: 1.5, font: "Inter" }
  }
  layers: [base, sticky, header, drawer, modal, popover, toast]
}

screen ${pascal} {
  scope: shell
  stack #root {
    fit: fill, vp(100dvh)
    bg: $color.bg
    gap: 0px
    header #hdr {
      layer: header
      safeArea: pad
      pad: 12px 16px
      bg: $color.surface
      shares { height: self.h }
      heading #title "${pascal}" {
        level: 1
        sample: "${pascal}"
        maxChars: 28
        style: $type.title
        color: $color.text
        fit: fill, hug
        overflow: wrap, error
      }
    }
    scroll #body_scroll {
      axis: y
      fit: fill, fill
      reads { topOffset: hdr.height }
      stack #content {
        fit: fill, hug
        safeArea: pad
        pad: 16px
        gap: $space.md
        text #intro "Edit this HTMA screen and run: htma digest ${file}" {
          sample: "Edit this HTMA screen and run: htma digest ${file}"
          maxChars: 96
          style: $type.body
          color: $color.muted
          fit: fill, hug
          overflow: wrap, error
        }
      }
    }
  }
}
`;
    writeFileSync(resolve(file), template, "utf8");
    console.log(`Created ${file} — try: htma digest ${file}`);
}
else if (cmd === "calibrate-fonts") {
    const outIdx = args.indexOf("--out");
    const outFile = resolve(outIdx !== -1 && args[outIdx + 1] ? args[outIdx + 1] : ".htma.fontmetrics.json");
    const families = ["Inter", "system-ui", "monospace"];
    if (args[1] && !args[1].startsWith("--") && existsSync(resolve(args[1]))) {
        const { ir } = loadFile(args[1]);
        for (const st of ir.tokens.typeStyles.values()) {
            if (!families.includes(st.font)) families.push(st.font);
        }
    }
    const cal = await calibrateFontsInBrowser(families);
    writeFileSync(outFile, JSON.stringify(cal, null, 2), "utf8");
    console.log(`Calibrated ${Object.keys(cal.fonts).length} font(s) using ${cal.browserPath} -> ${outFile}`);
}
else {
    const file = args[1];
    if (!file) {
        printUsage();
        process.exit(1);
    }
    const calibratedFonts = loadCalibratedFonts();
    const metricsMode = args.includes("--i18n-expand")
        ? "i18n-expand"
        : args.includes("--conservative")
            ? "conservative"
            : calibratedFonts
                ? "calibrated-browser"
                : "bundled-default";
    const rawPreview = readFileSync(resolve(file), "utf8");
    if (isHtmaAppSource(rawPreview) && (cmd === "build" || cmd === "check" || cmd === "digest")) {
        const compiled = compileHtmaApp(rawPreview);
        if (cmd === "build") {
            const outIdx = args.indexOf("--out");
            const outDir = resolve(outIdx !== -1 && args[outIdx + 1] ? args[outIdx + 1] : "out/app");
            mkdirSync(outDir, { recursive: true });
            writeFileSync(join(outDir, "index.html"), compiled.html, "utf8");
            writeFileSync(join(outDir, "styles.css"), compiled.css, "utf8");
            writeFileSync(join(outDir, "app.js"), compiled.appJs, "utf8");
            writeFileSync(join(outDir, "proof.json"), JSON.stringify({ stats: compiled.stats, proof: compiled.proof }, null, 2), "utf8");
            copyUsedImages(rawPreview, join(dirname(resolve(file)), "images"), outDir);
            console.log(`Built ${compiled.model.name} -> ${outDir} (${compiled.stats.htmaSourceLines}L HTMA -> ${compiled.stats.generatedLines}L app, ${compiled.stats.compressionRatio}x, ${compiled.stats.compileMs}ms)`);
        } else {
            console.log(`HTMA v0.2 APP  ${compiled.model.name}  ${compiled.stats.htmaSourceLines}L (${compiled.stats.htmaEstTokens}t) -> ${compiled.stats.generatedLines}L (${compiled.stats.generatedEstTokens}t)  [${compiled.stats.compressionRatio}x compression, ${compiled.stats.compileMs}ms]`);
            for (const c of compiled.proof.checks) {
                console.log(`  [${c.status}] ${c.label}`);
            }
            console.log("  Layout is not checked for app files. Open the built page in a browser.");
        }
        process.exit(0);
    }
    const { abs, ast, ir } = loadFile(file);
    switch (cmd) {
        case "fmt": {
            const formatted = formatModule(ast);
            if (args.includes("--write")) {
                writeFileSync(abs, formatted, "utf8");
                console.log(`Formatted ${file}`);
            }
            else {
                process.stdout.write(formatted);
            }
            break;
        }
        case "ast": {
            process.stdout.write(serializeAstJson(ast, true) + "\n");
            break;
        }
        case "check": {
            const manifest = solveScreen(ir, 0, { metricsMode, calibratedFonts });
            if (args.includes("--json")) {
                console.log(JSON.stringify({ astHash: ir.astHash, summary: manifest.summary, diagnostics: manifest.diagnostics }, null, 2));
            }
            else {
                console.log(`${manifest.screen}: ${manifest.summary.errorCount} error(s), ${manifest.summary.warningCount} warning(s), overflowFree=${manifest.summary.overflowFree} (${manifest.summary.solveDurationMs}ms)`);
                for (const d of manifest.diagnostics) {
                    console.log(`  [${d.code}] (${d.severity}) [${d.viewports.join(",")}] ${d.message}`);
                }
            }
            process.exit(manifest.summary.errorCount > 0 ? 1 : 0);
        }
        case "digest": {
            const manifest = solveScreen(ir, 0, { metricsMode, calibratedFonts });
            console.log(formatSpatialDigest(ir, manifest));
            break;
        }
        case "explain": {
            const nodeId = args[2];
            const vp = args[3] ?? "mobile";
            if (!nodeId) {
                console.error("Usage: htma explain <file> <nodeId> [viewport]");
                process.exit(1);
            }
            const manifest = solveScreen(ir, 0, { metricsMode, calibratedFonts, includeExtendedProfiles: true });
            console.log(explainNode(manifest, nodeId, vp));
            break;
        }
        case "manifest": {
            const manifest = solveScreen(ir, 0, {
                metricsMode,
                calibratedFonts,
                includeExtendedProfiles: args.includes("--extended"),
            });
            console.log(JSON.stringify(manifest, null, 2));
            break;
        }
        case "patch": {
            const patchFile = args[2];
            if (!patchFile) {
                console.error("Usage: htma patch <file> <patch.json> [--dry-run] [--write]");
                process.exit(1);
            }
            const payload = JSON.parse(readFileSync(resolve(patchFile), "utf8"));
            const res = applyPatch(ast, payload.baseAstHash ?? computeAstHash(ast), payload.ops);
            if (!res.ok) {
                console.error(JSON.stringify(res, null, 2));
                process.exit(1);
            }
            const formatted = formatModule(res.ast);
            if (args.includes("--write") && !args.includes("--dry-run")) {
                writeFileSync(abs, formatted, "utf8");
            }
            console.log(JSON.stringify({ ok: true, appliedOps: res.appliedOps, baseAstHash: res.baseAstHash, newAstHash: res.newAstHash }, null, 2));
            break;
        }
        case "blast-radius": {
            const patchFile = args[2];
            if (!patchFile) {
                console.error("Usage: htma blast-radius <file> <patch.json>");
                process.exit(1);
            }
            const payload = JSON.parse(readFileSync(resolve(patchFile), "utf8"));
            console.log(JSON.stringify(analyzeBlastRadius(ast, payload.ops), null, 2));
            break;
        }
        case "contracts": {
            console.log(JSON.stringify(extractContracts(ast), null, 2));
            break;
        }
        case "build": {
            const outIdx = args.indexOf("--out");
            const outDir = resolve(outIdx !== -1 && args[outIdx + 1] ? args[outIdx + 1] : "out");
            mkdirSync(outDir, { recursive: true });
            const manifest = solveScreen(ir, 0, { metricsMode });
            const built = emitWebTarget(ir, 0);
            writeFileSync(join(outDir, "index.html"), built.html, "utf8");
            writeFileSync(join(outDir, "styles.css"), built.css, "utf8");
            writeFileSync(join(outDir, "runtime.js"), built.runtimeJs, "utf8");
            writeFileSync(join(outDir, "layout-manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
            console.log(`Built ${manifest.screen} -> ${outDir} (${manifest.summary.errorCount} error(s), ${manifest.summary.warningCount} warning(s))`);
            break;
        }
        case "verify-browser": {
            const manifest = solveScreen(ir, 0, { metricsMode, calibratedFonts, includeExtendedProfiles: true });
            const built = emitWebTarget(ir, 0);
            const report = await verifyScreenInBrowser(manifest, built);
            if (args.includes("--json")) {
                console.log(JSON.stringify({ ...report, snapshots: undefined }, null, 2));
            }
            else {
                console.log(`BROWSER ORACLE  screen=${manifest.screen}  browser=${report.browserPath}`);
                console.log(`  viewports: ${report.viewportsTested.join(", ")}  nodesCompared: ${report.nodesCompared}`);
                console.log(`  widthErr:  median=${report.medianWidthErrorPx}px  p95=${report.p95WidthErrorPx}px`);
                console.log(`  heightErr: median=${report.medianHeightErrorPx}px  p95=${report.p95HeightErrorPx}px`);
                console.log(`  wrapLineMatch: ${report.wrapLineMatchRate}%  docScrollbars: ${report.unexpectedDocScrollbars}  nodeScrollbars: ${report.unexpectedNodeScrollbars}`);
                console.log(`  driftDiagnostics: ${report.diagnostics.length}`);
                for (const d of report.diagnostics.slice(0, 15)) {
                    console.log(`    [${d.code}] (${d.viewports.join(",")}) ${d.message}`);
                }
            }
            process.exit(report.unexpectedDocScrollbars > 0 ? 1 : 0);
            break;
        }
        default:
            console.error(`Unknown command: ${cmd}`);
            printUsage();
            process.exit(1);
    }
}

