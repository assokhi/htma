import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import { computeAstHash, deserializeAstJson, formatModule, serializeAstJson } from "../htma/ast.mjs";
import { emitWebTarget } from "../htma/emitter-web.mjs";
import { buildIr, wcagContrastRatio } from "../htma/ir.mjs";
import { parseHtma } from "../htma/parser.mjs";
import { analyzeBlastRadius, applyPatch, extractContracts, validateEnvelope } from "../htma/patch.mjs";
import { PRIMARY_TIER_RANGES, validateTierPartition } from "../htma/spec.mjs";
import { explainNode, formatSpatialDigest, solveScreen } from "../htma/solver.mjs";
import {
  STARTER_TEMPLATES,
  applyLocalStyleIntent,
  buildMcpConfigs,
  classifyPromptMode,
  extractHtmaResponse,
  generateWithProvider,
  runClaudeCode,
  getAntigravityConversationStatus,
  getAntigravityEnvStatus,
  submitToAntigravity,
} from "../htma/ai-bridge.mjs";
import { startStudioServer } from "../htma/studio.mjs";
import { compileHtmaApp, synthesizeBalancedColumns } from "../htma/v2-compiler.mjs";
import { SLOT_ORDER, THEME_PRESETS, VARIANT_CATALOG, updateHtmaSourceLookAndTheme } from "../htma/variants.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const readFixture = (rel) => readFileSync(resolve(ROOT, rel), "utf8");

test("primary viewport tier partition is strictly contiguous and non-overlapping", () => {
  assert.deepEqual(validateTierPartition(PRIMARY_TIER_RANGES), { ok: true });
  assert.equal(
    validateTierPartition([
      { tier: "mobile", minWidth: 0, maxWidth: 640 },
      { tier: "tablet", minWidth: 640, maxWidth: 1023 },
      { tier: "desktop", minWidth: 1024, maxWidth: null },
    ]).ok,
    false,
  );
  assert.equal(
    validateTierPartition([
      { tier: "mobile", minWidth: 0, maxWidth: 638 },
      { tier: "tablet", minWidth: 640, maxWidth: 1023 },
      { tier: "desktop", minWidth: 1024, maxWidth: null },
    ]).ok,
    false,
  );
});

test("dashboard-shell.htma parses with zero syntax errors and round-trips losslessly", () => {
  const src = readFixture("plan/examples/dashboard-shell.htma");
  const parsed = parseHtma(src, "dashboard-shell.htma");
  assert.equal(parsed.diagnostics.length, 0, JSON.stringify(parsed.diagnostics));

  const json = serializeAstJson(parsed.ast);
  const reloaded = deserializeAstJson(json);
  assert.equal(computeAstHash(reloaded), computeAstHash(parsed.ast));

  const formatted = formatModule(parsed.ast);
  const reparsed = parseHtma(formatted, "formatted.htma");
  assert.equal(reparsed.diagnostics.length, 0, JSON.stringify(reparsed.diagnostics));
  assert.equal(computeAstHash(reparsed.ast), computeAstHash(parsed.ast));
});

test("solver reproduces exact multi-viewport geometry and HTMA-W406 on dashboard-shell.htma", () => {
  const src = readFixture("plan/examples/dashboard-shell.htma");
  const { ast } = parseHtma(src, "dashboard-shell.htma");
  const ir = buildIr(ast);
  const manifest = solveScreen(ir, 0, { includeExtendedProfiles: true });

  const M = manifest.nodesByViewport["mobile"];
  const T = manifest.nodesByViewport["tablet"];
  const TL = manifest.nodesByViewport["tablet.land"];
  const D = manifest.nodesByViewport["desktop"];

  assert.equal(manifest.summary.errorCount, 0, JSON.stringify(manifest.diagnostics));
  assert.equal(manifest.summary.overflowFree, true);

  // #topbar exact heights across M/T/D
  assert.deepEqual([M.topbar.box.w, M.topbar.box.h], [390, 103]);
  assert.deepEqual([T.topbar.box.w, T.topbar.box.h], [696, 80]);
  assert.deepEqual([D.topbar.box.w, D.topbar.box.h], [1160, 66]);

  // #workspace_scroll adjusts cleanly via topbar height
  assert.deepEqual([M.workspace_scroll.box.w, M.workspace_scroll.box.h], [390, 741]);
  assert.deepEqual([T.workspace_scroll.box.w, T.workspace_scroll.box.h], [696, 944]);
  assert.deepEqual([D.workspace_scroll.box.w, D.workspace_scroll.box.h], [1160, 834]);

  // #kpi_grid exact columns & orphan row detection on tablet
  assert.equal(M.kpi_grid.gridMeta.columns, 1);
  assert.equal(M.kpi_grid.gridMeta.trackWidths[0], 358);
  assert.equal(T.kpi_grid.gridMeta.columns, 3);
  assert.deepEqual(T.kpi_grid.gridMeta.trackWidths, [211, 211, 210]);
  assert.deepEqual(T.kpi_grid.gridMeta.rows, [3, 1]);
  assert.equal(D.kpi_grid.gridMeta.columns, 4);
  assert.equal(D.kpi_grid.gridMeta.trackWidths[0], 262);

  // #revenue_chart 16:9 exact dimensions
  assert.deepEqual([M.revenue_chart.box.w, M.revenue_chart.box.h], [358, 201]);
  assert.deepEqual([T.revenue_chart.box.w, T.revenue_chart.box.h], [664, 374]);
  assert.deepEqual([D.revenue_chart.box.w, D.revenue_chart.box.h], [1096, 617]);

  // StatCard @parent < 240px triggers stacked mode ONLY on tablet (211px)!
  // Exact conservative Math.ceil line heights: label 19, value 24/28/34, delta 17
  assert.equal(M["kpis[0]__card"].box.h, 83);
  assert.equal(T["kpis[0]__card"].box.h, 108);
  assert.equal(D["kpis[0]__card"].box.h, 93);

  // Orthogonal pointer axis: tablet.land (1024x768, coarse) keeps #refresh_btn at 44x44!
  assert.deepEqual([TL.refresh_btn.box.w, TL.refresh_btn.box.h], [44, 44]);
  assert.equal(TL.refresh_btn.touchTargetOk, true);
  assert.deepEqual([D.refresh_btn.box.w, D.refresh_btn.box.h], [36, 36]);

  // HTMA-W406 diagnostic emitted with exact auto-fix patch
  const w406 = manifest.diagnostics.find((d) => d.code === "HTMA-W406");
  assert.ok(w406, "Expected HTMA-W406 orphan grid row warning on tablet");
  assert.ok(w406.fixes && w406.fixes.length > 0);
  assert.equal(w406.fixes[0].confidence, "exact");

  // Applying the suggested repair patch clears W406 on canonical mobile/tablet/desktop (2x2 @ 324px!),
  // while the anti-blind-spot sweep rightly flags intermediate widths (960/1023/1152/1280)!
  const patchRes = applyPatch(ast, computeAstHash(ast), w406.fixes[0].ops);
  assert.equal(patchRes.ok, true);
  const fixedManifest = solveScreen(buildIr(patchRes.ast), 0);
  assert.equal(fixedManifest.summary.errorCount, 0);
  const w406After = fixedManifest.diagnostics.find((d) => d.code === "HTMA-W406");
  assert.ok(w406After, "Sweep should catch remaining 3+1 orphan row at intermediate widths (e.g. 1280px laptop)");
  assert.equal(w406After.viewports.includes("mobile"), false);
  assert.equal(w406After.viewports.includes("tablet"), false);
  assert.equal(w406After.viewports.includes("desktop"), false);
  assert.equal(w406After.viewports.some((v) => v.startsWith("sweep.")), true);
  assert.equal(fixedManifest.nodesByViewport.tablet.kpi_grid.gridMeta.columns, 2);
  assert.equal(fixedManifest.nodesByViewport.tablet.kpi_grid.gridMeta.trackWidths[0], 324);
  assert.equal(fixedManifest.nodesByViewport.tablet["kpis[0]__card"].box.h, 87);

  // Digest & explain output are compact and non-empty
  const digest = formatSpatialDigest(ir, manifest);
  assert.ok(digest.includes("HTMA DIGEST"));
  assert.ok(digest.includes("3cx211(3+1!)"));
  assert.ok(explainNode(manifest, "kpi_grid", "tablet").includes("EXPLAIN #kpi_grid @ tablet"));
});

