# HTMA Showroom Specification (`v0.3-draft`)

> **Goal:** Turn HTMA from a layout-verified markup language into a **plug-and-play UI Showroom** where designers dress live, multi-device websites by picking any section and pressing `←` / `→` to flip between contract-compatible design variants — rewriting the real `.htma` source automatically with zero Figma handoff and zero copy-paste.

---

## 1. Core Model: Mannequin (Contracts) + Fabric (Tokens) + Clothes (Variants)

| Layer | Role | Where it lives |
| --- | --- | --- |
| **Content & Intent** | Real client data, copy, links, products, actions | `app <Name> { brand, nav, hero, filters, products, promo, newsletter, footer }` |
| **Slot Contracts** | Stable data & action interface every variant must satisfy | `SLOT_CONTRACTS` in [htma/variants.mjs](../htma/variants.mjs) |
| **Fabric (Theme & Dials)** | Client palette, typography, corner radius, density, elevation | `theme { preset, ... }` + `look { density, corners, surface }` |
| **Clothes (Variants)** | Structurally distinct visual implementations of a slot | `look { navbar, hero, filters, products, promo, newsletter, footer }` |
| **Checks** | Text and button contrast, recalculated on every `←` / `→` swap. Layout is not checked. | `buildAppProof()` (+ `solver.mjs` for v0.1 modules) |

**Design goal (not checked automatically):** Swapping a variant should never delete client copy, break search/cart/drawer actions, violate `44px` coarse touch targets, drop mobile navigation links, or ship unused CSS for unselected variants.

---

## 2. HTMA Showroom Syntax (`app` DSL)

Every field in `look { ... }` and `theme.preset` is optional and defaults cleanly, keeping existing `.htma` files 100% backwards-compatible:

```htma
app NovaStore {
  brand: "NovaStore"
  nav: ["Featured", "Displays", "Audio", "Accessories"]
  filters: ["All Gear", "Displays", "Audio", "Keyboards", "Lighting", "Cameras"]

  theme {
    preset: "midnight-cyan"
    bg: #0F172A
    bgDeep: #0B1120
    surface: #1E293B
    border: #334155
    text: #F8FAFC
    muted: #94A3B8
    accent: #38BDF8
    accentText: #0F172A
    radius: 14px
    font: "Inter"
  }

  look {
    navbar: "floating-pill"
    hero: "bento-mosaic"
    filters: "segmented-tabs"
    products: "spotlight-lead"
    promo: "ticket-cutout"
    newsletter: "centered-stack"
    footer: "editorial-giant"
    density: "comfortable"
    corners: "rounded"
    surface: "bordered"
  }

  // ... hero, products, promo, newsletter, footer unchanged
}
```

### Design Rule: Surgical One-Line Diffs
When a designer switches a slot in Showroom Mode, HTMA rewrites **only the single affected key** inside `look { ... }` (or `theme { ... }`), preserving comments, spacing, and all content blocks verbatim.

### Future Alignment with v0.1 Module Syntax (`screen` / `component`)
In full modular `.htma` files (`module ...`), the exact same showroom model lowers cleanly to typed contracts:

```htma
contract NavbarContract {
  props { brand: string, nav: string[], searchEnabled: bool }
  emits { toggleNav: {}, openCart: {}, search: { query: string } }
  guarantees { landmark: "banner", minTouchCoarse: 44px, actionParity: "drawer" }
}

slot #top uses NavbarContract {
  variant: "floating-pill"   // ← / → edits only this line
}
```

---

## 3. Slot Contracts & Curated Variant Catalog (31 Variants)

### `navbar` — Contract: `reads { brand, nav, search, cartCount, announce }` · `emits { toggleNav, openCart, search }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `classic` | Classic Bar | Sticky translucent bar: brand left, inline nav center, search + cart right |
| `centered` | Centered Split | Nav links left, centered brand emblem, compact search + cart right |
| `floating-pill` | Floating Pill | Detached frosted capsule with shadow & rounded border floating above content |
| `two-tier` | Two-Tier Studio | Upper utility bar (brand + wide search + cart pill), lower dedicated nav strip |
| `editorial` | Editorial Minimal | Hairline rule, oversized wordmark left, wide-tracked uppercase links & text cart right |

### `hero` — Contract: `reads { eyebrow, title, desc, cta, secondary, products, theme }` · `emits { navigateCatalog, navigateBundle }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `split-showcase` | Split Showcase | 2-column card: copy left, showcase display art right |
| `centered-spotlight` | Centered Spotlight | Centered editorial headline, ambient glow, centered CTAs, wide panoramic frame below |
| `bento-mosaic` | Bento Mosaic | Headline/CTA block paired with a 2×2 live bento grid generated from product data |
| `editorial-full` | Editorial Full | Borderless oversized display type, hairline rules, asymmetric brief & art ribbon |
| `banner-overlay` | Overlay Canvas | Full-frame layered artwork canvas with high-contrast copy overlay & spec strip |

