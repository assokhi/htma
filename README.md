# HTMA

> **Status:** experimental, and changing direction. HTMA began as a UI markup language. The next step is a tool that finds CSS fixes for broken responsive layouts and tests them in a real browser. See the [adoption plan](plan/10-adoption-plan.md). The original language is kept at the `htma-language-archive` tag.

HTMA is a small UI language with a layout solver. It predicts how a screen will fit at mobile, tablet and desktop sizes without opening a browser, and reports problems such as overflow and small touch targets. It needs only Node.js, with no npm packages and no build step.

## Why HTMA Exists

HTML + CSS scatter layout, sizing, responsiveness, state, and inter-component coupling across implicit cascade rules. It is hard for an AI agent to tell from HTML alone whether a control overflows at `390px`, shrinks below `44px` on a landscape tablet, wraps unexpectedly under real copy, or collides with a wrapped header.

HTMA makes every node's **fit**, **scale**, **overflow policy**, **viewport matrix** (`mobile` / `tablet` / `desktop` + `orientation`/`pointer`/`safeArea`), **container triggers** (`@parent`), **component contracts**, **shared layout signals** (`shares`/`reads`), and **worst-case content hints** (`sample`/`maxChars`) explicit, so they can be checked before rendering.

## Quick Start (Zero Dependencies)

Requires only Node.js `>= 22` (runs directly as pure stdlib ESM — zero installs, zero `node_modules`). On Windows, add the `bin` folder to `PATH` or call `.\bin\htma.cmd`:

```powershell
# Scaffold a new standalone .htma screen
.\bin\htma.cmd init my-page.htma

# Inspect the compact Spatial Tree Digest (mobile / tablet / desktop + 18 sweeps)
.\bin\htma.cmd digest plan\examples\dashboard-shell.htma

# Explain exact layout math for one node & viewport
.\bin\htma.cmd explain plan\examples\dashboard-shell.htma kpi_grid tablet

# Check diagnostics (JSON or human-readable)
.\bin\htma.cmd check plan\examples\dashboard-shell.htma

# Format, dump canonical JSON AST, extract multi-agent contracts
.\bin\htma.cmd fmt plan\examples\dashboard-shell.htma
.\bin\htma.cmd ast plan\examples\dashboard-shell.htma
.\bin\htma.cmd contracts plan\examples\dashboard-shell.htma

# Atomic hash-guarded patching & blast-radius analysis
.\bin\htma.cmd blast-radius plan\examples\dashboard-shell.htma patch.json
.\bin\htma.cmd patch plan\examples\dashboard-shell.htma patch.json --write

# Compile to semantic HTML5 + @layer CSS + a small signal/probe runtime
.\bin\htma.cmd build plan\examples\dashboard-shell.htma --out out\dashboard

# Real headless Chromium parity oracle & font calibration (auto-loads .htma.fontmetrics.json)
.\bin\htma.cmd calibrate-fonts plan\examples\dashboard-shell.htma
.\bin\htma.cmd verify-browser plan\examples\dashboard-shell.htma

# Start stdio JSON-RPC 2.0 MCP server for AI agents
.\bin\htma.cmd mcp
```

Run tests & real-Chromium benchmarks directly (zero build step):

```powershell
node --test tests\*.test.mjs
node benchmarks\run-benchmarks.mjs
```

## Benchmark Results

Measured on 8 sample pages written for this project, each rendered in headless Chromium at 6 screen sizes (836 elements compared). Full numbers: [benchmarks/report.md](benchmarks/report.md).

| Metric | Result |
| --- | ---: |
| Average solve time per page, including 18 widths | about 11-15 ms |
| Median size error vs Chromium (width / height) | 0 px / 0 px |
| 95th percentile error, with the included font calibration | 3 px / 2 px |
| 95th percentile error, without calibration | 7 px / 2 px |
| Text wrapping matches Chromium | 100% |

The largest errors were 39 px, on a few text and button widths.

## Known Limitations