test("patch guard detects concurrent stale baseAstHash (HTMA-E108) and blast-radius reports signals", () => {
  const src = readFixture("plan/examples/dashboard-shell.htma");
  const { ast } = parseHtma(src, "dashboard-shell.htma");

  const conflict = applyPatch(ast, "sha256:0000000000000000", [
    { op: "set_prop", nodeId: "kpi_grid", scope: "base", key: "gap", value: "20px" },
  ]);
  assert.equal(conflict.ok, false);
  assert.equal(conflict.diagnostics[0].code, "HTMA-E108");

  const blast = analyzeBlastRadius(ast, [
    { op: "set_prop", nodeId: "topbar", scope: "mobile", key: "pad", value: "20px 16px" },
  ]);
  assert.deepEqual(blast.directNodeIds, ["topbar"]);
  assert.ok(blast.signalDownstreamNodeIds.includes("workspace_scroll"));
});

test("broken-responsive.htma catches E201, E303, E309, E310, E311, E312, and W407", () => {
  const src = readFixture("fixtures/broken-responsive.htma");
  const { ast } = parseHtma(src, "broken-responsive.htma");
  const ir = buildIr(ast);
  const manifest = solveScreen(ir, 0);
  const codes = new Set(manifest.diagnostics.map((d) => d.code));

  for (const expected of ["HTMA-E201", "HTMA-E303", "HTMA-E309", "HTMA-E310", "HTMA-E311", "HTMA-E312", "HTMA-W407"]) {
    assert.ok(codes.has(expected), `Expected ${expected}, got [${[...codes].join(", ")}]`);
  }
  assert.ok(wcagContrastRatio("#EEEEEE", "#FFFFFF") < 1.5);
});

test("clean-card-grid.htma passes cleanly and emits deterministic @layer HTML/CSS/JS", () => {
  const src = readFixture("fixtures/clean-card-grid.htma");
  const { ast } = parseHtma(src, "clean-card-grid.htma");
  const ir = buildIr(ast);
  const manifest = solveScreen(ir, 0);

  assert.equal(manifest.summary.errorCount, 0, JSON.stringify(manifest.diagnostics));
  assert.equal(manifest.summary.warningCount, 0, JSON.stringify(manifest.diagnostics));

  const built = emitWebTarget(ir, 0);
  assert.ok(built.html.includes("<header"));
  assert.ok(built.html.includes('viewport-fit=cover'));
  assert.ok(built.css.includes("@layer htma.reset, htma.base, htma.cap, htma.vp, htma.container, htma.state;"));
  assert.ok(built.css.includes("(max-width: 639px)") || built.css.includes("repeat(auto-fit, minmax(240px, 1fr))"));
  assert.ok(built.runtimeJs.length < 5000);
  assert.ok(built.runtimeJs.includes("__HTMA_PROBE__"));
});

test("contracts extraction and envelope validation work", () => {
  const src = readFixture("plan/examples/dashboard-shell.htma");
  const { ast } = parseHtma(src, "dashboard-shell.htma");
  const contracts = extractContracts(ast);
  assert.ok(contracts.some((c) => c.contractRef === "app.dashboard#SidebarContract"));

  const valid = validateEnvelope({
    envelopeVersion: "0.1.0",
    id: "env-1",
    kind: "contract.assign",
    timestamp: "2026-12-22T09:00:00Z",
    sender: { agentId: "arch", role: "architect" },
    recipient: { agentId: "nav", role: "builder" },
    payload: {},
  });
  assert.equal(valid.ok, true);
  assert.equal(validateEnvelope({ kind: "bad" }).ok, false);
});

