# 06 — Compiler Architecture, Canonical IR, and Targets

> **Document:** `plan/06-compiler-ir-and-targets.md` · **Version:** `v0.1.0-draft`

## 1. End-to-End Compiler Pipeline

```text
  .htma source ──► Lexer & Recursive-Descent Parser ──┐
                                                      ├──► Lossless AST (.htma.ast.json)
  .htma.ast.json ──► Schema Validator ────────────────┘         │
                                                                ▼
                                                   1. Module & Import Resolver
                                                   2. Token, Unit & Type Checker
                                                   3. Normalizer & Default Expander
                                                                │
                                                                ▼
                                                  Canonical Normalized IR (DAG)
                                                   • Explicit fit/overflow/scale on every node
                                                   • Flattened viewport & @parent rule table
                                                   • Signal dependency graph (cycle-checked)
                                                                │
                                                                ▼
                                            Multi-Viewport Deterministic Layout Solver
                                            • Profiles: mobile, tablet, desktop, orientations
                                            • Sweep points + injected rule boundaries
                                            • States × (sample | maxChars / maxCount)
                                                                │
                       ┌────────────────────────────────────────┼────────────────────────────────────┐
                       ▼                                        ▼                                    ▼
           Layout Manifest & Digest                 Diagnostics & Patch Engine              Target Code Emitters
      (.htma.layout.json + compact text)            (HTMA-E/W + repair patch ops)      • Web: HTML5 + CSS + TS runtime
                                                                                       • Future: React, Flutter, SwiftUI
                                                                                                     │
                                                                                                     ▼ (Phase 3 Oracle)
                                                                                       Playwright Measurement Probe
                                                                                       → HTMA-D5xx Drift + Font Metrics
```

## 2. Why a Clean Normalized IR Matters

