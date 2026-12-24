# E2E Comparison — `NovaStore` E-Commerce (Plain HTML/CSS/JS vs HTMA v0.2)

> **Live Studio:** `http://127.0.0.1:4175/` (`.\bin\htma.cmd studio examples\novastore.app.htma`)
> **Side-by-side static comparison:** `http://127.0.0.1:4174/` (`/plain/` vs `/htma/`)
> **Raw Chromium audit JSON:** [report.json](report.json)

All metrics below were measured in **real headless Chromium** across **6 viewports**: `mobile (390×844)`, `tablet (768×1024)`, `desktop (1440×900)`, `mobile.land (844×390)`, `tablet.land (1024×768)`, and `desktop.wide (1920×1080)`.

## Scorecard — Plain HTML/CSS/JS vs HTMA v0.2 (`examples/novastore.app.htma`)

| Metric | Plain HTML / CSS / JS | HTMA v0.2 (Intent Compiler) | Delta |
| --- | ---: | ---: | --- |
| **Authoring source size** | `20,984 B` (`~5,246 tok`) | **`2,320 B` (`~580 tok`, 63 lines)** | **9.0× smaller** |
| **Synthesized output** | Hand-written 3 files | `425 lines` (`33 KB`, **`14.2×`** expansion) | **1 file → full app** |
| **Compile + static proofs** | None | **`1–8 ms` (9/9 PASS)** | Instant |
| **Root horizontal overflow (6 VPs)** | `0` | **`0`** | Tie |
| **Coarse touch targets `< 44×44 px` (4 touch VPs)** | **`100` failures** | **`0` failures** | **Eliminated** |
| **6-product grid balance (6 VPs)** | `1×6 / 3+3 / 5+1 / 3+3 / 4+2 / 5+1` (**3 orphan VPs**) | **`1×6 / 2+2+2 / 3+3 / 2+2+2 / 3+3 / 3+3`** (**0 orphans**) | **Eliminated** |
| **Semantic landmarks + single `<h1>`** | `4/4` + single `<h1>` | **`4/4` + single `<h1>`** (auto-synthesized) | Tie |
| **Interactive features** | Search, category chips, cart drawer, bundle, newsletter, toast | **ALL of those + qty `+/-`/remove + free-shipping progress bar + auto-synthesized mobile nav drawer** | **HTMA v0.2** |
| **Simultaneous 3-Device Live Studio + X-Ray Proofs** | None | **Built-in (`htma studio`)** | **HTMA v0.2** |

## What Changed From HTMA v0.1 → v0.2

Earlier (`v0.1`), `comparison/htma/novastore.htma` was **20 KB** of static layout markup with manual `@mobile`/`@tablet`/`@desktop` blocks, 6 copy-pasted product cards, and no working cart/search/filter logic — which felt *incremental*.

`v0.2` ([v2-compiler.mjs](../htma/v2-compiler.mjs) + [studio.mjs](../htma/studio.mjs)) shifts HTMA from *"CSS-with-braces"* to **intent-driven UI synthesis**:
1. **Zero manual breakpoints or copy-paste:** Declare `products { ... }`, `nav`, `filters`, `hero`, `promo`, `newsletter`, `footer` once — the compiler synthesizes balanced grids (`N → M:1c T:2c D:3c`), `>= 44px` coarse touch guards, safe areas, `4/4` landmarks, single `<h1>`, and a mobile nav drawer with all collapsed links.
2. **Real compiled interactivity:** Live synced desktop+mobile search, category filtering (`6 → 2` Audio items), add-to-cart toast, cart drawer with `+/-`/remove & live free-shipping progress bar, bundle add, and newsletter form — **zero hand-written JS**.
3. **Simultaneous 3-Device Live Studio + X-Ray Proofs:** Edit `.htma` on the left and watch Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`) recompile in `~1–2 ms` with toggleable constraint boxes and green touch-target halos.