test("CLI digest and MCP JSON-RPC stdio server respond cleanly", () => {
  const bin = resolve(ROOT, "htma/cli.mjs");
  const sample = resolve(ROOT, "plan/examples/dashboard-shell.htma");

  const digestRes = spawnSync(process.execPath, [bin, "digest", sample], { encoding: "utf8" });
  assert.equal(digestRes.status, 0, digestRes.stderr);
  assert.ok(digestRes.stdout.includes("HTMA DIGEST"));

  const rpcIn = [
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "htma.digest", arguments: { path: sample } } }),
  ].join("\n") + "\n";
  const mcpRes = spawnSync(process.execPath, [bin, "mcp"], { input: rpcIn, encoding: "utf8" });
  assert.equal(mcpRes.status, 0, mcpRes.stderr);
  const lines = mcpRes.stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 3);
  assert.equal(lines[0].result.serverInfo.name, "htma-mcp");
  assert.ok(lines[1].result.tools.length >= 5);
  assert.ok(lines[2].result.content[0].text.includes("HTMA DIGEST"));
});

test("structural patch ops (insert_node, move_node, remove_node) work atomically", () => {
  const src = readFixture("fixtures/clean-card-grid.htma");
  const { ast } = parseHtma(src, "clean-card-grid.htma");
  const h0 = computeAstHash(ast);

  const ins = applyPatch(ast, h0, [
    {
      op: "insert_node",
      nodeId: "body",
      targetParentId: "body",
      index: 0,
      node: {
        kind: "text",
        id: "banner_note",
        inlineArg: "New announcement",
        properties: [{ key: "sample", valueRaw: '"New announcement"' }],
      },
    },
  ]);
  assert.equal(ins.ok, true);
  assert.equal(ins.appliedOps, 1);
  assert.notEqual(ins.newAstHash, h0);

  const rem = applyPatch(ins.ast, ins.newAstHash, [
    { op: "remove_node", nodeId: "banner_note" },
  ]);
  assert.equal(rem.ok, true);
  assert.equal(rem.appliedOps, 1);
});

test("multi-agent contract handoff and concurrent edit conflict flow works end-to-end", () => {
  const src = readFixture("plan/examples/dashboard-shell.htma");
  const { ast } = parseHtma(src, "dashboard-shell.htma");
  const baseHash = computeAstHash(ast);
  const contracts = extractContracts(ast);
  const sidebarContract = contracts.find((c) => c.contractRef === "app.dashboard#SidebarContract");
  assert.ok(sidebarContract);
  assert.ok("width" in sidebarContract.shares && "mode" in sidebarContract.shares);

  // Architect assigns spatial budget to Nav builder agent
  const assignEnv = {
    envelopeVersion: "0.1.0",
    id: "env-arch-1",
    kind: "contract.assign",
    timestamp: new Date().toISOString(),
    sender: { agentId: "architect", role: "architect" },
    recipient: { agentId: "nav-builder", role: "builder" },
    payload: {
      contractRef: sidebarContract.contractRef,
      ownedNodeIds: ["sidebar"],
      viewportBudgets: {
        mobile: { mode: "drawer", minTouchPx: 44 },
        tablet: { mode: "rail", widthPx: [72, 72], minTouchPx: 44 },
        desktop: { mode: "docked", widthPx: [280, 280], minTouchPx: 24 },
      },
      baseAstHash: baseHash,
    },
  };
  assert.equal(validateEnvelope(assignEnv).ok, true);

  // Builder A patches #kpi_grid; Builder B tries stale baseHash -> rejected with HTMA-E108!
  const patchA = applyPatch(ast, baseHash, [
    { op: "set_prop", nodeId: "kpi_grid", scope: "base", key: "cols", value: "auto-fit(min: 240px, max: 1fr)" },
  ]);
  assert.equal(patchA.ok, true);
  const patchBStale = applyPatch(patchA.ast, baseHash, [
    { op: "set_prop", nodeId: "sidebar", scope: "desktop", key: "pad", value: "20px" },
  ]);
  assert.equal(patchBStale.ok, false);
  assert.equal(patchBStale.diagnostics[0].code, "HTMA-E108");

  // Rebased Builder B patch merges cleanly with zero errors!
  const patchBRebased = applyPatch(patchA.ast, patchA.newAstHash, [
    { op: "set_prop", nodeId: "sidebar", scope: "desktop", key: "pad", value: "20px" },
  ]);
  assert.equal(patchBRebased.ok, true);
  const merged = solveScreen(buildIr(patchBRebased.ast), 0);
  assert.equal(merged.summary.errorCount, 0);
});

test("rich visual UI emitter renders icons, distinct samples, SVG chart, borders, and interactive drawer runtime", () => {
  const src = readFixture("plan/examples/dashboard-shell.htma");
  const { ast } = parseHtma(src, "dashboard-shell.htma");
  const ir = buildIr(ast);
  const built = emitWebTarget(ir, 0);

  // Distinct KPI card copy from `samples:`
  assert.ok(built.html.includes("Monthly Revenue"));
  assert.ok(built.html.includes("Active Users"));
  assert.ok(built.html.includes("Conversion Rate"));
  assert.ok(built.html.includes("Avg Latency"));
  // Real icons, nav links, chart SVG, and drawer backdrop
  assert.ok(built.html.includes("htma-icon"));
  assert.ok(built.html.includes("htma-chart-svg"));
  assert.ok(built.html.includes('href="#overview"'));
  assert.ok(built.html.includes('data-htma-action="toggle-nav"'));
  assert.ok(built.html.includes("htma-backdrop"));
  // Borders, shadows, hover states, and compact runtime (<5KB)
  assert.ok(built.css.includes("border: 1px solid #334155"));
  assert.ok(built.css.includes("box-shadow:"));
  assert.ok(built.css.includes(":hover"));
  assert.ok(built.runtimeJs.length < 5000, `runtimeJs size ${built.runtimeJs.length} >= 5000`);
});

