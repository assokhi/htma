# 02 — HTMA Language Specification (`v0.1.0-draft`)

> **Document:** `plan/02-language-spec.md` · **Extension:** `.htma` · **Companion AST:** `.htma.ast.json`

## 1. Syntax Design Decision

Before defining the grammar, four surface syntaxes were evaluated for AI-agent authoring, diff clarity, error recovery, and token efficiency:

| Criterion | XML / HTML | Pure JSON | YAML | Brace-Delimited Typed DSL (**Chosen**) |
| --- | --- | --- | --- | --- |
| Token efficiency | Low (duplicated closing tags) | Low (quotes, commas, key strings) | High | **High** (minimal punctuation, single `}`) |
| LLM edit reliability | Medium (tag mismatch risk) | High (strict structure) | Low (indentation & coercion footguns) | **High** (explicit braces + canonical formatter) |
| Human reviewability | Medium | Low | High | **High** (SwiftUI / CSS / QML familiarity) |
| Tool-call / AST safety | Low | **Highest** | Low | **Highest** via 1:1 `.htma.ast.json` companion |
| Comments & annotations | Verbose `<!-- -->` | None | `#` | Clean `//` and `/* */` |

**Decision:** HTMA ships **two lossless, bijective representations**:
1. **Surface syntax (`.htma`)** — brace-delimited typed DSL for humans and text-generating agents.
2. **Canonical JSON AST (`.htma.ast.json`)** — strict JSON Schema-validated tree for structured tool-calling agents, AST patching (`htma patch`), and compiler interop.

`parse(format(ast)) ≡ ast` is a hard compiler invariant.

## 2. File Structure & Top-Level Declarations

Every `.htma` file is a single module containing zero or more top-level declarations:

```ebnf
File        := ModuleDecl ImportDecl* TopDecl*
ModuleDecl  := "module" Ident ("version" SemVer)?
ImportDecl  := "import" String "as" Ident
TopDecl     := TokensDecl
             | ContractDecl
             | ComponentDecl
             | ScreenDecl
             | UnsafeHostDecl
```

- `module` — namespaces exported contracts, components, and tokens.
- `tokens` — immutable design-system constants (spacing scale, typography ramp, colors, radii, z-layer bands, density multipliers, fluid scales).
- `contract` — interface-only spatial + signal + slot boundary (no visual body); used for multi-agent parallel work and stubbing.
- `component` — reusable UI unit with explicit `expects`, `guarantees`, `props`, `states`, `slots`, `emits`, `listens`, `shares`, `reads`, and `body`.
- `screen` — root mountable UI compiled and statically proved across **all canonical viewport profiles** (`mobile`, `tablet`, `desktop`, orientations, and declared states).
- `unsafe-host` — isolated escape hatch for opaque third-party DOM/Canvas/WebGL widgets, requiring manually declared intrinsic bounds and overflow containment so external code cannot invalidate the static layout solver.

## 3. Units & Type System

### 3.1 Dimension & Spatial Units (Strongly Typed)

| Unit | Meaning | Solver Semantics |
| --- | --- | --- |
| `px` | Logical CSS pixel (`1/96 in` ref) | Exact numeric value in layout math |
| `rem` | Root-font multiple (base `16px` unless overridden in `tokens`) | Resolved to `px` statically per density tier |
| `em` | Element-font multiple | Resolved against the node's own resolved `fontSize` |
| `ch` | Average glyph advance width (`0` glyph from font metrics) | Used for readable line-length bounds (e.g., `max: 65ch`) |
| `%` | Fraction of parent's **inner content box** along the same axis | Forbidden when parent axis is `hug` (prevents cycle: `HTMA-E309`) |
| `fr` | Fractional share of **remaining** main-axis space | Valid only inside `fill(w)` or `grid` track definitions |
| `vw` / `vh` | Fraction of active viewport width / height | Resolved per viewport profile; `dvh` alias maps to dynamic safe viewport height |
| `pt` / `dp` | Platform-normalized aliases (compiled to `px` on web) | Reserved for future native targets |

**Implicit bare numbers for dimensions are illegal** (`pad: 16` → `HTMA-E201: missing spatial unit`). Only unitless ratios (`weight`, `lineHeight`, `aspect`, `opacity`, `columns`) are bare numbers.

### 3.2 Primitive Value Types

