import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { emitWebTarget } from "../htma/emitter-web.mjs";
import { buildIr } from "../htma/ir.mjs";
import { compareManifestWithSnapshots, runBrowserProbeOnPages } from "../htma/oracle.mjs";
import { parseHtma } from "../htma/parser.mjs";
import { VIEWPORT_PROFILES } from "../htma/spec.mjs";
import { formatSpatialDigest, solveScreen } from "../htma/solver.mjs";

const ROOT = resolve(import.meta.dirname, "..");

const BENCH_PAGES = [
  { id: "01-dashboard-shell", file: "plan/examples/dashboard-shell.htma" },
  { id: "02-pricing-tiers", file: "fixtures/bench/02-pricing-tiers.htma" },
  { id: "03-auth-onboarding", file: "fixtures/bench/03-auth-onboarding.htma" },
  { id: "04-product-detail", file: "fixtures/bench/04-product-detail.htma" },
  { id: "05-settings-console", file: "fixtures/bench/05-settings-console.htma" },
  { id: "06-inbox-master-detail", file: "fixtures/bench/06-inbox-master-detail.htma" },
  { id: "07-navbar-overflow", file: "fixtures/bench/07-navbar-overflow.htma" },
  { id: "08-metrics-card-library", file: "fixtures/bench/08-metrics-card-library.htma" },
];

const ORACLE_PROFILE_IDS = ["mobile", "tablet", "desktop", "mobile.land", "tablet.land", "desktop.wide"];

// Transparent character-based BPE estimate (~4 chars/token)
const estTokens = (text) => Math.ceil(text.length / 4);
const estScreenshotTokens = 765 * 3; // conservative 3-viewport image budget (mobile/tablet/desktop)

// 15 realistic UI bugs injected as minimal HTMA snippets -> test HTMA static recall & auto-fix rate
const MUTATION_CASES = [
  {
    name: "Bare spatial unit (pad: 16)",
    expectedCode: "HTMA-E201",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); pad: 16 } }`,
  },
  {
    name: "Unknown design token ($color.ghost)",
    expectedCode: "HTMA-E202",
    src: `module m\ntokens d { baseFont: 16px, color: { bg: #0F172A }, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); bg: $color.ghost } }`,
  },
  {
    name: "Numeric z-index hack (layer: 9999)",
    expectedCode: "HTMA-E204",
    src: `module m\ntokens d { baseFont: 16px, layers: [base, header] }\nscreen S { stack #r { fit: fill, vp(100dvh); layer: 9999 } }`,
  },
  {
    name: "Duplicate main landmark",
    expectedCode: "HTMA-E210",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); main #a {} main #b {} } }`,
  },
  {
    name: "Missing media alt attribute",
    expectedCode: "HTMA-E105",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); media #img { ratio: 16:9 } } }`,
  },
  {
    name: "Missing accessible button label",
    expectedCode: "HTMA-E211",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); button #b { fit: fixed(44px), fixed(44px) } } }`,
  },
  {
    name: "Horizontal overflow under overflow: error",
    expectedCode: "HTMA-E301",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); row #bar { fit: fill, hug; button #a { label: "A"; fit: fixed(220px), fixed(44px) } button #b { label: "B"; fit: fixed(220px), fixed(44px) } } } }`,
  },
  {
    name: "Touch target < 44px on coarse / tablet.land",
    expectedCode: "HTMA-E303",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); button #b { label: "OK"; fit: fixed(32px), fixed(32px) } } }`,
  },
  {
    name: "Unbounded scroll axis (hug height)",
    expectedCode: "HTMA-E304",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, hug; scroll #s { axis: y; fit: fill, hug } } }`,
  },
  {
    name: "Signal dependency cycle (A <-> B)",
    expectedCode: "HTMA-E309",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); header #a { safeArea: pad; shares { height: self.h } reads { x: b.height } } stack #b { shares { height: self.h } reads { y: a.height } } } }`,
  },
  {
    name: "Missing safeArea on edge-pinned header",
    expectedCode: "HTMA-E310",
    src: `module m\ntokens d { baseFont: 16px, layers: [base, header] }\nscreen S { stack #r { fit: fill, vp(100dvh); header #h { layer: header; pad: 12px } } }`,
  },
  {
    name: "Hidden mobile action without movedTo parity",
    expectedCode: "HTMA-E311",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); button #b { label: "Save"; fit: fixed(80px), fixed(44px); @mobile { visible: false } } } }`,
  },
  {
    name: "Low WCAG AA text contrast (1.16:1)",
    expectedCode: "HTMA-E312",
    src: `module m\ntokens d { baseFont: 16px, color: { bg: #FFFFFF, fg: #EEEEEE }, type: { b: { size: 15px, weight: 400, line: 1.4, font: "Inter" } }, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); bg: $color.bg; text #t "Hi" { sample: "Hi"; style: $type.b; color: $color.fg } } }`,
  },
  {
    name: "Orphan 3+1 grid row on tablet",
    expectedCode: "HTMA-W406",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); grid #g { fit: fill, hug; cols: auto-fit(min: 210px, max: 1fr); gap: 16px; repeat #items { count: 4..4 (sample: 4); stack #c { fit: fill, fixed(60px) } } } } }`,
  },
  {
    name: "Tight interactive button gap (< 8px on coarse)",
    expectedCode: "HTMA-W408",
    src: `module m\ntokens d { baseFont: 16px, layers: [base] }\nscreen S { stack #r { fit: fill, vp(100dvh); row #bar { fit: fill, hug; gap: 2px; button #a { label: "A"; fit: fixed(60px), fixed(44px) } button #b { label: "B"; fit: fixed(60px), fixed(44px) } } } }`,
  },
];