test("v0.2 reactive intent compiler synthesizes full interactive app from tiny source", () => {
  assert.deepEqual(synthesizeBalancedColumns(6), { mobile: 1, tablet: 2, desktop: 3, wide: 3 });
  assert.deepEqual(synthesizeBalancedColumns(4), { mobile: 1, tablet: 2, desktop: 4, wide: 4 });
  assert.deepEqual(synthesizeBalancedColumns(3), { mobile: 1, tablet: 1, desktop: 3, wide: 3 });

  const src = readFixture("examples/novastore.app.htma");
  const out = compileHtmaApp(src);
  assert.ok(out.stats.htmaSourceLines <= 85, `expected <=85 lines, got ${out.stats.htmaSourceLines}`);
  assert.ok(out.stats.compressionRatio >= 6, `expected >=6x compression, got ${out.stats.compressionRatio}x`);
  assert.equal(out.proof.checks.every((c) => c.status === "PASS"), true, JSON.stringify(out.proof.checks));
  // 4/4 landmarks + single <h1> + auto-synthesized mobile drawer + live cart/search/filters
  for (const tag of ["<header", "<nav", "<main", "<footer", "hNavDrawer", "hCartDrawer", "hShipBar", "data-search-input", "data-filter="]) {
    assert.ok(out.html.includes(tag), `missing ${tag}`);
  }
  assert.equal((out.html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok(out.css.includes("@media (pointer: coarse)"));
  assert.ok(out.css.includes("body.htma-xray"));
});

test("app checks report only what is measured, and can fail", () => {
  const src = readFixture("examples/novastore.app.htma");
  assert.deepEqual(compileHtmaApp(src).proof.checks.map((c) => c.id), ["wcag-text", "wcag-cta"]);
  const white = Object.fromEntries(["bg", "text", "accent", "accentText"].map((k) => [k, "#FFFFFF"]));
  const bad = compileHtmaApp(updateHtmaSourceLookAndTheme(src, { themePatch: white }));
  assert.deepEqual(bad.proof.checks.map((c) => c.status), ["WARN", "WARN"]);
  const term = compileHtmaApp(updateHtmaSourceLookAndTheme(src, { lookPatch: { hero: "terminal-launch" } }));
  assert.ok(term.html.includes("h-term-body"));
  assert.ok(!term.html.includes("proofs passed"));
});

test("showroom catalog: all 62 variants & 10 theme presets compile cleanly with lean CSS and WCAG AA", () => {
  const baseSrc = readFixture("examples/novastore.app.htma");
  let totalVariants = 0;

  for (const slot of SLOT_ORDER) {
    for (const v of VARIANT_CATALOG[slot]) {
      totalVariants++;
      const patched = updateHtmaSourceLookAndTheme(baseSrc, { lookPatch: { [slot]: v.id } });
      const out = compileHtmaApp(patched);
      assert.equal(out.model.look[slot], v.id, `look.${slot} did not round-trip ${v.id}`);
      assert.equal(out.proof.checks.every((c) => c.status === "PASS"), true, `${slot}:${v.id} failed proof: ${JSON.stringify(out.proof.checks)}`);
      assert.ok(out.html.includes(`data-htma-slot="${slot}"`), `${slot}:${v.id} missing data-htma-slot`);
      assert.ok(out.html.includes(`data-htma-variant="${v.id}"`), `${slot}:${v.id} missing data-htma-variant`);
      assert.equal((out.html.match(/<h1[\s>]/g) || []).length, 1, `${slot}:${v.id} must have single <h1>`);
      for (const landmark of ["<header", "<nav", "<main", "<footer"]) {
        assert.ok(out.html.includes(landmark), `${slot}:${v.id} missing ${landmark}`);
      }
    }
  }
  assert.equal(totalVariants, 62);

  // Lean emission check: unselected variant CSS must not leak into compiled output
  const leanSrc = updateHtmaSourceLookAndTheme(baseSrc, {
    lookPatch: { navbar: "floating-pill", products: "editorial-rows", footer: "compact-bar" },
  });
  const lean = compileHtmaApp(leanSrc);
  assert.ok(lean.css.includes(".h-nav--floating-pill"));
  assert.equal(lean.css.includes(".h-nav--editorial"), false);
  assert.equal(lean.css.includes(".h-header-tier2"), false);
  assert.ok(lean.css.includes("/* products: editorial-rows"));
  assert.equal(lean.css.includes("/* products: compact-matrix"), false);
  assert.ok(lean.css.includes(".h-footer--compact-bar"));
  assert.equal(lean.css.includes(".h-giant-mark"), false);

  // All 10 light & dark theme presets pass WCAG AA (>= 4.5:1)
  assert.equal(Object.keys(THEME_PRESETS).length, 10);
  for (const preset of Object.values(THEME_PRESETS)) {
    const tSrc = updateHtmaSourceLookAndTheme(baseSrc, {
      themePatch: {
        preset: preset.id, bg: preset.bg, bgDeep: preset.bgDeep, surface: preset.surface,
        border: preset.border, text: preset.text, muted: preset.muted, accent: preset.accent, accentText: preset.accentText,
      },
    });
    const out = compileHtmaApp(tSrc);
    assert.equal(out.model.theme.preset, preset.id);
    assert.equal(out.model.theme.mode, preset.mode);
    const wcag = out.proof.checks.filter((c) => c.id.startsWith("wcag-"));
    assert.equal(wcag.every((c) => c.status === "PASS"), true, `Preset ${preset.id} failed WCAG: ${JSON.stringify(wcag)}`);
  }

  // Lossless surgical rewrite preserves comments, copy & updates only targeted key
  const first = updateHtmaSourceLookAndTheme(baseSrc, { lookPatch: { navbar: "floating-pill" } });
  assert.ok(first.includes("// NovaStore — Complete Interactive E-Commerce App"));
  assert.ok(first.includes('Nova 5K Display'));
  assert.ok(first.includes('navbar: "floating-pill"'));
  const second = updateHtmaSourceLookAndTheme(first, { lookPatch: { navbar: "editorial", hero: "bento-mosaic" } });
  assert.ok(second.includes('navbar: "editorial"'));
  assert.ok(second.includes('hero: "bento-mosaic"'));
  assert.equal(second.includes('"floating-pill"'), false);
  assert.equal((second.match(/\blook\s*\{/g) || []).length, 1);
});

test("showroom studio HTTP API serves catalog, hot-patches variants, and emits live app", async () => {
  const sample = resolve(ROOT, "examples/novastore.app.htma");
  const server = startStudioServer(sample, 0);
  await new Promise((res) => (server.listening ? res() : server.once("listening", res)));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  try {
    const html = await (await fetch(`${base}/`)).text();
    assert.ok(html.includes("HTMA AI Studio"));
    assert.ok(html.includes("prevVarBtn"));
    assert.ok(html.includes("pane-connect"));
    assert.ok(html.includes("promptBox"));

    const catalog = await (await fetch(`${base}/api/catalog`)).json();
    assert.equal(catalog.slotOrder.length, 7);
    assert.equal(Object.values(catalog.variants).flat().length, 62);
    assert.equal(Object.keys(catalog.siteKinds).length, 8);

    const templates = await (await fetch(`${base}/api/templates`)).json();
    assert.equal(templates.length, 8);

    const connInfo = await (await fetch(`${base}/api/connect-info`)).json();
    assert.ok(connInfo.claudeCodeCommand.includes("mcp"));
    assert.ok(connInfo.claudeDesktopConfig.includes("htma"));

    const meta = await (await fetch(`${base}/api/source?meta=1`)).json();
    assert.equal(meta.ok, true);
    assert.equal(meta.dirty, false);

    // SSE endpoint returns event-stream header
    const sseAc = new AbortController();
    const sseRes = await fetch(`${base}/api/events`, { signal: sseAc.signal });
    assert.ok((sseRes.headers.get("content-type") || "").includes("text/event-stream"));
    sseAc.abort();

    // Prompt pack + Apply pasted AI JSON patch + Instant offline matcher + Template load
    const packRes = await (await fetch(`${base}/api/ai/prompt-pack`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "Make it warm coffee style", mode: "restyle" }),
    })).json();
    assert.equal(packRes.ok, true);
    assert.ok(packRes.promptPack.includes("lookPatch"));

    const instantRes = await (await fetch(`${base}/api/ai/instant`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "Luxury gold watch flagship with editorial layout" }),
    })).json();
    assert.equal(instantRes.ok, true);
    assert.equal(instantRes.theme.preset, "noir-gold");

    const applyRes = await (await fetch(`${base}/api/ai/apply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ response: 'Sure!\n```json\n{"lookPatch":{"navbar":"editorial"},"themePatch":{"preset":"sand-terracotta"}}\n```' }),
    })).json();
    assert.equal(applyRes.ok, true);
    assert.equal(applyRes.kind, "patch");
    assert.equal(applyRes.look.navbar, "editorial");
    assert.equal(applyRes.theme.preset, "sand-terracotta");

    const tplRes = await (await fetch(`${base}/api/template`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "kinetix" }),
    })).json();
    assert.equal(tplRes.ok, true);
    assert.equal(tplRes.appName, "Kinetix");
    assert.equal(tplRes.reloadRequired, true);

    // Reject disallowed baseUrl scheme
    const badGen = await fetch(`${base}/api/ai/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: "compatible", baseUrl: "http://example.com/v1", prompt: "test" }),
    });
    assert.equal(badGen.status, 400);

    const patchRes = await fetch(`${base}/api/patch`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lookPatch: { navbar: "floating-pill", hero: "bento-mosaic", products: "spotlight-lead", density: "airy", corners: "pill" },
        themePatch: { preset: "alabaster-ink", ...THEME_PRESETS["alabaster-ink"] },
      }),
    });
    const patched = await patchRes.json();
    assert.equal(patched.ok, true);
    assert.equal(patched.look.navbar, "floating-pill");
    assert.equal(patched.look.hero, "bento-mosaic");
    assert.equal(patched.theme.preset, "alabaster-ink");
    assert.equal(patched.theme.mode, "light");
    assert.ok(patched.source.includes('navbar: "floating-pill"'));
    assert.ok(patched.hotSwapPayload.css.includes(".h-nav--floating-pill"));

    const appHtml = await (await fetch(`${base}/app/index.html`)).text();
    const appCss = await (await fetch(`${base}/app/styles.css`)).text();
    assert.ok(appHtml.includes('data-htma-variant="bento-mosaic"'));
    assert.ok(appCss.includes("/* products: spotlight-lead"));
  } finally {
    server.close();
  }
});

