# 03 — Fit, Scale, and Deterministic Layout Model

> **Document:** `plan/03-fit-scale-and-layout-model.md` · **Version:** `v0.1.0-draft`

This document defines the mathematical heart of HTMA: **exactly how every piece of UI fits, scales, wraps, overflows, stacks, and resolves** so that AI agents never have to guess.

## 1. Zero-Magic Box Axioms

Every HTMA node obeys 7 invariant axioms across every viewport and target:

1. **Single Box Model:** Every node's outer box `{ x, y, w, h }` **includes** `pad` and `border`. Inner content box is always:
   $$w_{\text{in}} = w - p_L - p_R - b_L - b_R, \qquad h_{\text{in}} = h - p_T - p_B - b_T - b_B$$
2. **Zero Margin Collapse:** There is no `margin` property at all. Spacing between siblings is owned **exclusively** by the parent container's `gap` (plus explicit `spacer` nodes). Spacing inside a node is owned by `pad`.
3. **Explicit Axis Ownership:** A node's size on axis $a \in \{x, y\}$ is computed solely from its `fit[a]`, its `min/max` bounds, its parent's available space on axis $a$, and its intrinsic content size (when `hug` or `auto`).
4. **No Implicit Minimum-Size Blowout:** Unlike CSS Flexbox (`min-width: auto`), HTMA defaults a `fill` child's minimum to `0px` *only if* its `overflow` policy explicitly permits `wrap`, `truncate`, or `scroll`. If `overflow: error` (default), the minimum equals its intrinsic `minContent`—so overflow is caught loudly at compile time instead of silently blowing out the parent!
5. **Acyclic Resolution:** Sizing and `shares` layout-signal dependencies must form a strict **Directed Acyclic Graph (DAG)**. Any cycle (`parent = hug` containing `child = fill`, or `A` reads `B.h` while `B` reads `A.h`) fails statically with `HTMA-E309`.
6. **Layer Isolation:** Overlap is legal **only** inside `overlay` containers or declared `drawer`/`dialog`/`popover`/`toast` primitives, each mapped to a named `layer` band. Sibling overlap inside `stack`, `row`, `grid`, `split`, or `flow` is impossible by construction.
7. **Deterministic Tie-Breaking:** Fractional pixel rounding uses **largest-remainder distribution** so sibling widths always sum to the exact parent integer/subpixel inner width without 1px wrap bugs.

## 2. The Fit Algebra (`fit: <x>, <y>`)

Every node declares a `fit` mode independently for `x` (inline/width) and `y` (block/height):

| Fit Mode | Signature | Mathematical Definition | Legal Contexts |
| --- | --- | --- | --- |
| **`fixed`** | `fixed(L)` | $s = L$ (always exact length `px`/`rem`/`em`/`ch`) | Anywhere (flags overflow if $s > s_{\text{avail}}$) |
| **`hug`** | `hug` or `hug(min..max)` | $s = \text{clamp}(s_{\text{content}}, s_{\min}, s_{\max})$ | Anywhere except unbounded loop |
| **`fill`** | `fill` or `fill(w)` or `fill(w, min..max)` | Receives $\frac{w}{\sum w_i} \cdot s_{\text{rem}}$ (remaining free space after `fixed`/`hug`/`gap`), clamped to `[min, max]` with iterative redistribution when a sibling hits a clamp! | Parent axis must be **definite** (`fixed`, bounded `fill`, `viewport`, or clamped `max`) — else `HTMA-E304` |
| **`percent`** | `pct(p)` (sugar: `50%`) | $s = p \cdot s_{\text{parent,in}}$ | Parent axis must be definite (`HTMA-E309` otherwise) |
| **`ratio`** | `ratio(a:b)` | Dependent axis equals $s_{\text{other}} \cdot \frac{b}{a}$ (or inverse) | Only one axis may be `ratio` at a time (`HTMA-E302`) |
| **`clamp`** | `clamp(min, pref, max)` | $s = \max(\min, \min(\text{pref}, \max))$ | Anywhere `pref` resolves definitely |
| **`viewport`** | `vp(p)` (sugar: `100vh`) | $s = p \cdot V_a$ (minus `safeArea` if `safe: true`) | Root screens, overlays, sheets, modals |