// ---- 1. Static Solve, Compile & Token Measurement ----
const compiledPages = [];
const tokenRows = [];
let calibratedFonts;
try {
  const rawCal = JSON.parse(readFileSync(resolve(ROOT, ".htma.fontmetrics.json"), "utf8"));
  calibratedFonts = rawCal?.fonts;
} catch {}
const metricsMode = calibratedFonts ? "calibrated-browser" : "bundled-default";

for (const page of BENCH_PAGES) {
  const src = readFileSync(resolve(ROOT, page.file), "utf8");
  const parsed = parseHtma(src, page.file);
  const ir = buildIr(parsed.ast);
  ir.diagnostics.unshift(...parsed.diagnostics);
  const manifest = solveScreen(ir, 0, { includeExtendedProfiles: true, metricsMode, calibratedFonts });
  const digest = formatSpatialDigest(ir, manifest);
  const built = emitWebTarget(ir, 0);

  const webSource = built.html + "\n" + built.css + "\n" + built.runtimeJs;
  compiledPages.push({
    id: page.id,
    src,
    manifest,
    digest,
    built,
    solveMs: manifest.summary.solveDurationMs,
    sourceTokensHtma: estTokens(src),
    sourceTokensWeb: estTokens(webSource),
    digestTokens: estTokens(digest),
    runtimeBytes: Buffer.byteLength(built.runtimeJs, "utf8"),
  });
}

// ---- 2. Real Headless Chromium Oracle Verification ----
const profiles = ORACLE_PROFILE_IDS.map((id) => VIEWPORT_PROFILES[id]).filter(Boolean);
const oracleRun = await runBrowserProbeOnPages(
  compiledPages.map((p) => ({ key: p.id, built: p.built, profiles })),
);

const pageOracleRows = [];
let allErrWs = [];
let allErrHs = [];
let totalNodesCompared = 0;
let totalDocScrollbars = 0;
let totalNodeScrollbars = 0;
let totalWrapRateSum = 0;
const topDriftExamples = [];