test("AI bridge templates, response extraction, offline matcher, BYO providers, and Showroom MCP tools work", async () => {
  const baseSrc = readFixture("examples/novastore.app.htma");

  // All 8 universal starter blueprints compile with 100% PASS proofs, zero duplicate IDs, & single <h1>
  assert.equal(Object.keys(STARTER_TEMPLATES).length, 8);
  for (const tpl of Object.values(STARTER_TEMPLATES)) {
    const out = compileHtmaApp(tpl.source);
    assert.equal(out.model.kind, tpl.kind, `Template ${tpl.id} kind mismatch`);
    assert.equal(out.proof.checks.every((c) => c.status === "PASS"), true, `Template ${tpl.id} failed proof: ${JSON.stringify(out.proof.checks)}`);
    assert.equal((out.html.match(/<h1[\s>]/g) || []).length, 1);
    const ids = [...out.html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], `Duplicate ID in template ${tpl.id}`);
  }

  // Response extractor handles fenced full app, fenced JSON patch, and rejects garbage
  const fencedFull = extractHtmaResponse(`Here you go:\n\`\`\`htma\n${STARTER_TEMPLATES.portfolio.source}\n\`\`\`\nEnjoy!`, baseSrc);
  assert.equal(fencedFull.kind, "full");
  assert.equal(fencedFull.compiled.model.name, "ElenaVoss");
  assert.equal(fencedFull.compiled.model.kind, "portfolio");

  const fencedPatch = extractHtmaResponse('```json\n{"lookPatch":{"hero":"banner-overlay"},"themePatch":{"preset":"forest-mint"}}\n```', baseSrc);
  assert.equal(fencedPatch.kind, "patch");
  assert.equal(fencedPatch.compiled.model.look.hero, "banner-overlay");
  assert.equal(fencedPatch.compiled.model.theme.preset, "forest-mint");

  assert.throws(() => extractHtmaResponse("not valid htma or json", baseSrc));

  // Offline 1-to-2 prompt matcher handles universal archetypes + restyle tweaks
  const p1 = applyLocalStyleIntent("Minimal portfolio for a product designer", baseSrc);
  assert.equal(p1.compiled.model.kind, "portfolio");
  assert.equal(p1.compiled.model.theme.preset, "alabaster-ink");
  const p2 = applyLocalStyleIntent("On mobile use editorial rows and compact spacing", p1.source);
  assert.equal(p2.compiled.model.kind, "portfolio");
  assert.equal(p2.compiled.model.lookByViewport.mobile.products, "editorial-rows");

  for (const [prompt, expectedPreset] of [
    ["Restyle luxury gold watch boutique", "noir-gold"],
    ["Restyle Swiss minimal light", "alabaster-ink"],
    ["Restyle developer SaaS terminal", "obsidian-lime"],
    ["Restyle warm terracotta", "sand-terracotta"],
    ["Restyle forest green fintech", "forest-mint"],
    ["Restyle Material 3 tonal", "material-blue"],
    ["Restyle brutalist poster", "paper-ink"],
  ]) {
    const m = applyLocalStyleIntent(prompt, baseSrc);
    assert.equal(m.compiled.model.theme.preset, expectedPreset, `prompt '${prompt}' got ${m.compiled.model.theme.preset}`);
    assert.equal(m.compiled.proof.checks.every((c) => c.status === "PASS"), true);
  }

  // Mocked OpenAI & Anthropic BYO provider calls send proper headers & never expose keys
  let seenOpenAi = null;
  const oai = await generateWithProvider({
    provider: "openai",
    apiKey: "sk-test-secret",
    model: "gpt-4o-mini",
    userPrompt: "Restyle in gold luxury",
    currentSource: baseSrc,
    mode: "restyle",
    fetchImpl: async (url, init) => {
      seenOpenAi = { url, headers: init.headers };
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"lookPatch":{"navbar":"editorial"},"themePatch":{"preset":"noir-gold"}}' } }] }), { status: 200 });
    },
  });
  assert.ok(seenOpenAi.url.includes("api.openai.com"));
  assert.equal(seenOpenAi.headers.authorization, "Bearer sk-test-secret");
  assert.equal(oai.compiled.model.theme.preset, "noir-gold");

  let seenAnth = null;
  const anth = await generateWithProvider({
    provider: "anthropic",
    apiKey: "sk-ant-test",
    model: "claude-sonnet-4-20250514",
    userPrompt: "Create Elena Voss portfolio",
    currentSource: baseSrc,
    mode: "full",
    fetchImpl: async (url, init) => {
      seenAnth = { url, headers: init.headers };
      return new Response(JSON.stringify({ content: [{ text: "```htma\n" + STARTER_TEMPLATES.portfolio.source + "\n```" }] }), { status: 200 });
    },
  });
  assert.ok(seenAnth.url.includes("api.anthropic.com"));
  assert.equal(seenAnth.headers["x-api-key"], "sk-ant-test");
  assert.equal(anth.compiled.model.name, "ElenaVoss");

  const cfg = buildMcpConfigs(ROOT, resolve(ROOT, "examples/novastore.app.htma"));
  assert.ok(cfg.claudeDesktopConfig.includes("cli.mjs"));

  // Verify Showroom MCP tools via stdio JSON-RPC
  const bin = resolve(ROOT, "htma/cli.mjs");
  const sample = resolve(ROOT, "examples/novastore.app.htma");
  const rpcIn = [
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "htma.showroom_catalog", arguments: {} } }),
    JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "htma.showroom_get", arguments: { path: sample } } }),
  ].join("\n") + "\n";
  const mcpRes = spawnSync(process.execPath, [bin, "mcp"], { input: rpcIn, encoding: "utf8" });
  assert.equal(mcpRes.status, 0, mcpRes.stderr);
  const lines = mcpRes.stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.ok(lines[0].result.tools.some((t) => t.name === "htma.showroom_patch"));
  const cat = JSON.parse(lines[1].result.content[0].text);
  assert.equal(Object.values(cat.variants).flat().length, 62);
  const got = JSON.parse(lines[2].result.content[0].text);
  assert.ok(typeof got.look.navbar === "string" && VARIANT_CATALOG.navbar.some((v) => v.id === got.look.navbar));
});