The **Normalized IR** strips away syntactic sugar (`header` → `stack { role: banner }`, `50%` → `pct(0.5)`, omitted `fit` → primitive explicit default) and guarantees:
- **Every node** has a globally unique `nodeId` and `sourceSpan` (for exact diagnostics and patches).
- **Every rule** is tagged with its exact precedence level (0–8 from [03-fit-scale-and-layout-model.md](03-fit-scale-and-layout-model.md#6-property-override-precedence-lattice-no-cascade-wars)) and trigger predicate (`tier`, `orientation`, `pointer`, `parentWidth`, `state`).
- **Two graphs** are materialized explicitly:
  - **Containment Tree** (parent → children for layout allocation)
  - **Signal & Event DAG** (`shares` → `reads` and `emits` → `listens`) — topologically sorted; cycles rejected before solving!
- **Target independence:** None of the IR types mention CSS properties (`flex-basis`, `display: grid`, `media`) — keeping future native targets clean.

## 3. Primary Compilation Target: Standards Web Output (`--target web`)

Every HTMA construct maps deterministically to modern, clean, dependency-free web standards:

| HTMA Construct | Emitted HTML5 / CSS / TS | Notes |
| --- | --- | --- |
| `stack` / `row` | `<div data-htma-id="...">` + `display: flex; flex-direction: column/row; gap: ...; padding: ...; box-sizing: border-box` | Zero margins ever emitted! |
| `grid` | `display: grid; grid-template-columns: ...; gap: ...` | Exact `repeat(auto-fit, minmax(min, max))` matching solver math |
| `split` | Grid or flex shell with `@media` / `@container` drawer/rail collapse rules | Controlled by reactive `data-mode` attribute |
| `flow` | `display: flex; flex-wrap: wrap; gap: ...` | Deterministic wrap lines |
| `overlay` | `position: relative` wrapper + anchored children with `position: absolute` & token `z-index` band | Band integers spaced by 100 (`base: 0, sticky: 100, header: 200, drawer: 300, modal: 400, popover: 500, toast: 600`) |
| `scroll` | `overflow-x/y: auto; overscroll-behavior: contain` | Guaranteed bounded size on scroll axis |
| `header`/`nav`/`main`/`aside`/`footer`/`section` | Exact matching HTML5 semantic landmark elements | Built-in a11y compliance |
| `fit: fill` with `overflow: error` | `flex: w 1 0%; min-width: <minContent>` | Wait: compiler verifies no overflow statically so `min-width: 0` is safe when `wrap/truncate/scroll`! |
| `scale: fluid(a..b @ vp1..vp2)` | Exact CSS `clamp(a, calc(...), b)` | Linear slope computed directly by compiler |
| `@mobile` / `@tablet` / `@desktop` | Scoped `@media (max-width: 639px)`, `(min-width: 640px) and (max-width: 1023px)`, `(min-width: 1024px)` | Strictly non-overlapping queries! |
| `@mobile.land` / `@tablet.land` / `@coarse` | `@media (max-height: 500px) and (pointer: coarse)`, `(min-width: 1024px) and (pointer: coarse)`, `(pointer: coarse)` | Orthogonal capability matching |
| `@parent < L` | `container-type: inline-size` on parent + `@container (max-width: L-1px)` | Pure standard CSS Container Queries! |
| `safeArea: pad` | `padding-top: max(base, env(safe-area-inset-top))` | Works natively on notched phones/tablets |
| `shares` / `reads` | `--htma-sig-<id>-<metric>` CSS custom properties + batched `ResizeObserver` updater in runtime | Updates instantaneously on dynamic text/resize |
| `emits` / `listens` / `state` | Typed ES module (`*.htma.ts`) with strict interfaces, `data-state="..."` attributes, and zero-dependency event hub | Easy integration with vanilla TS, React, Vue, Svelte |
| `tokens` | Scoped `:where([data-htma-root]) { --htma-tok-... }` variables | Zero global CSS pollution! |

### Optional Tiny Runtime Bridge (`@htma/runtime`, target `< 5 KB` gzip)

Contains only three focused modules:
1. **Signal Bus:** Connects `emits` / `listens` and state transitions cleanly.
2. **Layout Metric Sync:** Batched `ResizeObserver` writing `shares` values (`height`, `width`, `mode`) to CSS custom properties.
3. **Dev/CI Telemetry Probe (tree-shaken in prod!):** Exposes `window.__HTMA_PROBE__()` returning real `getBoundingClientRect()`, `scrollWidth/Height`, wrapped line count (`Range.getClientRects()`), and computed `z-index`/font size for the Playwright oracle.

### CSS Specificity Guarantee

All emitted rules use single-attribute selectors (`[data-htma-id="..."]`) inside `@layer htma.base, htma.cap, htma.vp, htma.container, htma.state;` — mirroring the **exact precedence lattice** from [03-fit-scale-and-layout-model.md](03-fit-scale-and-layout-model.md#6-property-override-precedence-lattice-no-cascade-wars). That means compiled CSS can **never** suffer specificity wars!

## 4. Closed-Loop Browser Calibration Oracle (`htma verify-browser`)

Static prediction is only trustworthy if verified against reality:

1. Compiles the target `screen` into an isolated local HTML fixture populated with declared `sample` data (and optionally `maxChars` stress data).
2. Launches headless Chromium (Playwright) across `mobile`, `tablet`, `desktop`, `mobile.land`, `tablet.land`, `desktop.wide` (and optional WebKit/Firefox in CI!).
3. Collects real rendered geometry via `window.__HTMA_PROBE__()`.
4. Compares every node's measured `{ x, y, w, h, scrollW, scrollH, lines, clipped }` against the static `Layout Manifest`.
5. Emits structured **`HTMA-D5xx` drift diagnostics** whenever `|actual - predicted| > tolerance` (default `2px` for box size, `0` unexpected scrollbars, `0` unexpected wrap-line delta).
6. **Calibration mode (`htma calibrate-fonts`):** Measures loaded webfont glyph advances and line metrics directly in Chromium and updates `.htma.fontmetrics.json` so subsequent static solves converge tightly without re-launching a browser on every edit!

## 5. Future Target Roadmap (Post-`v1.0`)

Because the Normalized IR + Layout Manifest are target-agnostic:
- **React / Vue / Svelte thin wrappers (`v1.1`):** Generate typed `.tsx` / `.vue` / `.svelte` host components exposing `props`, `emits`, and `slots` directly, keeping scoped HTMA CSS deterministic.
- **Native Mobile (`v2.x`):** Lower `stack`/`row`/`grid`/`split`/`flow`/`overlay`/`scroll` IR to **Flutter**, **SwiftUI**, or **JetBrains Compose** (mapping `dp`/`pt` and `safeArea` directly!).
- **Design-System Bidirectional Sync:** Optional Figma plugin exporting/importing `tokens` + Auto-Layout subtrees into `.htma`.

## 6. Performance & Incremental Caching Plan

- **Incremental module parsing & AST hashing:** Unchanged component files skip re-parse and re-typecheck.
- **Per-node intrinsic size memoization:** Text measurement results keyed by `(text, font, size, weight, maxW)` — cuts sweep cost dramatically.
- **Budget:** `< 50 ms` for a 200-node screen across 3 canonical viewports + full sweep + 3 states on Node.js 22.
- **Phase 5 Escape Hatch:** Isolate `solver/` and `text-metrics/` behind a pure serializable interface so they can be compiled to Rust/WASM if large enterprise screens (`5,000+` nodes) exceed `250 ms`.
