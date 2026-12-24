# 07 — Diagnostics, Static Checks, and Deterministic Repair Hints

> **Document:** `plan/07-diagnostics-and-static-checks.md` · **Version:** `v0.1.0-draft`

In HTML/CSS, layout bugs are silent. In HTMA, **every diagnostic is an actionable teaching message engineered specifically for AI agents**: it includes the exact source span, affected `#nodeId`, failing viewport(s) and state(s), exact arithmetic breakdown (`used 404px > available 358px, delta +46px`), impacted signal consumers, and **1–3 machine-applicable `htma patch` candidates**.

Schema: [plan/schemas/diagnostic.schema.json](schemas/diagnostic.schema.json).

## 1. Error & Warning Code Catalog

### `HTMA-E1xx` — Syntax, Grammar, and Patch Protocol Errors

| Code | Name | Meaning | Default Repair Hint |
| --- | --- | --- | --- |
| `E101` | `SYNTAX_ERROR` | Unexpected token / unclosed `{` | Exact expected token set + recovery span |
| `E102` | `SCHEMA_VALIDATION_ERROR` | Invalid `.htma.ast.json` or envelope payload | JSON Pointer + expected schema type |
| `E103` | `DUPLICATE_NODE_ID` | Two nodes share the same `#id` inside a scope | Suggest disambiguated suffix (`#btn_save_2`) |
| `E104` | `UNKNOWN_PRIMITIVE` | Node kind not in stdlib or imports | Nearest Levenshtein match |
| `E105` | `MISSING_REQUIRED_ATTR` | e.g., `media` missing `ratio`/`alt`, `dialog` missing `label` | Insert required key stub |
| `E108` | `PATCH_CONFLICT` | `htma patch` `baseAstHash` does not match current file | Return current AST hash + changed node IDs |

### `HTMA-E2xx` — Types, Tokens, Units, and Semantic Errors

| Code | Name | Meaning | Default Repair Hint |
| --- | --- | --- | --- |
| `E201` | `MISSING_SPATIAL_UNIT` | Bare number given for dimension (`pad: 16`) | Suggest `16px` or nearest `$space.*` token |
| `E202` | `UNKNOWN_TOKEN` | Reference to missing `$token.*` | Nearest token match |
| `E203` | `TYPE_MISMATCH` | Wrong type for prop, event payload, or signal | Show expected vs actual type |
| `E204` | `INVALID_LAYER` | Raw integer `z-index` or unknown layer name | List valid `tokens.layers` bands |
| `E205` | `MISSING_VIEWPORT_PROFILE` | Custom config leaves gap or overlap in width partition | Show overlapping/missing width interval |
| `E210` | `DUPLICATE_LANDMARK` | Multiple `main` landmarks (or unlabelled multiple `nav`s) in one `screen` | Convert secondary to `section` or add `label` |
| `E211` | `MISSING_A11Y_LABEL` | Interactive control (`button`, `input`, icon-only `link`) lacks accessible label | Add `label: "..."` |

### `HTMA-E3xx` — Layout Solver, Fit/Scale, and Contract Errors (Build-Blocking)

| Code | Name | Math / Trigger Condition | Candidate Auto-Fix Patches |
| --- | --- | --- | --- |
| `E301` | `CONTENT_OVERFLOW` | `contentSize[a] > innerAvailable[a]` under `overflow: error` at any viewport/sweep/state | (1) `overflow: wrap` (if text/flow); (2) `@mobile { reflow: stack }`; (3) reduce `pad`/`gap` or wrap in `scroll { axis }` |
| `E302` | `INVALID_RATIO` | Both axes set to `ratio`, or `min/max` clamp distorts declared `ratio` | Keep `ratio` on dependent axis only; remove conflicting bound |
| `E303` | `TOUCH_TARGET_TOO_SMALL` | On `pointer == coarse` (`mobile`, `mobile.land`, `tablet`, `tablet.land`), `hitW < 44px \|\| hitH < 44px` | Increase `minHeight`/`minWidth` to `44px` or add `hitSlop` |
| `E304` | `UNBOUNDED_FILL` | `fill` or `scroll` axis sits inside an indefinite (`hug`) parent axis | Set definite parent bound (`vp(100dvh)`, `fixed(...)`, `fill`) or change child to `hug` |
| `E305` | `UNSATISFIABLE_BOUNDS` | `min > max`, or sibling `fixed` + `min` sum exceeds parent `innerAvailable` | Relax sibling `min` bounds or add `@mobile` reflow |
| `E306` | `RULE_CONFLICT` | Same property defined twice at same precedence tier, or invalid `fluid` slope (`a > b` / `vp1 >= vp2`) | Remove duplicate rule or lift to explicit tier |
| `E307` | `CONTRACT_MISMATCH` | Component fails `expects`/`guarantees`, slot constraint, or signal/event port signature | Show exact breached bound + viewport + adjust caller or emit `negotiate.budget` |
| `E308` | `INTERACTIVE_OVERLAP` | Two interactive nodes' bounding boxes intersect unexpectedly (same layer or accidental occlusion) | Adjust `offset`, move to separate `layer` band, or reorder flow |
| `E309` | `DEPENDENCY_CYCLE` | Cyclic sizing (`hug` parent ↔ `%`/`fill` child) or cyclic `shares`↔`reads` signal graph | Print exact cycle chain `A -> B -> A` + suggest breaking link |
| `E310` | `SAFE_AREA_VIOLATION` | Edge-pinned node overlaps `safeAreaInsets` on notched mobile/tablet profile | Add `safeArea: pad` |
| `E311` | `LOST_INTERACTION_PARITY` | Interactive control set `visible: false` at `@mobile`/`@tablet` without `movedTo: #<id>` | Add `movedTo: #<menu_id>` or keep visible via reflow |
| `E312` | `CONTRAST_FAILURE` | Statically resolved text/bg WCAG contrast `< 4.5:1` (normal text) or `< 3.0:1` (large/UI) | Suggest nearest passing token color |