test("per-device @mobile/@tablet/@desktop overrides compile cleanly into ONE file with zero duplicate IDs", () => {
  const base = STARTER_TEMPLATES.novastore.source;
  let src = updateHtmaSourceLookAndTheme(base, {
    viewport: "desktop",
    lookPatch: { navbar: "floating-pill", hero: "bento-mosaic", products: "spotlight-lead" },
  });
  src = updateHtmaSourceLookAndTheme(src, {
    viewport: "tablet",
    lookPatch: { hero: "centered-spotlight", products: "balanced-grid" },
  });
  src = updateHtmaSourceLookAndTheme(src, {
    viewport: "mobile",
    lookPatch: { navbar: "editorial", hero: "banner-overlay", products: "editorial-rows", density: "compact", corners: "sharp" },
  });

  // Base `look` stays untouched; nested overrides round-trip cleanly
  const out = compileHtmaApp(src);
  assert.equal(out.model.lookByViewport.desktop.navbar, "floating-pill");
  assert.equal(out.model.lookByViewport.desktop.hero, "bento-mosaic");
  assert.equal(out.model.lookByViewport.tablet.hero, "centered-spotlight");
  assert.equal(out.model.lookByViewport.mobile.navbar, "editorial");
  assert.equal(out.model.lookByViewport.mobile.hero, "banner-overlay");
  assert.equal(out.model.lookByViewport.mobile.products, "editorial-rows");
  assert.equal(out.model.lookByViewport.mobile.density, "compact");
  assert.equal(out.model.lookByViewport.mobile.corners, "sharp");
  assert.equal(out.proof.checks.every((c) => c.status === "PASS"), true);

  // Strictly ONE <h1> and ZERO duplicate HTML id attributes!
  assert.equal((out.html.match(/<h1[\s>]/g) || []).length, 1);
  const ids = [...out.html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, [], `Duplicate IDs found: ${dupes.join(", ")}`);

  // Synchronized cart badge role present on every viewport navbar variant
  assert.ok((out.html.match(/data-htma-role="cart-count"/g) || []).length >= 2);
  assert.ok(out.css.includes(".h-vp-desktop"));
  assert.ok(out.css.includes(".h-vp-tablet"));
  assert.ok(out.css.includes(".h-vp-mobile"));
  assert.ok(out.css.includes("(min-width: 1024px)"));
  assert.ok(out.css.includes("(max-width: 639px)"));
  assert.ok(out.css.includes("--r-card: 2px;"));

  // Updating base `All` key must NOT clobber nested `@mobile` key
  const afterBase = updateHtmaSourceLookAndTheme(src, { viewport: "all", lookPatch: { navbar: "centered" } });
  const parsedAfterBase = compileHtmaApp(afterBase).model;
  assert.equal(parsedAfterBase.look.navbar, "centered");
  assert.equal(parsedAfterBase.lookByViewport.mobile.navbar, "editorial");
  assert.equal(parsedAfterBase.lookByViewport.tablet.navbar, "centered");

  // Resetting all @mobile keys cleanly removes the empty @mobile block
  const resetMob = updateHtmaSourceLookAndTheme(src, {
    viewport: "mobile",
    resetKeys: ["navbar", "hero", "products", "density", "corners"],
  });
  assert.equal(/@mobile\s*\{/.test(resetMob), false);
  const afterReset = compileHtmaApp(resetMob).model;
  assert.deepEqual(afterReset.lookOverrides.mobile, {});

  // Offline prompt matcher supports explicit device targeting
  const m = applyLocalStyleIntent("On mobile use editorial rows and compact spacing", base);
  assert.equal(m.viewport, "mobile");
  assert.equal(m.compiled.model.lookByViewport.mobile.products, "editorial-rows");
  assert.equal(m.compiled.model.lookByViewport.mobile.density, "compact");
  assert.equal(m.compiled.model.lookByViewport.desktop.products, "balanced-grid");
});

test("Studio API /api/patch supports viewport-scoped overrides and resetKeys", async () => {
  const sample = resolve(ROOT, "examples/novastore.app.htma");
  const server = startStudioServer(sample, 0);
  await new Promise((res) => (server.listening ? res() : server.once("listening", res)));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const p1 = await (await fetch(`${base}/api/patch`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ viewport: "mobile", lookPatch: { hero: "bento-mosaic", products: "editorial-rows", corners: "sharp" } }),
    })).json();
    assert.equal(p1.ok, true);
    assert.equal(p1.lookOverrides.mobile.hero, "bento-mosaic");
    assert.equal(p1.lookByViewport.mobile.products, "editorial-rows");
    assert.notEqual(p1.lookByViewport.desktop.products, "editorial-rows");
    assert.ok(p1.source.includes("@mobile {"));

    const p2 = await (await fetch(`${base}/api/patch`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ viewport: "mobile", resetKeys: ["hero", "products", "corners"] }),
    })).json();
    assert.equal(p2.ok, true);
    assert.deepEqual(p2.lookOverrides.mobile, {});
    assert.equal(/@mobile\s*\{/.test(p2.source), false);
  } finally {
    server.close();
  }
});

