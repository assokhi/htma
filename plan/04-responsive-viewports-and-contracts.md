# 04 — Responsive Viewports, Profiles, and Cross-Viewport Contracts

> **Document:** `plan/04-responsive-viewports-and-contracts.md` · **Version:** `v0.1.0-draft`

A core user requirement is enabling AI agents to work effortlessly across **desktop**, **tablet**, and **mobile** standard sizes. In HTML/CSS, viewport sizes are external runtime accidents. In HTMA, they are **first-class typed standard profiles** embedded in the language stdlib and enforced on every `screen`.

## 1. Non-Overlapping Width Partition + Orthogonal Capability Axes

To eliminate breakpoint overlaps and gap bugs (a classic CSS bug where `max-width: 1024px` and `min-width: 1024px` collide), HTMA partitions all viewport widths into **three strictly disjoint primary tiers**, paired with **orthogonal capability axes**:

| Primary Tier | Width Range (Logical CSS `px`) | Canonical Profile (`w × h`) | Default Pointer | Default Hover | Safe Area Ref (`T, R, B, L`) | Min Touch / Target |
| --- | --- | --- | --- | --- | --- | --- |
| **`mobile`** | `0 .. 639` *(min supported: `320`)* | **`390 × 844`** *(portrait)* | `coarse` | `false` | `47, 0, 34, 0` | **`44 × 44 px`** |
| **`tablet`** | `640 .. 1023` | **`768 × 1024`** *(portrait)* | `coarse` | `false` | `24, 0, 20, 0` | **`44 × 44 px`** *(32px if `fine`)* |
| **`desktop`** | `1024 .. ∞` *(max tested: `1920`)* | **`1440 × 900`** *(landscape)* | `fine` | `true` | `0, 0, 0, 0` | **`24 × 24 px`** *(rec. `32px`)* |

### Orthogonal Orientation & Device-Edge Profiles (Checked Automatically)

| Profile ID | Dimensions (`w × h`) | Tier | Orientation | Pointer | Special Condition | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| `mobile.min` | `320 × 568` | `mobile` | `portrait` | `coarse` | — | Narrowest phone stress test |
| `mobile` *(canon)* | `390 × 844` | `mobile` | `portrait` | `coarse` | `safeArea` portrait | Standard modern phone |
| `mobile.lg` | `430 × 932` | `mobile` | `portrait` | `coarse` | `safeArea` portrait | Large phone check |
| `mobile.land` | `844 × 390` | `tablet` *(width!)* | `landscape` | `coarse` | **`compact-height` (`h ≤ 500`)** | Phone rotated sideways! |
| `tablet` *(canon)* | `768 × 1024` | `tablet` | `portrait` | `coarse` | `safeArea` tablet | Standard tablet portrait |
| `tablet.lg` | `834 × 1194` | `tablet` | `portrait` | `coarse` | — | Large tablet portrait |
| `tablet.land` | `1024 × 768` | `desktop` *(width!)* | `landscape` | `coarse` | `pointer == coarse` | iPad/tablet landscape (touch targets still `44px`!) |
| `desktop.sm` | `1024 × 768` | `desktop` | `landscape` | `fine` | — | Small desktop / split window |
| `desktop.laptop` | `1280 × 720` | `desktop` | `landscape` | `fine` | shorter height | Standard 720p laptop fold check |
| `desktop` *(canon)* | `1440 × 900` | `desktop` | `landscape` | `fine` | — | Primary desktop reference |
| `desktop.wide` | `1920 × 1080` | `desktop` | `landscape` | `fine` | `wide` (`w ≥ 1680`) | Full HD wide-monitor stretch check |

> **Why this catches real-world bugs HTML misses:** Notice `mobile.land (844×390)` and `tablet.land (1024×768)`. Naive CSS breakpoints (`@media (min-width: 1024px)`) wrongly treat a landscape iPad as a fine-pointer desktop and shrink its buttons to `24px`, and treat a rotated phone as a spacious tablet! HTMA's orthogonal `pointer` and `compact-height` axes separate *screen width* from *input precision* and *vertical height budget*.

## 2. Continuous Sweep Checkpoints (Anti-Blind-Spot Guarantee)

Passing `390px`, `768px`, and `1440px` alone still hides bugs right *before* breakpoint transitions (e.g., overflowing at `639px` or `1023px`). The solver therefore runs a fast boundary sweep at:

- **Mobile sweep:** `[320, 360, 390, 430, 520, 639]` px
- **Tablet sweep:** `[640, 720, 768, 834, 960, 1023]` px
- **Desktop sweep:** `[1024, 1152, 1280, 1440, 1680, 1920]` px

