# HTMA Benchmark Report

> Generated: `2026-12-22T13:35:33.386Z` · Browser: `C:\Users\HP\AppData\Local\ms-playwright\chromium_headless_shell-1234\chrome-headless-shell-win64\chrome-headless-shell.exe` · Renders: **48** (8 pages × 6 profiles) · Nodes compared: **836**

## Executive Scorecard

| Metric | Measured Result | North-Star Target | Status |
| --- | ---: | ---: | --- |
| Avg static solve latency (incl. 18 sweep widths) | **14.64 ms** | `< 50 ms` | PASS |
| Median box error vs Chromium (width / height) | **0 px / 0 px** | `<= 2 px` | PASS |
| p95 box error vs Chromium (width / height) | **3 px / 2 px** | `<= 5 px` | PASS |
| Wrap-line match rate vs Chromium | **100%** | `>= 95%` | PASS |
| Unexpected root horizontal scrollbars (Chromium) | **0** | `0` | PASS |
| Mutation bug-detection recall (zero browser!) | **15/15 (100%)** | `>= 95%` | PASS |
| Mutations with machine-applicable repair patch | **80%** | — | INFO |
| Token savings (author + verify vs HTML/CSS + DOM dump) | **87.8%** | `>= 35%` | PASS |
| Token savings (vs HTML/CSS + DOM dump + 3 screenshots) | **90%** | `>= 35%` | PASS |

## 1. Per-Page Token Economics & Solve Latency

| Page | Solve (ms) | HTMA src tok | Web src tok | Digest tok | DOM dump tok | Savings vs DOM | Savings vs DOM+Shots | Static E/W |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `01-dashboard-shell` | 40.93 | 2591 | 9746 | 950 | 15133 | **85.8%** | **87%** | 0E / 1W |
| `02-pricing-tiers` | 20.04 | 651 | 4586 | 560 | 7165 | **89.7%** | **91.4%** | 0E / 3W |
| `03-auth-onboarding` | 4.6 | 665 | 3862 | 362 | 3499 | **86%** | **89.4%** | 0E / 0W |
| `04-product-detail` | 12.92 | 623 | 3687 | 475 | 4649 | **86.8%** | **89.7%** | 0E / 1W |
| `05-settings-console` | 6.76 | 601 | 3470 | 414 | 4445 | **87.2%** | **90.1%** | 0E / 0W |
| `06-inbox-master-detail` | 4.97 | 499 | 3456 | 417 | 3480 | **86.8%** | **90.1%** | 0E / 1W |
| `07-navbar-overflow` | 7.62 | 526 | 3225 | 348 | 2842 | **85.6%** | **89.5%** | 0E / 1W |
| `08-metrics-card-library` | 19.32 | 511 | 4628 | 340 | 8616 | **93.6%** | **94.5%** | 0E / 0W |

## 2. Real Chromium Parity Oracle (Uncalibrated Bundled Font Metrics)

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

## 4. 15-Bug Mutation Detection Recall (Static, Zero Browser)

| Mutation | Expected | Detected | Auto-Fix Patch | Solve (ms) |
| --- | --- | :---: | :---: | ---: |
| Bare spatial unit (pad: 16) | `HTMA-E201` | YES | YES | 2.08 |
| Unknown design token ($color.ghost) | `HTMA-E202` | YES | — | 1.04 |
| Numeric z-index hack (layer: 9999) | `HTMA-E204` | YES | YES | 0.93 |
| Duplicate main landmark | `HTMA-E210` | YES | — | 4.01 |
| Missing media alt attribute | `HTMA-E105` | YES | YES | 2.13 |
| Missing accessible button label | `HTMA-E211` | YES | YES | 1.19 |
| Horizontal overflow under overflow: error | `HTMA-E301` | YES | YES | 4.71 |
| Touch target < 44px on coarse / tablet.land | `HTMA-E303` | YES | YES | 1.7 |
| Unbounded scroll axis (hug height) | `HTMA-E304` | YES | YES | 2.17 |
| Signal dependency cycle (A <-> B) | `HTMA-E309` | YES | — | 2.56 |
| Missing safeArea on edge-pinned header | `HTMA-E310` | YES | YES | 1.58 |
| Hidden mobile action without movedTo parity | `HTMA-E311` | YES | YES | 1.59 |
| Low WCAG AA text contrast (1.16:1) | `HTMA-E312` | YES | YES | 3.42 |
| Orphan 3+1 grid row on tablet | `HTMA-W406` | YES | YES | 3.8 |
| Tight interactive button gap (< 8px on coarse) | `HTMA-W408` | YES | YES | 2.55 |

### Methodology Note
- Token estimates use a transparent `chars / 4` BPE approximation across HTMA source, compiled semantic HTML+CSS+JS, compact Spatial Tree Digest, and raw 6-viewport Chromium probe JSON dump.
- Screenshot comparison adds a conservative `765 tokens × 3 canonical viewports = 2,295 tokens` budget.
- Notice HTMA compiles *and* audits 6 viewports + 18 sweep widths statically with zero browser launch for the mutation suite.