for (const p of compiledPages) {
  const snaps = oracleRun.results[p.id] ?? {};
  const report = compareManifestWithSnapshots(p.manifest, snaps, 2, oracleRun.browserPath);
  const probeDumpTokens = estTokens(JSON.stringify(snaps));

  // Verify loop cost: source + 1 verification payload
  const htmaLoopTokens = p.sourceTokensHtma + p.digestTokens;
  const webDomLoopTokens = p.sourceTokensWeb + probeDumpTokens;
  const webDomPlusShotTokens = p.sourceTokensWeb + probeDumpTokens + estScreenshotTokens;

  tokenRows.push({
    id: p.id,
    solveMs: p.solveMs,
    htmaSrcTok: p.sourceTokensHtma,
    webSrcTok: p.sourceTokensWeb,
    digestTok: p.digestTokens,
    domDumpTok: probeDumpTokens,
    htmaLoopTok: htmaLoopTokens,
    webDomLoopTok: webDomLoopTokens,
    savingsVsDomPct: Number(((1 - htmaLoopTokens / webDomLoopTokens) * 100).toFixed(1)),
    savingsVsDomShotPct: Number(((1 - htmaLoopTokens / webDomPlusShotTokens) * 100).toFixed(1)),
    staticErrors: p.manifest.summary.errorCount,
    staticWarnings: p.manifest.summary.warningCount,
    runtimeBytes: p.runtimeBytes,
  });

  for (const item of report.items) {
    allErrWs.push(item.errW);
    allErrHs.push(item.errH);
    if (item.errW > 2 || item.errH > 2) {
      topDriftExamples.push({ page: p.id, ...item });
    }
  }
  totalNodesCompared += report.nodesCompared;
  totalDocScrollbars += report.unexpectedDocScrollbars;
  totalNodeScrollbars += report.unexpectedNodeScrollbars;
  totalWrapRateSum += report.wrapLineMatchRate;

  pageOracleRows.push({
    id: p.id,
    nodesCompared: report.nodesCompared,
    medianErrW: report.medianWidthErrorPx,
    medianErrH: report.medianHeightErrorPx,
    p95ErrW: report.p95WidthErrorPx,
    p95ErrH: report.p95HeightErrorPx,
    wrapMatchPct: report.wrapLineMatchRate,
    docScrollbars: report.unexpectedDocScrollbars,
    nodeScrollbars: report.unexpectedNodeScrollbars,
    driftCount: report.diagnostics.length,
  });
}

const pct = (arr, q) => {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))];
};

// ---- 3. 15-Bug Mutation Detection Benchmark ----
const mutationResults = [];
let detectedCount = 0;
let autoFixCount = 0;
let totalMutSolveMs = 0;

for (const mc of MUTATION_CASES) {
  const t0 = performance.now();
  const parsed = parseHtma(mc.src, "mut.htma");
  const ir = buildIr(parsed.ast);
  ir.diagnostics.unshift(...parsed.diagnostics);
  const manifest = solveScreen(ir, 0, { includeExtendedProfiles: true });
  const elapsed = performance.now() - t0;
  totalMutSolveMs += elapsed;

  const hit = manifest.diagnostics.find((d) => d.code === mc.expectedCode);
  const detected = Boolean(hit);
  const hasFix = Boolean(hit?.fixes && hit.fixes.length > 0);
  if (detected) detectedCount++;
  if (hasFix) autoFixCount++;

  mutationResults.push({
    name: mc.name,
    expectedCode: mc.expectedCode,
    detected,
    hasAutoFix: hasFix,
    solveMs: Number(elapsed.toFixed(2)),
    allCodes: manifest.diagnostics.map((d) => d.code),
  });
}

// ---- 4. Aggregate Summary ----
const avg = (arr) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
const avgSolveMs = Number(avg(tokenRows.map((r) => r.solveMs)).toFixed(2));
const avgHtmaLoop = Math.round(avg(tokenRows.map((r) => r.htmaLoopTok)));
const avgWebDomLoop = Math.round(avg(tokenRows.map((r) => r.webDomLoopTok)));
const avgSavingsDom = Number(((1 - avgHtmaLoop / avgWebDomLoop) * 100).toFixed(1));
const avgSavingsDomShot = Number(((1 - avgHtmaLoop / (avgWebDomLoop + estScreenshotTokens)) * 100).toFixed(1));
const recallPct = Number(((detectedCount / MUTATION_CASES.length) * 100).toFixed(1));
const autoFixPct = Number(((autoFixCount / MUTATION_CASES.length) * 100).toFixed(1));