### Shorthand Defaults (Explicit, Never Ambiguous)

To avoid boilerplate while keeping zero hidden behavior, each primitive has **one documented, non-contextual default**:
- `stack`, `header`, `main`, `footer`, `section`: `fit: fill, hug` (width fills parent, height hugs children)
- `row`, `nav`, `flow`: `fit: fill, hug`
- `grid`, `split`: `fit: fill, hug`
- `scroll`: requires explicit size on its scroll axis (no implicit default on that axis—forces agent clarity!)
- `text`, `heading`: `fit: fill, hug`, `overflow: wrap, error`
- `button`, `link`, `icon`: `fit: hug, hug` (with minimum touch-target check enforced by solver!)
- `media`, `surface`: `fit: fill, ratio(declared)` (`ratio` is mandatory!)

Every compiler output (`Spatial Tree Digest` and `layout-manifest.json`) expands defaults explicitly so agents always see the full resolved contract.

## 3. Overflow Policies (`overflow: <x>, <y>`)

Overflow defines **both** compile-time validation and runtime CSS behavior:

| Policy | Compile-Time Rule | Runtime Emitted Behavior |
| --- | --- | --- |
| **`error`** *(default for structural containers)* | Fails build (`HTMA-E301`) if `contentSize > innerAvailable` at **any** canonical viewport, sweep checkpoint, orientation, or state (`maxChars`/`maxCount` included) | `overflow: visible` in debug builds with red outline; blocked from prod build |
| **`wrap`** | Legal on text/flow/row-wrap; computes wrapped line count & resulting height expansion, then checks parent `y` fit! | Normal wrap (`flex-wrap: wrap` / `overflow-wrap: anywhere` only if declared) |
| **`truncate(n)`** | Legal on `text`/`heading` (requires `tooltip` or `accessibleFullText: true` warning check if critical label); solver clamps line height to `n * lineHeight` and reports `truncatedAt: [viewports]` + `lostChars`! | `-webkit-line-clamp: n; overflow: hidden; text-overflow: ellipsis` |
| **`scroll`** | Requires definite (bounded) container size on the scrolling axis; solver records `scrollExtentPx` and `viewportRatio` (so agents know a mobile table scrolls `2.4×`!) | `overflow-x/y: auto; overscroll-behavior: contain` |
| **`clip`** | Explicitly opts into visual clipping (e.g., background decoration, rounded card image); emits info/warning if interactive or text child would be clipped (`HTMA-W404`) | `overflow: clip` |
| **`reflow`** | Requires an explicit sibling/viewport rule (`@mobile`, `@parent < ...`) transforming layout shape (e.g., `row` → `stack`, `grid(4)` → `grid(2)` → `grid(1)`); compiler verifies the target reflow eliminates overflow! | Compiled `@media` / `@container` structural rule |

> **Why this matters:** In HTML, `overflow: hidden` silently swallows clipped buttons. In HTMA, `overflow` is a **typed contract**—the solver literally reports `truncatedAt`, `lostChars`, `scrollRatio`, or fails compilation!

## 4. The Scale Algebra (`scale: ...`)

Fit answers *"how big am I right now?"* **Scale** answers *"how do I change smoothly or discretely as the viewport or parent changes?"*

