# HTMA Agent Cheat Sheet (`v0.1.0`)

Use this compact reference when authoring or editing `.htma` UI modules. HTMA replaces implicit HTML/CSS layout guessing with explicit **fit**, **scale**, **viewport**, **state**, **signal**, and **accessibility** contracts checked statically before rendering.

## Core Axioms
1. **Single border-inclusive box model.** Zero margin collapse (never write `margin`). Use parent `gap` + node `pad`.
2. **Always include spatial units** (`px`, `rem`, `em`, `ch`, `%`, `fr`, `vw`, `dvh`). Bare numbers fail (`HTMA-E201`).
3. **Disjoint viewport tiers:** `mobile` (`0..639`, canon `390×844`, `coarse`, `safeArea T47/B34`, minTouch `44px`), `tablet` (`640..1023`, canon `768×1024`, `coarse`, minTouch `44px`), `desktop` (`1024+`, canon `1440×900`, `fine`, minTouch `24px`).
4. **Orthogonal pointer/orientation:** Use `@fine` (not `@desktop`) to shrink touch buttons below `44px`, so `tablet.land` (`1024×768, coarse`) stays touch-safe! Use `@compact-height` for rotated phones (`844×390`).
5. **Reusable components** prefer `@parent < <N>px { ... }` over `@mobile/@tablet/@desktop`.

## Syntax Skeleton
```htma
module app.example version 0.1.0

tokens design {
  baseFont: 16px
  space: { xs: 4px, sm: 8px, md: 16px, lg: 24px }
  color: { bg: #0F172A, surface: #1E293B, text: #F8FAFC, muted: #94A3B8 }
  type: {
    title: { size: fluid(22px..32px @ 390px..1440px), weight: 700, line: 1.2, font: "Inter" }
    body: { size: 15px, weight: 400, line: 1.5, font: "Inter" }
  }
  layers: [base, sticky, header, drawer, modal, popover, toast]
}

screen MyPage {
  scope: shell
  stack #root {
    fit: fill, vp(100dvh)
    bg: $color.bg
    header #top {
      layer: header
      safeArea: pad
      pad: 12px 16px
      fit: fill, hug
      shares { height: self.h }
      heading #h1 "Title" { level: 1; sample: "Title"; maxChars: 24; style: $type.title; color: $color.text; fit: fill, hug; overflow: wrap, error }
    }
    scroll #body {
      axis: y
      fit: fill, fill
      reads { topOffset: top.height }
      grid #cards {
        fit: fill, hug
        gap: 16px
        @mobile { cols: 1 }
        @tablet { cols: 2 }
        @desktop { cols: 4 }
        // ...children or repeat { count: 4..4 (sample: 4) ... }
      }
    }
  }
}
```

## Required Safety Checklist
- `fit: <x>, <y>` — modes: `fill`, `hug`, `fixed(L)`, `pct(p)`, `ratio(w:h)`, `vp(L)`, `clamp(a,b,c)`.
- `overflow: <x>, <y>` — modes: `error` (default), `wrap`, `truncate(n)`, `scroll`, `clip`, `reflow`.
- Edge-pinned `header`/`footer`/`nav` → add `safeArea: pad`.
- Hiding an interactive node on `@mobile`/`@tablet` → add `movedTo: #<alternateId>`.
- `media` → require `ratio` + `alt`. Interactive controls → require `label` + `44px` on `coarse` + `>= 8px` gap.
- Body text → readable line length `<= 75ch` on `desktop`, WCAG AA contrast `>= 4.5:1`.
- Dynamic text → include `sample` and `maxChars` so the solver stress-tests worst-case wraps.

## Visual & Interactive Properties (`emitter-web`)
- **Surfaces & polish:** `border: 1px solid $color.border`, `borderTop`/`borderRight`/`borderBottom`, `shadow: sm|md|lg`, `radius`, `hoverBg`, `hoverColor`, `opacity`, `tracking`, `uppercase: true`, `alignText`, `transition`.
- **Controls & icons:** `icon: "menu|refresh|search|home|chart|users|card|settings|bell|plus|check|close|mail|lock|cart|shield|arrow-right"`, `text: "..."` (button/link label), `href`, `active: true` (`aria-current="page"`), `placeholder`, `inputType`.
- **Realistic multi-item data:** `samples: "Item 1|Item 2|Item 3|Item 4"` on `text` inside `repeat`.
- **Built-in interactive runtime (`< 5 KB`):** `onPress: emits.toggleNav({})` wires mobile slide-out drawer + backdrop + Escape key; `toggle` renders animated `role="switch"` controls; `surface` with chart/trend/revenue label renders a responsive SVG area chart.

## Agent Loop (CLI or MCP)
1. `htma digest <file>` — read compact ~250-token spatial tree across `M | T | D` + sweep warnings.
2. `htma explain <file> <nodeId> <viewport>` — inspect exact fit/box trace.
3. `htma blast-radius <file> <patch.json>` — verify downstream signal/box impacts before editing.
4. `htma patch <file> <patch.json> --write` — atomic hash-guarded edit (`baseAstHash`).
5. `htma verify-browser <file>` — real headless Chromium oracle emitting `HTMA-D5xx` drift report.