const summary = {
  generatedAt: new Date().toISOString(),
  browserPath: oracleRun.browserPath,
  pagesCount: BENCH_PAGES.length,
  viewportsPerPage: ORACLE_PROFILE_IDS.length,
  totalBrowserRenders: BENCH_PAGES.length * ORACLE_PROFILE_IDS.length,
  totalNodesCompared,
  avgSolveMs,
  avgHtmaSrcTokens: Math.round(avg(tokenRows.map((r) => r.htmaSrcTok))),
  avgWebSrcTokens: Math.round(avg(tokenRows.map((r) => r.webSrcTok))),
  avgDigestTokens: Math.round(avg(tokenRows.map((r) => r.digestTok))),
  avgDomDumpTokens: Math.round(avg(tokenRows.map((r) => r.domDumpTok))),
  avgSavingsVsDomPct: avgSavingsDom,
  avgSavingsVsDomShotPct: avgSavingsDomShot,
  medianWidthErrorPx: pct(allErrWs, 50),
  medianHeightErrorPx: pct(allErrHs, 50),
  p95WidthErrorPx: pct(allErrWs, 95),
  p95HeightErrorPx: pct(allErrHs, 95),
  avgWrapLineMatchPct: Number(avg(pageOracleRows.map((r) => r.wrapMatchPct)).toFixed(1)),
  unexpectedDocScrollbars: totalDocScrollbars,
  unexpectedNodeScrollbars: totalNodeScrollbars,
  mutationRecallPct: recallPct,
  mutationDetected: `${detectedCount}/${MUTATION_CASES.length}`,
  mutationAutoFixPct: autoFixPct,
  avgMutationSolveMs: Number((totalMutSolveMs / MUTATION_CASES.length).toFixed(2)),
};

topDriftExamples.sort((a, b) => Math.max(b.errW, b.errH) - Math.max(a.errW, a.errH));

const reportJson = {
  summary,
  tokenRows,
  pageOracleRows,
  mutationResults,
  topDriftExamples: topDriftExamples.slice(0, 12),
};

mkdirSync(resolve(ROOT, "benchmarks"), { recursive: true });
writeFileSync(resolve(ROOT, "benchmarks/report.json"), JSON.stringify(reportJson, null, 2), "utf8");

