# HTMA Benchmark Report

> Generated: `2026-12-24T11:56:31.596Z` · Browser: `C:\Users\HP\AppData\Local\ms-playwright\chromium_headless_shell-1234\chrome-headless-shell-win64\chrome-headless-shell.exe` · Renders: **48** (8 pages × 6 profiles) · Nodes compared: **836**

## Executive Scorecard

| Metric | Measured Result | North-Star Target | Status |
| --- | ---: | ---: | --- |
| Avg static solve latency (incl. 18 sweep widths) | **12.6 ms** | `< 50 ms` | PASS |
| Median box error vs Chromium (width / height) | **0 px / 0 px** | `<= 2 px` | PASS |
| p95 box error vs Chromium (width / height) | **3 px / 2 px** | `<= 5 px` | PASS |
| Wrap-line match rate vs Chromium | **100%** | `>= 95%` | PASS |
| Unexpected root horizontal scrollbars (Chromium) | **0** | `0` | PASS |
| Rule regression cases caught (snippets written to trigger HTMA's own rules) | **15/15 (100%)** | `>= 95%` | PASS |
| Rule regression cases with a suggested patch | **80%** | — | INFO |

## 1. Per-Page Source Size & Solve Latency

| Page | Solve (ms) | HTMA source (est. tokens) | Digest (est. tokens) | Static E/W |
| --- | ---: | ---: | ---: | --- |
| `01-dashboard-shell` | 38.15 | 2591 | 950 | 0E / 1W |
| `02-pricing-tiers` | 12.07 | 651 | 560 | 0E / 3W |
| `03-auth-onboarding` | 6.5 | 665 | 362 | 0E / 0W |
| `04-product-detail` | 8.52 | 623 | 475 | 0E / 1W |
| `05-settings-console` | 7.76 | 601 | 414 | 0E / 0W |
| `06-inbox-master-detail` | 4.33 | 499 | 417 | 0E / 1W |
| `07-navbar-overflow` | 6.54 | 526 | 348 | 0E / 1W |
| `08-metrics-card-library` | 16.92 | 511 | 340 | 0E / 0W |

## 2. Real Chromium Parity Oracle (font metrics: calibrated-browser)

| Page | Nodes | Med Δw | Med Δh | p95 Δw | p95 Δh | Wrap Match | Root Scroll | Node Scroll | Drift >2px |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `01-dashboard-shell` | 211 | 1px | 0px | 32px | 1px | 100% | 0 | 0 | 45 |
| `02-pricing-tiers` | 126 | 0px | 0px | 1px | 2px | 100% | 0 | 0 | 6 |
| `03-auth-onboarding` | 60 | 0px | 0px | 0px | 2px | 100% | 0 | 0 | 0 |
| `04-product-detail` | 90 | 0px | 0px | 0px | 1px | 100% | 0 | 0 | 0 |
| `05-settings-console` | 84 | 0px | 0px | 0px | 1px | 100% | 0 | 0 | 0 |
| `06-inbox-master-detail` | 62 | 0px | 0px | 0px | 1px | 100% | 0 | 0 | 3 |
| `07-navbar-overflow` | 47 | 0px | 0px | 1px | 0px | 100% | 0 | 0 | 0 |
| `08-metrics-card-library` | 156 | 0px | 1px | 1px | 2px | 100% | 0 | 0 | 4 |

## 3. Top Geometry Drifts (Actionable Compiler/Solver Backlog)

| Page | Viewport | Node | Kind | Pred | Chromium | Δw | Δh |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| `01-dashboard-shell` | `desktop` | `#kpis[2]__card_value` | text | 116×34 | 77×34 | 39px | 0px |
| `01-dashboard-shell` | `desktop.wide` | `#kpis[2]__card_value` | text | 116×34 | 77×34 | 39px | 0px |
| `01-dashboard-shell` | `tablet.land` | `#kpis[2]__card_value` | text | 103×30 | 68×30 | 35px | 0px |
| `06-inbox-master-detail` | `mobile.land` | `#t1` | button | 201×48 | 236×48 | 35px | 0px |
| `06-inbox-master-detail` | `mobile.land` | `#t2` | button | 201×48 | 236×48 | 35px | 0px |
| `06-inbox-master-detail` | `mobile.land` | `#t3` | button | 201×48 | 236×48 | 35px | 0px |
| `01-dashboard-shell` | `mobile.land` | `#kpis[2]__card_value` | text | 97×29 | 64×28 | 33px | 1px |
| `01-dashboard-shell` | `tablet` | `#kpis[2]__card_value` | text | 95×28 | 63×27 | 32px | 1px |
| `01-dashboard-shell` | `desktop` | `#kpis[1]__card_value` | text | 116×34 | 84×34 | 32px | 0px |
| `01-dashboard-shell` | `mobile.land` | `#nav_overview` | link | 44×44 | 76×44 | 32px | 0px |
| `01-dashboard-shell` | `mobile.land` | `#nav_analytics` | link | 44×44 | 76×44 | 32px | 0px |
| `01-dashboard-shell` | `mobile.land` | `#nav_customers` | link | 44×44 | 76×44 | 32px | 0px |

## 4. Rule Regression Cases (Static, Zero Browser)

| Mutation | Expected | Detected | Auto-Fix Patch | Solve (ms) |
| --- | --- | :---: | :---: | ---: |
| Bare spatial unit (pad: 16) | `HTMA-E201` | YES | YES | 1.25 |
| Unknown design token ($color.ghost) | `HTMA-E202` | YES | — | 1.06 |
| Numeric z-index hack (layer: 9999) | `HTMA-E204` | YES | YES | 0.83 |
| Duplicate main landmark | `HTMA-E210` | YES | — | 1.68 |
| Missing media alt attribute | `HTMA-E105` | YES | YES | 2.07 |
| Missing accessible button label | `HTMA-E211` | YES | YES | 1.72 |
| Horizontal overflow under overflow: error | `HTMA-E301` | YES | YES | 4.77 |
| Touch target < 44px on coarse / tablet.land | `HTMA-E303` | YES | YES | 1.35 |
| Unbounded scroll axis (hug height) | `HTMA-E304` | YES | YES | 1.43 |
| Signal dependency cycle (A <-> B) | `HTMA-E309` | YES | — | 2.41 |
| Missing safeArea on edge-pinned header | `HTMA-E310` | YES | YES | 1.6 |
| Hidden mobile action without movedTo parity | `HTMA-E311` | YES | YES | 2.36 |
| Low WCAG AA text contrast (1.16:1) | `HTMA-E312` | YES | YES | 4.26 |
| Orphan 3+1 grid row on tablet | `HTMA-W406` | YES | YES | 3.96 |
| Tight interactive button gap (< 8px on coarse) | `HTMA-W408` | YES | YES | 1.46 |

### Methodology Note
- Token estimates are `characters / 4`.
- All 8 pages and all 15 rule cases were written for this project. They do not show how HTMA performs on real-world sites or bugs.
- No token savings are reported. That needs the same agent building the same pages with and without HTMA.