- `length`, `percent`, `fraction`, `range(min..max)` (e.g., `320px..640px`)
- `fitExpr` (`hug`, `fill`, `fixed`, `ratio`, `clamp`, `viewport`)
- `scaleExpr` (`lock`, `proportional`, `fluid`, `stepped`, `reflow`, `density`)
- `color` (hex `#RRGGBB[AA]`, `oklch(...)`, or `$token.color.*`) — statically checked for WCAG contrast
- `string`, `int`, `float`, `bool`, `enum(...)`, `list<T>`, `record<{ ... }>`
- `signalRef` (`componentId.metricName`, e.g., `topbar.height`, `nav.width`)
- `safeArea` constants (`safe.top`, `safe.right`, `safe.bottom`, `safe.left`)

### 3.3 Core EBNF Grammar Sketch (Nodes & Directives)

```ebnf
Node        := NodeKind NodeId? InlineArg? "{" NodeMember* "}"
NodeKind    := LayoutKind | SemanticKind | ContentKind | ControlKind | ComponentRef
LayoutKind  := "stack" | "row" | "grid" | "split" | "flow" | "overlay" | "scroll"
SemanticKind:= "header" | "nav" | "main" | "aside" | "footer" | "section" | "dialog" | "drawer"
ContentKind := "text" | "heading" | "icon" | "media" | "surface" | "spacer" | "divider"
ControlKind := "button" | "link" | "input" | "select" | "toggle" | "repeat" | "slot"
NodeId      := "#" Ident ("." Ident)* ("[" Ident "]")?

NodeMember  := Property
             | ViewportBlock
             | ContainerBlock
             | StateOverride
             | ContractBlock
             | Node

Property    := Ident ":" ValueExpr
ViewportBlock  := "@" ViewportSel "{" (Property | StateOverride | Node)* "}"
ViewportSel    := "mobile" | "tablet" | "desktop"
                | "mobile.land" | "tablet.land" | "desktop.sm" | "desktop.wide"
                | "compact-height" | "coarse" | "fine" | "portrait" | "landscape"
ContainerBlock := "@parent" CmpOp Length "{" (Property | Node)* "}"
StateOverride  := "@state" Ident "{" (Property | Node)* "}"
```

> **Design rule — No arbitrary order-dependent overrides:** Inside a node, properties resolve by a strict lattice (Section 6 of [03-fit-scale-and-layout-model.md](03-fit-scale-and-layout-model.md)), never by "last CSS line wins." Two conflicting rules at the same specificity emit `HTMA-E306`.

## 4. Primitive Vocabulary (Orthogonal & Minimal)

| Category | Primitive | Semantic Default Role | Key Required / Distinct Properties |
| --- | --- | --- | --- |
| **Layout** | `stack` | `none` | `gap`, `pad`, `align`, `distribute` — vertical single-axis flow |
| | `row` | `none` | `gap`, `pad`, `align`, `distribute`, `wrap?` — horizontal single-axis flow |
| | `grid` | `none` | `cols` (`int \| auto-fit(min..max) \| tracks`), `rows?`, `gap` — 2D explicit matrix |
| | `split` | `none` | `axis`, `primary`, `secondary`, `divider?`, `collapseBelow?` — deterministic 2-pane shell |
| | `flow` | `none` | `gap`, `align` — wrapping chip/tag/pill run |
| | `overlay` | `none` | Explicit `layer` bands for children; forbids accidental overlap (`HTMA-E308`) |
| | `scroll` | `region` | `axis: x \| y \| both`, `snap?`, `scrollbar: auto \| visible \| hidden`; requires bounded size on scroll axis! |
| **Semantic** | `header`, `nav`, `main`, `aside`, `footer`, `section` | Matching HTML5 landmark | Compile to exact landmark tags; duplicate `main` per screen fails (`HTMA-E210`) |
| | `dialog`, `drawer` | `dialog` | Occupies `layer: modal \| drawer`, requires `label`, `dismissible`, focus-trap contract |
| **Content** | `text`, `heading` | `p`, `h1`–`h6` | `value` (or `bind`), `sample`, `maxChars`, `style`, `overflow`, `level` (for `heading`) |
| | `icon` | `img` / `presentation` | `name`, `size`, `label?` (required if interactive without text) |
| | `media` | `img` / `video` | `src`, **`ratio` required**, `objectFit: cover \| contain`, `alt` required |
| | `surface` | `img` / `region` | Opaque canvas/chart/SVG/map island; requires `min`, `ratio` or explicit `fit` |
| | `spacer` | `presentation` | `fit: fill \| fixed(len)` — explicit empty space distributor |
| **Control** | `button`, `link` | `button`, `a` | `label` or child, `onPress`/`href`, touch-target statically checked per pointer tier |
| | `input`, `select`, `toggle` | Matching control | `bind`, `label` (a11y required), `error?`, `minHeight` touch check |
| | `repeat` | `list` | `each`, `as`, **`sampleCount`**, **`maxCount?`**, `emptyState` — solver tests min/sample/max counts! |
| | `slot` | Pass-through | Typed insertion hole (`accepts`, `fit`, `maxChildren`) |