const mdLines = [
  "# HTMA Benchmark Report",
  "",
  `> Generated: \`${summary.generatedAt}\` · Browser: \`${summary.browserPath}\` · Renders: **${summary.totalBrowserRenders}** (${summary.pagesCount} pages × ${summary.viewportsPerPage} profiles) · Nodes compared: **${summary.totalNodesCompared}**`,
  "",
  "## Executive Scorecard",
  "",
  "| Metric | Measured Result | North-Star Target | Status |",
  "| --- | ---: | ---: | --- |",
  `| Avg static solve latency (incl. 18 sweep widths) | **${summary.avgSolveMs} ms** | \`< 50 ms\` | ${summary.avgSolveMs < 50 ? "PASS" : "MISS"} |`,
  `| Median box error vs Chromium (width / height) | **${summary.medianWidthErrorPx} px / ${summary.medianHeightErrorPx} px** | \`<= 2 px\` | ${summary.medianWidthErrorPx <= 2 && summary.medianHeightErrorPx <= 2 ? "PASS" : "TUNE"} |`,
  `| p95 box error vs Chromium (width / height) | **${summary.p95WidthErrorPx} px / ${summary.p95HeightErrorPx} px** | \`<= 5 px\` | ${summary.p95WidthErrorPx <= 5 && summary.p95HeightErrorPx <= 5 ? "PASS" : "TUNE"} |`,
  `| Wrap-line match rate vs Chromium | **${summary.avgWrapLineMatchPct}%** | \`>= 95%\` | ${summary.avgWrapLineMatchPct >= 95 ? "PASS" : "TUNE"} |`,
  `| Unexpected root horizontal scrollbars (Chromium) | **${summary.unexpectedDocScrollbars}** | \`0\` | ${summary.unexpectedDocScrollbars === 0 ? "PASS" : "FAIL"} |`,
  `| Mutation bug-detection recall (zero browser!) | **${summary.mutationDetected} (${summary.mutationRecallPct}%)** | \`>= 95%\` | ${summary.mutationRecallPct >= 95 ? "PASS" : "TUNE"} |`,
  `| Mutations with machine-applicable repair patch | **${summary.mutationAutoFixPct}%** | — | INFO |`,
  `| Token savings (author + verify vs HTML/CSS + DOM dump) | **${summary.avgSavingsVsDomPct}%** | \`>= 35%\` | ${summary.avgSavingsVsDomPct >= 35 ? "PASS" : "TUNE"} |`,
  `| Token savings (vs HTML/CSS + DOM dump + 3 screenshots) | **${summary.avgSavingsVsDomShotPct}%** | \`>= 35%\` | ${summary.avgSavingsVsDomShotPct >= 35 ? "PASS" : "TUNE"} |`,
  "",
  "## 1. Per-Page Token Economics & Solve Latency",
  "",
  "| Page | Solve (ms) | HTMA src tok | Web src tok | Digest tok | DOM dump tok | Savings vs DOM | Savings vs DOM+Shots | Static E/W |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  ...tokenRows.map(
    (r) =>
      `| \`${r.id}\` | ${r.solveMs} | ${r.htmaSrcTok} | ${r.webSrcTok} | ${r.digestTok} | ${r.domDumpTok} | **${r.savingsVsDomPct}%** | **${r.savingsVsDomShotPct}%** | ${r.staticErrors}E / ${r.staticWarnings}W |`,
  ),
  "",
  "## 2. Real Chromium Parity Oracle (Uncalibrated Bundled Font Metrics)",
  "",
  "| Page | Nodes | Med Δw | Med Δh | p95 Δw | p95 Δh | Wrap Match | Root Scroll | Node Scroll | Drift >2px |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...pageOracleRows.map(
    (r) =>
      `| \`${r.id}\` | ${r.nodesCompared} | ${r.medianErrW}px | ${r.medianErrH}px | ${r.p95ErrW}px | ${r.p95ErrH}px | ${r.wrapMatchPct}% | ${r.docScrollbars} | ${r.nodeScrollbars} | ${r.driftCount} |`,
  ),
  "",
  "## 3. Top Geometry Drifts (Actionable Compiler/Solver Backlog)",
  "",
  "| Page | Viewport | Node | Kind | Pred | Chromium | Δw | Δh |",
  "| --- | --- | --- | --- | --- | --- | ---: | ---: |",
  ...topDriftExamples.slice(0, 12).map(
    (d) =>
      `| \`${d.page}\` | \`${d.viewportId}\` | \`#${d.nodeId}\` | ${d.kind} | ${d.predW}×${d.predH} | ${d.actualW}×${d.actualH} | ${d.errW}px | ${d.errH}px |`,
  ),
  "",
  "## 4. 15-Bug Mutation Detection Recall (Static, Zero Browser)",
  "",
  "| Mutation | Expected | Detected | Auto-Fix Patch | Solve (ms) |",
  "| --- | --- | :---: | :---: | ---: |",
  ...mutationResults.map(
    (m) =>
      `| ${m.name} | \`${m.expectedCode}\` | ${m.detected ? "YES" : "NO"} | ${m.hasAutoFix ? "YES" : "—"} | ${m.solveMs} |`,
  ),
  "",
  "### Methodology Note",
  "- Token estimates use a transparent `chars / 4` BPE approximation across HTMA source, compiled semantic HTML+CSS+JS, compact Spatial Tree Digest, and raw 6-viewport Chromium probe JSON dump.",
  "- Screenshot comparison adds a conservative `765 tokens × 3 canonical viewports = 2,295 tokens` budget.",
  "- Notice HTMA compiles *and* audits 6 viewports + 18 sweep widths statically with zero browser launch for the mutation suite.",
  "",
];

writeFileSync(resolve(ROOT, "benchmarks/report.md"), mdLines.join("\n"), "utf8");

console.log("=== HTMA BENCHMARK SUMMARY ===");
console.log(JSON.stringify(summary, null, 2));
if (topDriftExamples.length > 0) {
  console.log("=== TOP DRIFTS ===");
  for (const d of topDriftExamples.slice(0, 8)) {
    console.log(`  ${d.page} @ ${d.viewportId} #${d.nodeId} (${d.kind}): pred=${d.predW}x${d.predH} actual=${d.actualW}x${d.actualH} (dw=${d.errW}, dh=${d.errH})`);
  }
}