Plus **auto-injected edge points**: for every `@parent < L` or `fluid(... @ vp1..vp2)` in the tree, the solver injects `L - 1`, `L`, `vp1`, and `vp2` into the sweep automatically! That guarantees exact testing of every discontinuity in the UI.

## 3. Co-Located Responsive Syntax vs Container Triggers

### 3.1 Screen-Level Tiers (for shell & page structure)

```htma
split #app_shell {
  axis: x
  fit: fill, vp(100dvh)
  primary: #sidebar
  secondary: #workspace

  @desktop {
    sidebarWidth: 260px
    mode: docked
  }
  @tablet {
    sidebarWidth: 72px
    mode: rail
  }
  @mobile {
    mode: drawer
  }
  @compact-height {
    headerHeight: 44px
  }
}
```

### 3.2 Container-Relative Triggers (for reusable components!)

Reusable `component`s **should prefer `@parent` over `@mobile/@tablet/@desktop`** so they remain portable regardless of whether they sit inside a narrow `300px` sidebar on desktop or a full `390px` screen on mobile!

```htma
component StatCard {
  expects { width: 160px..100% }
  row #card_body {
    gap: 12px
    @parent < 280px {
      reflow: stack
      gap: 6px
    }
  }
}
```

**Lint rule (`HTMA-W407`):** Warn if a reusable `component` reads screen tier `@mobile/@tablet/@desktop` instead of `@parent`, unless marked `scope: shell`.

## 4. Cross-Viewport Invariants (Guaranteed by Compiler)

Every `screen` is checked against 8 cross-viewport invariants:

1. **Exhaustive Tier Coverage:** Every node must resolve legally in `mobile`, `tablet`, and `desktop` (no orphan "undefined on mobile" states).
2. **Action Parity (No Silently Lost Features):** If an interactive control (`button`, `link`, `input`) is `visible: false` at `@mobile`, the node must declare `movedTo: #<alternateNodeId>` (e.g., `movedTo: #overflow_menu` or `#mobile_drawer`) — otherwise **`HTMA-E311 LOST_INTERACTION_PARITY`**!
3. **Touch-Target Safety:** On every profile with `pointer == coarse` (`mobile`, `mobile.land`, `tablet`, `tablet.land`), all interactive hitboxes must satisfy `hitW ≥ 44px && hitH ≥ 44px` (either box size or declared `hitSlop`) — else **`HTMA-E303`**.
4. **Minimum Spacing Between Interactive Targets:** On `coarse` profiles, adjacent interactive siblings must maintain `≥ 8px` gap (or non-overlapping hitSlop) to prevent fat-finger mis-taps (`HTMA-W408`).
5. **Safe-Area Clearance:** Edge-pinned nodes (`header`, bottom `nav`, `drawer`, `toast`) on profiles with `safeAreaInsets > 0` must opt into `safeArea: pad | offset` — else **`HTMA-E310`**.
6. **Readable Line Length:** Body `text` blocks wider than `75ch` on `desktop` / `desktop.wide` trigger **`HTMA-W402`** (`max: 65ch..72ch` recommended for reading columns).
7. **Horizontal Overflow Zero-Tolerance:** At every sweep width `320..1920px`, root `screen` `scrollWidth === viewportWidth` (horizontal scroll is permitted **only** inside an explicit inner `scroll { axis: x }` container such as a data grid or carousel!).
8. **Content/Breakpoint Continuity:** Warn (`HTMA-W405`) if any container width, font size, or padding jumps abruptly (`> 2.0×`) across a `1px` boundary (e.g., `639px → 640px`), or if a `wide` desktop screen leaves `> 45%` dead horizontal emptiness without explicit `max` centering (`HTMA-W401`).

## 5. Viewport-to-Agent Communication

Every compiled `Layout Manifest` indexes results **both**:
- **By Viewport → Node Tree** (for checking *"is mobile completely clean?"*)
- **By Node ID → `{ mobile, tablet, desktop, mobile.land, tablet.land, desktop.wide, sweepExtrema }`** (for checking *"how does `#topbar` morph across all 3 standard sizes?"*)

In addition, the compiler computes a **Viewport Delta Table** for each node showing only properties that *actually differ* across `mobile | tablet | desktop` (compact tokens for agents reviewing responsive behavior!).

## 6. Custom Breakpoint Profiles (`htma.config.json`)

Projects targeting specific device fleets (kiosks, foldables, watch/wearables, custom design systems) may override or extend the stdlib profiles in `htma.config.json`, as long as:
- Primary width tiers still form a **strict, gap-free, non-overlapping partition** of `[minSupported, ∞)`.
- Each profile specifies `width`, `height`, `orientation`, `pointer`, `hover`, `safeAreaInsets`, and `minTouchTarget`.