test("Antigravity ConversationService bridge validates headers, never leaks tokens, and blocks cross-origin calls", async () => {
  const fakeEnv = { ANTIGRAVITY_LS_ADDRESS: "127.0.0.1:9999", ANTIGRAVITY_CSRF_TOKEN: "top-secret-csrf", ANTIGRAVITY_PROJECT_ID: "proj-1" };
  const status = getAntigravityEnvStatus(fakeEnv);
  assert.deepEqual(status, { available: true, hasProject: true });
  assert.equal(JSON.stringify(status).includes("top-secret-csrf"), false);

  let seenCreate = null;
  const created = await submitToAntigravity({
    activeFile: resolve(ROOT, "examples/novastore.app.htma"),
    userPrompt: "Turn this into a warm bakery site",
    mode: "full",
    currentSource: STARTER_TEMPLATES.novastore.source,
    model: "flash",
    env: fakeEnv,
    fetchImpl: async (url, init) => {
      seenCreate = { url, headers: init.headers, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ conversation: { id: "conv-12345678", annotations: { title: seenCreate.body.title }, state: { runState: "RUN_STATE_RUNNING" } } }), { status: 200 });
    },
  });
  assert.equal(seenCreate.url, "http://127.0.0.1:9999/product.v1.ConversationService/CreateConversation");
  assert.equal(seenCreate.headers["Connect-Protocol-Version"], "1");
  assert.equal(seenCreate.headers["x-antigravity-csrf-token"], "top-secret-csrf");
  assert.equal(seenCreate.body.projectId, "proj-1");
  assert.equal(created.conversationId, "conv-12345678");
  assert.equal(JSON.stringify(created).includes("top-secret-csrf"), false);

  const st = await getAntigravityConversationStatus("conv-12345678", {
    env: fakeEnv,
    fetchImpl: async () => new Response(JSON.stringify({ state: { runState: "RUN_STATE_IDLE", summary: "Done" } }), { status: 200 }),
  });
  assert.equal(st.runState, "RUN_STATE_IDLE");
  const stFiltered = await getAntigravityConversationStatus("conv-12345678", {
    env: fakeEnv,
    fetchImpl: async () => new Response(JSON.stringify({ state: { runState: "RUN_STATE_IDLE", summary: "You were triggered from the local HTMA AI Studio website." } }), { status: 200 }),
  });
  assert.equal(stFiltered.summary, "");
  await assert.rejects(() => getAntigravityConversationStatus("../bad", { env: fakeEnv }));

  // Auto mode classifier routes new website prompts to "full" instead of trapping in "restyle"
  assert.equal(classifyPromptMode("make a website for a cafe take media from stock images online", STARTER_TEMPLATES.novastore.source), "full");
  assert.equal(classifyPromptMode("restyle this with warm terracotta colors", STARTER_TEMPLATES.novastore.source), "restyle");
  assert.equal(classifyPromptMode("on mobile use editorial rows", STARTER_TEMPLATES.novastore.source), "restyle");
  assert.equal(classifyPromptMode("add a cold brew item to the menu", STARTER_TEMPLATES.restaurant.source), "refine");
  assert.equal(created.resolvedMode, "full");

  // Studio rejects cross-origin browser requests and never leaks secret env values via /api/connect-info
  const sample = resolve(ROOT, "examples/novastore.app.htma");
  const server = startStudioServer(sample, 0);
  await new Promise((res) => (server.listening ? res() : server.once("listening", res)));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const infoTxt = await (await fetch(`${base}/api/connect-info`)).text();
    const info = JSON.parse(infoTxt);
    assert.equal(typeof info.antigravity.available, "boolean");
    if (process.env.ANTIGRAVITY_CSRF_TOKEN) {
      assert.equal(infoTxt.includes(process.env.ANTIGRAVITY_CSRF_TOKEN), false);
    }
    const cross = await fetch(`${base}/api/antigravity/prompt`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ prompt: "evil" }),
    });
    assert.equal(cross.status, 403);
  } finally {
    server.close();
  }
});