## 5. First-Class Metadata for Worst-Case Static Analysis

Because agents frequently test only short placeholder strings (`"Home"`, `"$9"`), HTMA adds lightweight analysis hints directly to dynamic bindings:

```htma
text #kpi_value bind(props.formattedTotal) {
  sample: "$1,284,920.00"
  maxChars: 18
  style: $type.kpi
  fit: fill, hug
  overflow: truncate(1), error
}
```

- `sample`: Typical/realistic string measured by the solver during baseline checks.
- `maxChars`: Upper bound used by the **stress pass** (with conservative wide-glyph metrics) so localized or extreme strings never silently break buttons or cards!
- `sampleCount` / `range` on `repeat`: e.g., `count: 0..24 (sample: 6)` — solver checks `0` (empty), `sample`, and `max` items across all viewports.

## 6. Tokens, Themes, and Density

```htma
tokens design {
  baseFont: 16px
  space: { xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 32px }
  radius: { sm: 6px, md: 12px, full: 9999px }
  color: {
    bg: #0F172A
    surface: #1E293B
    text: #F8FAFC
    muted: #94A3B8
    accent: #38BDF8
    danger: #F87171
  }
  type: {
    h1: { size: fluid(24px..36px @ 390px..1440px), weight: 700, line: 1.15, font: "Inter" }
    body: { size: 15px, weight: 400, line: 1.5, font: "Inter" }
    kpi: { size: fluid(20px..28px @ 390px..1440px), weight: 600, line: 1.2, font: "Inter", numeric: tabular }
  }
  layers: [base, sticky, header, drawer, modal, popover, toast]
  density: { compact: 0.85, cozy: 1.0, spacious: 1.15 }
}
```

- `layers` is an ordered list instead of arbitrary integers (`z-index: 9999` is impossible!). The compiler assigns deterministic CSS `z-index` bands and flags overlaps within the same band.
- `type.*.numeric: tabular` tells the solver digits have uniform width—eliminating jitter and widening prediction precision.
- Color tokens enable automatic compile-time **WCAG contrast ratio checking** (`HTMA-W403` / `HTMA-E312`) whenever `fg` and `bg` are statically known.

## 7. Components, Props, States, and Signals

Every reusable `component` acts like a strongly typed UI circuit:

- `props { ... }` — typed data inputs (`required` or default values).
- `expects { ... }` — parent-provided spatial constraints required to render safely (e.g., `width: 220px..100%`).
- `guarantees { ... }` — promises made to callers (e.g., `overflow: contained`, `height: 56px..96px`).
- `state <name> = <default> | <variant>...` — finite state machine driving geometry, visibility, and styling.
- `shares { ... }` — live layout or mode metrics exported to ancestors/siblings in a strict DAG.
- `reads { ... }` — explicitly declared incoming layout/mode signals.
- `emits { ... }` / `listens { ... }` — typed interaction event channels.
- `slots { ... }` — typed child holes with spatial budgets.

See [plan/examples/dashboard-shell.htma](examples/dashboard-shell.htma) for a complete, realistic multi-viewport example tying every feature together.

## 8. Intentional Exclusions in `v0.1`

To preserve deterministic static solving and low token complexity, `v0.1` excludes:
- Arbitrary CSS selector combinators (`.foo > div:nth-child(2n+1) ~ span`)
- Negative margins (`gap` and explicit `overlay` offsets replace them)
- Float layouts and legacy HTML table-layout algorithms (data tables will be a dedicated typed `data-table` stdlib primitive in `v0.2` with explicit horizontal scroll/card-reflow policies)
- Unbounded `position: absolute` coordinates outside `overlay`
- Inline imperative JS statements inside layout properties (expressions are pure, terminating arithmetic/conditional functions over tokens, props, state, and viewport/container metrics)
- Implicit margin collapsing, `box-sizing` switches, and `z-index` integers