### `HTMA-W4xx` — Ergonomics, Quality, and Responsive Warnings

| Code | Name | Meaning | Default Suggestion |
| --- | --- | --- | --- |
| `W401` | `EXCESS_WHITESPACE` | Screen/section leaves `> 45%` dead horizontal space on `desktop.wide` without intentional `center`/max-cap | Add `max: 1280px..1440px` or `grid` expansion |
| `W402` | `LINE_LENGTH_OR_TRUNCATION` | Body text `> 75ch` on wide viewport, OR `truncate(n)` drops `> 20%` of `sample` / `maxChars` | Constrain reading width to `65ch`, or increase clamp lines / copy budget |
| `W403` | `CONTRAST_NEAR_THRESHOLD` | Contrast passes AA (`4.5:1`) but below AAA (`7.0:1`) or borderline (`< 4.8:1`) | Informational token tip |
| `W404` | `CLIPPED_CONTENT` | `overflow: clip` hides non-decorative text or interactive descendants | Switch to `wrap`, `scroll`, or confirm decorative `aria-hidden` |
| `W405` | `ABRUPT_BREAKPOINT_JUMP` | Property value jumps `> 2.0×` across a `1px` tier boundary (e.g., `639px → 640px`) | Use `fluid(...)` interpolation |
| `W406` | `ORPHAN_GRID_ROW` | Known/sample `repeat` count leaves an imbalanced final row (e.g., `4` items in `3` cols → `3+1`) | Adjust `auto-fit` `min` width so counts divide evenly (e.g., `2×2` / `4×1`) |
| `W407` | `SCREEN_TIER_IN_COMPONENT` | Reusable `component` uses `@mobile/@tablet/@desktop` instead of `@parent` | Convert to `@parent < ...` or mark `scope: shell` |
| `W408` | `TIGHT_TOUCH_SPACING` | Adjacent interactive nodes on `coarse` profile have `< 8px` separation | Increase `gap` to `>= 8px` |
| `W409` | `UNUSED_SIGNAL_OR_SLOT` | Declared `shares`/`emits`/`slot` has zero consumers or writers | Remove or wire consumer |
| `W410` | `MISSING_WORST_CASE_HINT` | Dynamic `text`/`repeat` lacks `sample`/`maxChars` or `sampleCount` | Add realistic worst-case hint for solver confidence |

### `HTMA-D5xx` — Browser Oracle Drift Codes (Phase 3)

| Code | Name | Meaning | Default Action |
| --- | --- | --- | --- |
| `D501` | `BOX_GEOMETRY_DRIFT` | `\|actualW - predW\| > 2px` or `\|actualH - predH\| > 2px` | Inspect font/border drift; suggest `htma calibrate-fonts` |
| `D502` | `WRAP_LINE_DRIFT` | Actual wrapped line count differs from static solver prediction | Re-run font calibration; widen safety margin for that font |
| `D503` | `UNEXPECTED_SCROLLBAR` | Browser shows scrollbar (`scrollWidth > clientWidth`) not predicted by solver | High-priority solver bug report + fail CI |
| `D504` | `OVERFLOW_MISSED_BY_SOLVER` | Browser reports clipping/collision missed statically | Regression test candidate for solver conformance suite |
| `D505` | `FONT_UNMEASURED_FALLBACK` | Requested font missing in headless browser; fallback font altered metrics | Install webfont fixture or mark font metric profile |

## 2. Severity Policies (`htma.config.json`)

- **`strict` (Default for AI-agent CI):** `E*` = fail, `W401..W408` = configurable, `D503/D504` = fail.
- **`prototype` (Rapid exploration):** `E301/E303/E311` downgrade to warnings in dev output (still prominently surfaced in Spatial Digest!) so humans can sketch freely before running `--strict`.
- **Suppressed rules** require explicit node-scoped `@allow(HTMA-W401, reason: "intentional hero whitespace")` — blanket file ignores are discouraged so agents cannot hide bugs silently.

## 3. Repair Hint Safety Rule

Every auto-fix patch candidate attached to a diagnostic is marked with:
- **`confidence`**: `exact` (provably resolves the error without creating new `E*` errors — verified by **dry-run re-solving!**) vs `candidate` (likely fix requiring agent judgment, e.g., shortening copy vs stacking).
- **`sideEffects`**: e.g., `["increases #topbar height on mobile from 60px to 88px", "shifts #workspace y by +28px"]`.

That lets autonomous agents apply `exact` fixes safely in 1 step and think carefully about `candidate` trade-offs!