| Scale Mode | Syntax | Behavior | Static Verification |
| --- | --- | --- | --- |
| **`lock`** | `scale: lock` | Dimensions stay constant across all viewports (e.g., `icon`, `avatar`, `touchTarget`) | Checks it still fits at `320px` minimum! |
| **`proportional`** | `scale: proportional` | Scales linearly with parent/viewport preserving `ratio` (e.g., hero media, charts) | Checks `min..max` legibility & distortion `=== 0` |
| **`fluid`** | `scale: fluid(a..b @ vp1..vp2)` | Linear clamp interpolation: $v(W) = \text{clamp}(a,\; a + (b-a)\frac{W - vp_1}{vp_2 - vp_1},\; b)$ | Verifies monotonicity (`a ≤ b`), zero slope inversion, valid bounds at `320px` & `1920px`! |
| **`stepped`** | `scale: stepped` | Changes strictly at `@mobile` / `@tablet` / `@desktop` boundaries | Checks delta jump ratio (`HTMA-W405` warns if single-step jump > 2.0× unexpectedly) |
| **`reflow`** | `scale: reflow(strategy)` | Structural transformation across space thresholds (`stack`, `grid(n)`, `drawer`, `tabs`, `collapse`) | Verifies continuity & no orphan controls hidden without alternate entry point |
| **`density`** | `scale: density(compact \| cozy \| spacious)` | Multiplies token spacing/padding/control heights via `tokens.density` | Re-checks touch-target minimums after compact scaling (`HTMA-E303`)! |

**Bonus — Continuous Scale Proof:** For `fluid(...)` expressions, HTMA doesn't just check 3 points (`390, 768, 1440`). It verifies the **piecewise-linear function analytically** over `[320, 1920]` to guarantee there is no hidden crossover or overflow between breakpoints (e.g., at `639px` right before the `tablet` breakpoint kicks in!).

## 5. Container Layout Algorithms (Exact Resolution Rules)

Every container runs a **two-phase deterministic pass** (Measure Intrinsic Upward → Allocate Final Downward):

1. **`stack` (Vertical Flow):**
   - Cross-axis (`x`): `stretch` (fills `w_in`) unless child overrides `alignSelf` or non-fill `fit.x`.
   - Main-axis (`y`): sums `fixed`, `hug` children + `(n-1) * gap.y`, then distributes remaining `h_in - used` to `fill(weight)` children via **water-filling clamp redistribution** (if a `fill` child hits its `min` or `max`, lock it at that bound and redistribute the residual among unlocked `fill` siblings!).
   - Remainder placement (`distribute: start | center | end | between | around | evenly`) runs only when no unlocked `fill` child exists.
2. **`row` (Horizontal Flow):**
   - Exact transpose of `stack` along `x`.
   - If `wrap: true`, greedy line-packing runs using each child's `preferred` / `minContent` width + `gap.x`; each formed line gets its own cross-axis height = $\max(\text{line children heights})$, total height = $\sum h_{\text{line}} + (L-1)\cdot \text{gap.y}$. Solver reports `lineCount` and `wrappedItems` per viewport!
3. **`grid` (2D Explicit Matrix):**
   - Supports explicit track lists (`[240px, 1fr, 1fr]`), fixed column counts (`cols: 3`), or bounded responsive auto-fit (`cols: auto-fit(min: 260px, max: 1fr)`).
   - **Auto-fit exact formula:** $k = \max\left(1, \left\lfloor \frac{w_{\text{in}} + \text{gap.x}}{w_{\min} + \text{gap.x}} \right\rfloor\right)$ — so the solver always reports exact resolved `columns` and `cardWidth` at every viewport (e.g., `desktop: 4 cols @ 268px`, `tablet: 2 cols @ 352px`, `mobile: 1 col @ 358px`).
   - Children in the same row equalize height only if `align: stretch` (explicit); otherwise hug individually.
4. **`split` (Two-Pane Shell):**
   - Explicitly separates `primary` (e.g., sidebar/inspector) and `secondary` (main workspace) with optional `collapseBelow: tablet | desktop | <length>`.
   - Above threshold: exact track allocation (plus optional `resizable: min..max` range — solver checks **both** extreme drag positions!).
   - Below threshold: deterministic transform (`drawer`, `stack`, `tabs`, or `hidden-with-trigger`), automatically publishing `mode` & `primary.width` signals!