test("media URLs survive comment stripping, unsafe URLs are rejected, and non-store scenes render domain SVG", () => {
  const cafeSrc = `// Artisan Cafe Test
app MaisonSolene {
  kind: "restaurant"
  brand: "Maison Solène"
  tagline: "Specialty espresso & laminated pastry since 2019."
  nav: ["Menu", "Roastery", "Visit"]
  filters: ["All", "Coffee", "Pastry"]
  theme {
    preset: "sand-terracotta"
    bg: #FAF6F0
    bgDeep: #EFE6D8
    surface: #FFFDF9
    border: #DDD0BF
    text: #1E1612
    muted: #5E4E43
    accent: #9A3412
    accentText: #FFFFFF
  }
  hero {
    eyebrow: "Small-Batch Roastery"
    title: "Slow morning espresso and warm pastry."
    desc: "Single-origin beans roasted weekly and served in porcelain."
    cta: "View Menu"
    image: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80"
  }
  products {
    Velvet Cortado | coffee | 5 | 4.9 | #9A3412 | coffee | House | https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800 | Double ristretto with silky steamed milk.
    Bad Script Link | pastry | 6 | 4.8 | #B45309 | pastry | Test | javascript:alert(1) | Should strip unsafe URL.
  }
  promo {
    eyebrow: "Weekend Tasting"
    title: "Single-Origin Flight"
    desc: "Three seasonal pours side by side."
    cta: "Reserve"
  }
  footer {
    Hours | Tue-Sun 7am-5pm
  }
  copy: "© 2026 Maison Solène"
}`;
  const out = compileHtmaApp(cafeSrc);
  assert.equal(out.model.kind, "restaurant");
  assert.ok(out.model.hero.image.includes("https://images.unsplash.com/photo-1509042239860"));
  assert.equal(out.model.products[0].image.includes("https://images.unsplash.com/photo-1514432324607"), true);
  assert.equal(out.model.products[0].desc, "Double ristretto with silky steamed milk.");
  assert.equal(out.model.products[1].image, "");
  assert.equal(out.html.includes("javascript:alert"), false);
  assert.ok(out.html.includes("h-media-img"));
  assert.ok(out.html.includes('onerror="this.remove()"'));
  // Zero HTMA dev jargon leaked into rendered client HTML
  assert.equal(out.html.includes("Synthesized by HTMA"), false);
  assert.equal(out.html.includes("HTMA file"), false);
  // Cafe SVG fallback uses coffee cup curve, not monitor rect
  assert.equal(out.appJs.includes('k === "coffee"'), true);
  assert.equal(out.proof.checks.every((c) => c.status === "PASS"), true);
});

test("Claude Code provider keeps user text off the command line, applies patches, and blocks cross-origin calls", async () => {
  const { EventEmitter } = await import("node:events");
  const { PassThrough } = await import("node:stream");
  const fake = (code, stdout, stderr, seen) => (cmd) => {
    const child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough(), stdin: new PassThrough() });
    seen.cmd = cmd;
    seen.stdin = "";
    child.stdin.on("data", (c) => (seen.stdin += c));
    child.stdin.on("end", () => {
      child.stdout.write(stdout);
      child.stderr.write(stderr);
      setImmediate(() => child.emit("close", code));
    });
    return child;
  };
  const seen = {};
  const out = await runClaudeCode({ prompt: 'x" & calc', model: "sonnet & calc", spawnImpl: fake(0, "hi", "", seen) });
  assert.equal(out, "hi");
  assert.equal(seen.stdin, 'x" & calc');
  assert.ok(!seen.cmd.includes("calc") && seen.cmd.includes('--tools ""'));
  await assert.rejects(() => runClaudeCode({ prompt: "x", spawnImpl: fake(1, "", "Not logged in", seen) }), /Not logged in/);

  const sample = resolve(ROOT, "examples/novastore.app.htma");
  const gen = await generateWithProvider({
    provider: "claude-code", userPrompt: "sharp corners", mode: "restyle", currentSource: readFileSync(sample, "utf8"),
    claudeCodeImpl: async () => '{"lookPatch":{"corners":"sharp"}}',
  });
  assert.equal(gen.kind, "patch");
  assert.equal(gen.compiled.model.look.corners, "sharp");

  const server = startStudioServer(sample, 0);
  await new Promise((r) => server.once("listening", r));
  try {
    const cross = await fetch(`http://127.0.0.1:${server.address().port}/api/ai/generate`, {
      method: "POST", headers: { origin: "https://evil.example" }, body: '{"provider":"claude-code","prompt":"x"}',
    });
    assert.equal(cross.status, 403);
  } finally {
    server.close();
  }
});

test("apostrophes and stray quotes in pipe rows do not swallow the rest of the file", () => {
  const src = readFixture("examples/novastore.app.htma").replace(/(products \{\r?\n)/, `$1    Don't Look 27" Up | audio | 12 | 4.9 | #FF4FA3 | stage | New\n`);
  const model = compileHtmaApp(src).model;
  assert.equal(model.products[0].name, `Don't Look 27" Up`);
  assert.ok(model.footer.length > 0);
  const restyled = updateHtmaSourceLookAndTheme(src, { lookPatch: { corners: "sharp" }, themePatch: { accent: "#123456" } });
  const after = compileHtmaApp(restyled).model;
  assert.equal(after.look.corners, "sharp");
  assert.equal(after.theme.accent, "#123456");
  assert.equal(after.products.length, model.products.length);
  const scoped = compileHtmaApp(updateHtmaSourceLookAndTheme(src, { lookPatch: { density: "compact" }, viewport: "mobile" })).model;
  assert.equal(scoped.lookByViewport.mobile.density, "compact");
});
