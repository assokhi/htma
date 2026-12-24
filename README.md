# HTMA — AI-Agent-Native UI Markup Language

> **Status:** Standalone Zero-Dependency `v0.1.0` · **No `npm`, no `node_modules`, no TypeScript build step, zero third-party packages.**

HTMA is a self-contained declarative UI language, deterministic multi-viewport layout solver, browser parity oracle, and agent-intercommunication runtime designed so AI agents can **know mathematically how UI fits, scales, behaves, and communicates** across **mobile**, **tablet**, and **desktop** viewports before rendering a browser.

## Why HTMA Exists

HTML + CSS scatter layout, sizing, responsiveness, state, and inter-component coupling across implicit cascade rules. AI agents reading HTML cannot tell whether a control overflows at `390px`, shrinks below `44px` on a landscape tablet, wraps unexpectedly under real copy, or collides with a wrapped header.

HTMA makes every node's **fit**, **scale**, **overflow policy**, **viewport matrix** (`mobile` / `tablet` / `desktop` + `orientation`/`pointer`/`safeArea`), **container triggers** (`@parent`), **component contracts**, **shared layout signals** (`shares`/`reads`), and **worst-case content hints** (`sample`/`maxChars`) explicit and statically provable.

## Quick Start (Zero Dependencies)

Requires only Node.js `>= 22` (runs directly as pure stdlib ESM — zero installs, zero `node_modules`). On Windows, add `d:\projects\htma\bin` to `PATH` or call `.\bin\htma.cmd`:

```powershell
# Scaffold a new standalone .htma screen
.\bin\htma.cmd init my-page.htma

# Inspect compact ~440-token Spatial Tree Digest (mobile / tablet / desktop + 18 sweeps)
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

# Compile to semantic HTML5 + @layer CSS + 1.8 KB signal/probe runtime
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

## Measured Benchmark Results ([benchmarks/report.md](benchmarks/report.md))

Across **48 real headless Chromium renders** (8 real-world UI pages × 6 profiles = **811 nodes** compared) + **15 injected responsive mutations**:

| Metric | Measured | Target | Status |
| --- | ---: | ---: | --- |
| Avg static solve latency (incl. 18 sweep widths) | **11.36 ms** | `< 50 ms` | **PASS** |
| Median box error vs Chromium (w / h) | **0 px / 0 px** | `<= 2 px` | **PASS** |
| p95 box error vs Chromium (w / h) | **1 px / 2 px** | `<= 5 px` | **PASS** |
| Wrap-line match rate vs Chromium | **100%** | `>= 95%` | **PASS** |
| Unexpected root / node scrollbars | **0 / 0** | `0` | **PASS** |
| Mutation bug-detection recall (zero browser) | **15/15 (100%)** (`2.2 ms` avg) | `>= 95%` | **PASS** |
| Mutations with machine-applicable repair patch | **80% (12/15)** | — | INFO |
| Token savings vs HTML/CSS + DOM dump | **86.7%** | `>= 35%` | **PASS** |
| Token savings vs DOM dump + 3 screenshots | **89.5%** | `>= 35%` | **PASS** |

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
│   ├── emitter-web.mjs        # Semantic HTML5 + @layer CSS + 1.8 KB signal/probe runtime
│   ├── oracle.mjs             # Zero-dep Chromium CDP oracle + font-metric calibrator
│   └── cli.mjs                # `htma` CLI + stdio JSON-RPC 2.0 MCP server
├── bin/                       # Launchers (`htma.cmd` for Windows, `htma` for POSIX)
├── docs/agent-cheatsheet.md   # Compact prompt reference for AI agents authoring .htma
├── fixtures/                  # Golden & 8-page benchmark .htma corpus
├── benchmarks/                # Real Chromium + mutation benchmark harness & report.md/json
├── tests/                     # Zero-dep `node:test` suite (10 tests)
├── plan/                      # Architecture specs, worked example, and 5 Draft 2020-12 JSON Schemas
├── .htma.fontmetrics.json     # Chromium-calibrated glyph width table (auto-loaded by CLI)
└── htma.config.json           # Default viewport tier & severity configuration
```

## Notes on Native Binary Compilation

On this Windows host, OS Application Control blocks execution of freshly compiled unsigned `.exe` binaries (`cargo` and `go build` executables), so HTMA runs cleanly via zero-dependency standalone `.mjs` modules through the signed `node` runtime (`bin/htma.cmd` / `bin/htma`) with **zero `npm`, zero `node_modules`, and zero build step**. On hosts without unsigned-binary restrictions, the self-contained modules can also be compiled into a single native binary or ported straight to Go/Rust following [plan/06-compiler-ir-and-targets.md](plan/06-compiler-ir-and-targets.md).

## Specification Docs

Start at [plan/00-master-roadmap.md](plan/00-master-roadmap.md) and [docs/agent-cheatsheet.md](docs/agent-cheatsheet.md). Full specs live in [plan/](plan/):
- [01-problem-analysis.md](plan/01-problem-analysis.md) · [02-language-spec.md](plan/02-language-spec.md) · [03-fit-scale-and-layout-model.md](plan/03-fit-scale-and-layout-model.md) · [04-responsive-viewports-and-contracts.md](plan/04-responsive-viewports-and-contracts.md) · [05-agent-intercommunication-protocol.md](plan/05-agent-intercommunication-protocol.md) · [06-compiler-ir-and-targets.md](plan/06-compiler-ir-and-targets.md) · [07-diagnostics-and-static-checks.md](plan/07-diagnostics-and-static-checks.md) · [08-testing-benchmarks-and-validation.md](plan/08-testing-benchmarks-and-validation.md) · [09-implementation-plan.md](plan/09-implementation-plan.md)
