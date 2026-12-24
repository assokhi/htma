# 08 — Testing, Browser-Parity Oracle, and AI-Agent Benchmarks

> **Document:** `plan/08-testing-benchmarks-and-validation.md` · **Version:** `v0.1.0-draft`

A new language claiming to make AI agents *more accurate and efficient* must **prove it quantitatively** against HTML/CSS baselines—not just assume it.

## 1. Test Pyramid

| Layer | Scope | Tooling | Target SLA |
| --- | --- | --- | --- |
| **1. Unit Tests** | Lexer, parser, formatter idempotency, unit/token resolver, water-filling allocator, fluid slope math, DAG cycle detector | Vitest | `< 5 s` |
| **2. Golden Round-Trip Tests** | `.htma` → `.htma.ast.json` → `format()` → `.htma` byte-identity; normalized IR snapshots | Vitest snapshots | `< 5 s` |
| **3. Solver Conformance Suite** | 50+ hand-verified layout fixtures covering `stack`, `row`, `grid`, `split`, `flow`, `overlay`, `scroll`, `wrap`, `truncate`, `safeArea`, `compact-height`, `tablet.land`, `shares` propagation, and every `E3xx`/`W4xx` diagnostic | Golden JSON manifests | `< 10 s` |
| **4. Property / Fuzz Tests** | Random valid layout trees across random viewport widths `320..1920px` verifying box axioms (no negative sizes, sum of widths = parent inner width, DAG termination, zero crash) | `fast-check` | `< 20 s` |
| **5. Real-Browser Parity Oracle** | Compile all 50+ conformance fixtures + 15 real-world screens → render in Playwright Chromium (plus WebKit spot-check) across all 11 profiles → assert `HTMA-D5xx` tolerance | Playwright | `< 90 s` (CI) |
| **6. Multi-Agent Workflow Tests** | Simulated parallel Architect + 2 Builder agents using `contract`, `htma patch`, and `agent-envelope` JSON schemas (including deliberate conflict `E108` and budget negotiation `negotiate.budget`) | Automated harness | `< 30 s` |
| **7. Quantitative AI-Agent Benchmark** | Head-to-head task evaluation: **HTMA vs HTML+Tailwind vs React+CSS** across identical UI specs and LLM models | Benchmark runner | Release gate |

## 2. Browser-Parity Oracle Metrics (Phase 3 Gate)

Evaluated across `11` viewport/orientation profiles × `50+` screens/fixtures (`550+` rendered snapshots):

- **Median box width/height error:** `≤ 2.0 px` (calibrated fonts), `≤ 6.0 px` (uncalibrated fallback)
- **p95 box width/height error:** `≤ 5.0 px` (calibrated fonts)
- **Horizontal overflow recall:** `≥ 95%` (catches nearly every real browser overflow before rendering!)
- **Horizontal overflow false-positive rate:** `≤ 10%` (avoids crying wolf and wasting agent turns)
- **Unexpected wrap-line delta:** `≤ 2%` of text nodes (calibrated fonts)
- **Touch-target / safe-area detection accuracy:** `100%` (pure geometry!)

Every real-browser `D503`/`D504` mismatch automatically becomes a minimized regression fixture in Layer 3.

## 3. Quantitative AI-Agent Benchmark Design (Phase 5 Proof)

To test the core thesis honestly (including factoring in LLM *unfamiliarity* with a brand-new syntax!), give identical LLM agents a compact HTMA cheat sheet (~2k tokens) vs standard HTML+Tailwind knowledge across **12 realistic UI tasks**:

1. Analytics dashboard shell (collapsible sidebar, sticky header, KPI grid, chart surface, activity feed)
2. Responsive pricing table (3 tiers, feature list, mobile card/scroll strategy, highlighted badge)
3. Auth & onboarding flow (form validation states, long error labels, `mobile.land` keyboard-tight height)
4. E-commerce product detail page (media ratio gallery, sticky CTA bar with `safeArea`, variant chips)
5. Settings console (nested tabs, wide readable text prose `65ch`, toggle rows, destructive dialog)
6. Data inbox / master-detail split (`desktop` 2-pane, `tablet` stacked/drawer, `mobile` route switch)
7. Navigation bar with search & overflow menu (action parity at `390px`, `touchTarget ≥ 44px`)
8. Modal wizard with multi-line localization stress (`+25%` pseudo-i18n expansion)
9. Multi-agent task: Header agent + Sidebar agent + Main Grid agent collaborating under shared contracts
10. Bug-fix task: Given broken responsive layout, identify and repair all 3 viewport issues
11. Refactor task: Add a banner/announcement bar without breaking fixed header/sidebar coupling
12. Card-grid library component tested at arbitrary `@parent` widths (`200px`, `340px`, `520px`, `900px`)

### Measured Metrics per Task (HTMA vs HTML+Tailwind Baseline)

| Metric | How It Is Measured | Target vs Baseline |
| --- | --- | --- |
| **Total tokens (input + output + verify)** | Prompt + generated code + verification feedback (Spatial Digest vs DOM dump/screenshots) | **≥ 35% reduction** |
| **Defect-free rate across `mobile`, `tablet`, `desktop`** | Audited objectively by Playwright after final turn (overflow, overlap, touch targets, safe-area, clipping, parity) | **≥ 90% pass** (higher than baseline) |
| **Iterations / tool turns to green** | Number of generate-check-repair rounds until clean across all 3 sizes | **≤ 1.5 turns** (≥ 30% fewer than baseline) |
| **Wall-clock time to verified UI** | End-to-end compile/verify latency | **≥ 2× faster** |
| **Edit precision (blast-radius safety)** | Unintended regressions introduced during tasks 10–11 | **< 2% regression rate** |

> **Honesty clause:** If early Phase 5 runs show LLMs stumble on specific HTMA syntax constructs, revise the grammar/cheat sheet or switch default authoring to structured JSON AST tool-calls—let empirical benchmark data drive syntax refinements rather than aesthetics!

## 4. Visual Accessibility & Ergonomics Audit Checks

In addition to geometry, CI validates:
- Computed HTML5 landmark outline (`header`, `nav`, `main`, `footer`)
- WCAG 2.2 AA contrast ratio & target size (`24×24` fine, `44×44` coarse)
- Zero broken `alt` / missing control labels
- Tab/focus order matches logical layout tree order (`HTMA-E` check if `overlay` reverses DOM vs visual order)
- Dynamic pseudo-localization (`--i18n-expand` `+30%` text inflation pass) across all 3 canonical viewports