- **Only `.htma` files.** The solver cannot check existing HTML, React or Tailwind code.
- **The `app` format's "proof" output is not a proof.** In `app { ... }` files, 8 of the 10 checks always print `PASS` without measuring anything. Only the two contrast checks are calculated. A long brand name can push the cart button off a phone screen and still show all `PASS`. Check these pages in a browser.
- **Unknown sections are dropped silently** in `app` files.
- **The 15 bug-detection cases are regression tests.** They were written to trigger HTMA's own rules, so they do not show how many real-world bugs it finds.
- **No token savings are claimed.** The figures in the benchmark report compare HTMA source with HTMA's own compiled output plus a DOM dump, not with code a person or agent would write. In the one like-for-like page, the `module` format was about 3.5% smaller than plain HTML, CSS and JS.

## Repository Structure

```text
htma/
├── htma/                      # Pure zero-dependency HTMA language engine (.mjs, Node stdlib only)
│   ├── spec*.mjs              # Disjoint mobile/tablet/desktop tiers, 11 profiles, 18 sweeps, primitives, E/W/D codes
│   ├── ast*.mjs               # Lossless AST helpers, canonical formatter, SHA-256 astHash, JSON AST codec
│   ├── parser.mjs             # Hand-written lexer + recursive-descent parser with exact spans
│   ├── text-metrics.mjs       # Glyph tables, conservative/i18n-expand, calibrated font metrics loader
│   ├── ir*.mjs                # Token/unit/fluid/WCAG resolver, component/repeat expander, signal DAG & cycle checks
│   ├── solver.mjs             # Deterministic multi-viewport layout solver, Spatial Digest, explain()
│   ├── patch.mjs              # Hash-guarded atomic patcher (incl. insert/remove/move), blast-radius, contracts, envelopes
│   ├── emitter-web.mjs        # Semantic HTML5 + @layer CSS + a small signal/probe runtime
│   ├── oracle.mjs             # Zero-dep Chromium CDP oracle + font-metric calibrator
│   └── cli.mjs                # `htma` CLI + stdio JSON-RPC 2.0 MCP server
├── bin/                       # Launchers (`htma.cmd` for Windows, `htma` for POSIX)
├── docs/agent-cheatsheet.md   # Compact prompt reference for AI agents authoring .htma
├── fixtures/                  # Golden & 8-page benchmark .htma corpus
├── benchmarks/                # Real Chromium + mutation benchmark harness & report.md/json
├── tests/                     # Zero-dep `node:test` suite
├── plan/                      # Architecture specs, worked example, and 5 Draft 2020-12 JSON Schemas
├── .htma.fontmetrics.json     # Chromium-calibrated glyph width table (auto-loaded by CLI)
└── htma.config.json           # Default viewport tier & severity configuration
```

## Notes on Native Binary Compilation

On this Windows host, OS Application Control blocks execution of freshly compiled unsigned `.exe` binaries (`cargo` and `go build` executables), so HTMA runs cleanly via zero-dependency standalone `.mjs` modules through the signed `node` runtime (`bin/htma.cmd` / `bin/htma`) with **zero `npm`, zero `node_modules`, and zero build step**. On hosts without unsigned-binary restrictions, the self-contained modules can also be compiled into a single native binary or ported straight to Go/Rust following [plan/06-compiler-ir-and-targets.md](plan/06-compiler-ir-and-targets.md).

## Specification Docs

Start at [plan/00-master-roadmap.md](plan/00-master-roadmap.md) and [docs/agent-cheatsheet.md](docs/agent-cheatsheet.md). Full specs live in [plan/](plan/):
- [01-problem-analysis.md](plan/01-problem-analysis.md) · [02-language-spec.md](plan/02-language-spec.md) · [03-fit-scale-and-layout-model.md](plan/03-fit-scale-and-layout-model.md) · [04-responsive-viewports-and-contracts.md](plan/04-responsive-viewports-and-contracts.md) · [05-agent-intercommunication-protocol.md](plan/05-agent-intercommunication-protocol.md) · [06-compiler-ir-and-targets.md](plan/06-compiler-ir-and-targets.md) · [07-diagnostics-and-static-checks.md](plan/07-diagnostics-and-static-checks.md) · [08-testing-benchmarks-and-validation.md](plan/08-testing-benchmarks-and-validation.md) · [09-implementation-plan.md](plan/09-implementation-plan.md)