5. **`flow` (Inline Wrapping Run):**
   - Strictly wrapping collection of tags/chips/breadcrumbs/actions. Reports `lineCount`, `orphanLastRow` warning (`HTMA-W406`), and optional `maxLines` overflow rule.
6. **`overlay` (Layered Stack):**
   - Children occupy named `layer` bands from `tokens.layers`. Anchoring uses explicit 9-point anchors (`top-start`, `center`, `bottom-end`, etc.) + `offset` + `safeArea`.
   - Solver computes pairwise intersection rects for all **interactive** nodes across layers to catch accidental occlusion (`HTMA-E308`).
7. **`scroll` (Bounded Scroll Region):**
   - Requires definite size on scroll axis; child inner measure runs unconstrained along scroll axis, returning `scrollSize`, `visibleSize`, and `scrollRatio = scrollSize / visibleSize`.

## 6. Property Override Precedence Lattice (No Cascade Wars!)

Within a single node, conflicting property definitions resolve strictly from lowest to highest specificity:

```text
1. Primitive explicit default
2. Token style preset (style: $type.body)
3. Base node property
4. Capability modifier (@coarse, @fine, @portrait, @landscape, @compact-height)
5. Viewport tier (@mobile, @tablet, @desktop, @desktop.wide)
6. Orientation-qualified tier (@mobile.land, @tablet.land, @desktop.sm)
7. Container trigger (@parent < L, sorted tightest-match wins)
8. Finite state override (@state loading | expanded | ...)
```

- Same tier + same property defined twice → **`HTMA-E306`** compile error.
- Two `@parent < L` rules overlapping without strict nesting → deterministic tightest-threshold wins, or warning if contradictory.

## 7. Intrinsic Text Measurement Strategy

Accurate static layout solving depends heavily on text width/height estimation:

1. **Tier 1 (Zero-browser, bundled):** Compact glyph advance-width tables (ASCII + Latin-1 + common punctuation/digits + CJK/wide-script fallback factor) extracted for standard UI fonts (`Inter`, `system-ui`, `Roboto`, `SF Pro`-approx, monospace `JetBrains Mono` / `ui-monospace`).
2. **Tier 2 (Safety margin mode — `--conservative`):** Applies configurable width inflation (`+6%` default for uncalibrated fonts, `+25%` optional `--i18n-expand` pseudo-localization stress check!) to catch brittle tight fits before deployment.
3. **Tier 3 (Calibrated metrics — Phase 3 Oracle):** Playwright/Chromium measures actual loaded webfonts once, saves `.htma.fontmetrics.json` (glyph advances, ascent/descent, line-gap, kerning averages), and feeds them back into the static solver — driving median width/height error down to `≤ 2 px`!

## 8. Worked Intuition: What a Single Node Solver Trace Looks Like

For `grid #kpi_grid { cols: auto-fit(min: 220px, max: 1fr), gap: 16px }` inside a `main` pane whose available width is `1148px` (desktop), `720px` (tablet), and `358px` (mobile):

- `mobile (390px)`: `parent.in = 358px` → `k = floor((358 + 16) / (220 + 16)) = 1` → `1 col × 358px`, `slack = 0px`, `4 rows`.
- `tablet (768px)`: `parent.in = 720px` → `k = floor((720 + 16) / (220 + 16)) = 3` → `3 cols × 229.3px` (distributed `230, 229, 229px`), `2 rows` (4 items → **flags orphan/imbalanced row** `HTMA-W406` if 4 items in 3 cols!).
- `desktop (1440px)`: `parent.in = 1148px` → `k = floor((1148 + 16) / (220 + 16)) = 4` → `4 cols × 275px`, `1 row`, `slack = 0px`.

Notice how immediately valuable that single insight is: an agent writing CSS `repeat(auto-fit, minmax(220px, 1fr))` would **never** notice that 4 KPI cards turn into an awkward 3+1 orphan row on a `768px` tablet—whereas HTMA spots it in 2 milliseconds and suggests `min: 260px` (giving crisp `2×2` on tablet and `4×1` on desktop)!
