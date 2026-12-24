# HTMA

**Answer a few questions, choose the designs you like, and get a website you can edit.** No design words needed.

[![HTMA demo: from a one-line idea to a finished bakery website](docs/demo.webp)](docs/demo.mp4)

<p align="center"><a href="docs/demo.mp4">Watch the full-quality video</a>. It shows the real app; waiting is cut out and some parts are sped up.</p>

## Start

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing else to install.

- **Windows:** download this repository and double-click `Start HTMA.cmd`.
- **Mac and Linux:** run `node htma/cli.mjs studio --open` in the project folder.

HTMA opens in your browser and runs on your own computer.

## What You Can Do

1. **Say what you're making.** Describe the idea in your own words and pick who it's for.
2. **Choose what feels right.** You compare eight pairs of real designs. HTMA learns your taste from the choices and suggests three that fit.
3. **Make it yours.** Change every word, add or remove items, and switch layouts, colours and spacing. See desktop, tablet and phone side by side.
4. **Add photos.** Use your own, or search free stock photos. They are saved with your site.
5. **Ask AI, if you like.** Connect Claude Code, an API key, or copy and paste with ChatGPT or Claude to rewrite the words or restyle the page.
6. **Export.** You get plain HTML, CSS and JavaScript that you can put on any web host.

Each site saves itself in its own folder under `my-sites/`, which git ignores.

Photo search uses Openverse (public-domain photos, about 10 new searches a day) until you add a free [Pixabay key](https://pixabay.com/api/docs/) in the Photos panel.

### Not Ready Yet

- **The sign-up box and cart are for show.** They don't send or store anything, so don't rely on them for a real business.
- **Links are placeholders**, and each site is a single page.
- **There is no publish button.** You upload the exported folder to a host yourself.
- **The taste matching has only been tested on simulated people**, not yet with real users.

## Under the Hood

HTMA also contains a small UI language with a layout solver. It predicts how a screen will fit at mobile, tablet and desktop sizes without opening a browser, and reports problems such as overflow and small touch targets. This part is experimental; see the [adoption plan](plan/10-adoption-plan.md) for where it is heading. The original language is kept at the `htma-language-archive` tag.

### Why a Language

HTML + CSS scatter layout, sizing, responsiveness, state, and inter-component coupling across implicit cascade rules. It is hard for an AI agent to tell from HTML alone whether a control overflows at `390px`, shrinks below `44px` on a landscape tablet, wraps unexpectedly under real copy, or collides with a wrapped header.

HTMA makes every node's **fit**, **scale**, **overflow policy**, **viewport matrix** (`mobile` / `tablet` / `desktop` + `orientation`/`pointer`/`safeArea`), **container triggers** (`@parent`), **component contracts**, **shared layout signals** (`shares`/`reads`), and **worst-case content hints** (`sample`/`maxChars`) explicit, so they can be checked before rendering.

### Command Line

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
node --test tests\*.test.mjs taste\taste.test.mjs
node benchmarks\run-benchmarks.mjs
```

### Benchmark Results

Measured on 8 sample pages written for this project, each rendered in headless Chromium at 6 screen sizes (836 elements compared). Full numbers: [benchmarks/report.md](benchmarks/report.md).

| Metric | Result |
| --- | ---: |
| Average solve time per page, including 18 widths | about 11-15 ms |
| Median size error vs Chromium (width / height) | 0 px / 0 px |
| 95th percentile error, with the included font calibration | 3 px / 2 px |
| 95th percentile error, without calibration | 7 px / 2 px |
| Text wrapping matches Chromium | 100% |

The largest errors were 39 px, on a few text and button widths.

### Known Limitations of the Language

- **Only `.htma` files.** The solver cannot check existing HTML, React or Tailwind code.
- **Layout is not checked in the `app` format.** For `app { ... }` files HTMA only calculates text and button contrast. A long brand name can push the cart button off a phone screen without a warning. Check these pages in a browser.
- **Unknown sections are dropped silently** in `app` files.
- **The 15 bug-detection cases are regression tests.** They were written to trigger HTMA's own rules, so they do not show how many real-world bugs it finds.
- **No token savings are claimed.** That would need the same agent building the same pages with and without HTMA.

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
│   ├── studio.mjs             # The studio app: local server and editor
│   ├── v2-compiler.mjs        # Turns a site's `app { ... }` file into HTML, CSS and JS
│   ├── variants.mjs           # Layouts, themes, and safe edits to words and photos
│   ├── media.mjs              # Photo uploads and free stock search
│   ├── templates.mjs          # Starting content for 8 kinds of site
│   └── cli.mjs                # `htma` CLI + stdio JSON-RPC 2.0 MCP server
├── taste/                     # The questions and the taste matching
├── Start HTMA.cmd             # Double-click launcher for Windows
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

## License

[MIT](LICENSE)