### `filters` — Contract: `reads { filters, activeFilter, counts }` · `emits { selectFilter }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `pill-bar` | Pill Bar | Wrapping rounded chips with active accent fill |
| `segmented-tabs` | Segmented Control | Unified bordered track container with elevated active segment |
| `underline-rail` | Underline Rail | Minimal borderless tab row over bottom hairline with active accent underline |
| `count-tags` | Indexed Count Tags | Structured category buttons with live item count badges |

### `products` — Contract: `reads { products, currency, cols }` · `emits { addToCart }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `balanced-grid` | Balanced Grid | Orphan-free M/T/D card grid with framed artwork, meta, title, price, add button |
| `editorial-rows` | Editorial Rows | Full-width horizontal rows: thumbnail left, metadata + title center, price + action right |
| `gallery-minimal` | Gallery Frame | Borderless art-first lookbook tiles with centered typography and outline action |
| `spotlight-lead` | Lead Spotlight | First matching product spans wide as a featured split hero card above the balanced grid |
| `compact-matrix` | Compact Spec Matrix | Hairline-bordered dense matrix with crisp side thumbnails and quick-add buttons |

### `promo` — Contract: `reads { promo, currency, theme }` · `emits { addBundle }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `split-card` | Split Card | 50/50 art left / copy right inside a framed surface card |
| `reversed-card` | Flipped Split | Copy left / art right with subtle accent wash and pill badge |
| `full-banner` | Full Accent Banner | High-impact accent-tinted horizontal banner with right-aligned action |
| `ticket-cutout` | Studio Ticket | Perforated asymmetric ticket card with giant tabular bundle price callout |

### `newsletter` — Contract: `reads { newsletter }` · `emits { subscribe }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `inline-card` | Inline Card | Surface card with copy left and inline email + submit form right |
| `centered-stack` | Centered Stack | Centered editorial copy with pill-joined input + button |
| `accent-strip` | Accent Strip | Framed horizontal block anchored by a bold vertical accent bar |
| `minimal-rule` | Minimal Hairline | Zero-box section framed by top/bottom hairlines and underline email input |

### `footer` — Contract: `reads { brand, footer, copy, rawLines }`
| Variant ID | Name | Structure |
| --- | --- | --- |
| `multi-column` | Multi-Column | Brand blurb left (2fr) + even link columns + copyright row |
| `centered-brand` | Centered Brand | Centered wordmark, inline link row, hairline rule, centered copyright |
| `editorial-giant` | Editorial Monument | Top link grid above an oversized ghost brand wordmark |
| `compact-bar` | Compact Rail | Single-row bar: brand left, condensed links center, copyright right |

---

## 4. Style Dials & Verified Client Theme Presets

### Global Dials (`look`)
- `density`: `compact` | `comfortable` | `airy`
- `corners`: `sharp` | `rounded` | `pill`
- `surface`: `flat` | `bordered` | `elevated`

### Theme Presets (`theme.preset` — all WCAG AA `>= 4.5:1` verified)
- `midnight-cyan` — Deep slate + cyan accent *(dark)*
- `obsidian-lime` — Carbon black + electric lime *(dark)*
- `alabaster-ink` — Swiss crisp white + cobalt *(light)*
- `sand-terracotta` — Warm editorial paper + terracotta *(light)*
- `noir-gold` — Flagship matte black + champagne gold *(dark)*
- `forest-mint` — Deep pine + mint accent *(dark)*

All CSS rules consume derived semantic tokens (`--bg`, `--bg-deep`, `--surface`, `--surface-alt`, `--border`, `--text`, `--text-soft`, `--muted`, `--accent`, `--accent-text`, `--accent-soft`, `--header-bg`, `--shadow`), so light and dark themes automatically maintain legible contrast across every variant.

---

## 5. Showroom Keyboard Workflow

| Key | Action |
| --- | --- |
| `Click` any section (in Desktop, Tablet, or Mobile) | Select slot across all 3 viewports simultaneously |
| `←` / `→` | Cycle selected slot to previous / next variant (hot-swaps without losing scroll or cart state) |
| `↑` / `↓` | Move selection to previous / next section |
| `1` – `9` | Jump directly to variant N of the selected slot |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` | Undo / Redo design change |
| `Ctrl/Cmd + S` | Save updated `.htma` file to disk |
| `X` | Toggle X-Ray layout constraint overlay |
| `Space` | Toggle between Pick mode (click selects slot) and Interact mode (test cart/search/drawers) |

---

## 6. Clean Zero-Bloat Production Output

Inside `htma studio`, switching variants hot-swaps compiled CSS + slot HTML in-place via `postMessage` in milliseconds without losing scroll position, filter state, or cart contents.

When exporting (`htma build` or Studio **Export**), HTMA emits **only the selected variant's CSS and semantic HTML** — zero runtime library overhead and zero dead styles from unchosen variants.
