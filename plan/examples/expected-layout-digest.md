# Worked Example — Compiler Spatial Digest, Diagnostic & Agent Envelope

> Illustrates the exact compact machine-readable outputs the HTMA Phase 2/4 compiler produces for [dashboard-shell.htma](dashboard-shell.htma).

---

## 1. Compact Spatial Tree Digest (`htma digest dashboard-shell.htma`)

Total size: **~290 tokens** (replaces ~10,000+ tokens of raw DOM + CSS dumps or 3 multi-viewport screenshots!).

```text
HTMA DIGEST  screen=DashboardShell  state=default/sample  ast=sha256:9f3c2a1b
PROFILES: M=390x844(coarse,safeT47B34)  T=768x1024(coarse,safeT24B20)  D=1440x900(fine)
STATUS: 0 errors, 1 warning (~W406), sweep=18 widths [320..1920] PASS

#app_shell (split:x)        M:390x844[drawer]   T:768x1024[rail]     D:1440x900[docked]
├─ #sidebar (nav,drawer)    M:hidden(drawer)    T:72x1024[fix]       D:280x900[fix]     ↗width,mode
└─ #main_col (stack)        M:390x844[fill]     T:696x1024[fill]     D:1160x900[fill]
   ├─ #topbar (header)      M:390x103[padT47]   T:696x80[padT24]     D:1160x66[pad12]   ↗height
   │  ├─ #menu_btn (btn)    M:44x44[ok]         T:hidden→#sidebar    D:hidden→#sidebar
   │  ├─ #page_title (h1)   M:246x28[1L,sl138]  T:600x33[1L]         D:1048x42[1L]      ~stress:M 2L→#topbar=115
   │  └─ #refresh_btn (btn) M:44x44[ok]         T:44x44[ok]          D:36x36[ok]
   └─ #workspace_scroll(y)  M:390x741[↙103]     T:696x944[↙80]       D:1160x834[↙66]    scroll=auto
      └─ #workspace (stack) M:in358 pad16/B34   T:in664 pad16/B20    D:in1096 pad32
         ├─ #kpi_grid(auto) M:1c×358(4r)        T:3c×211(3+1!)~W406  D:4c×262(1r)
         │  └─ StatCard×4   M:358x83            T:211x108[@p<220→stk]D:262x93
         └─ #revenue_chart  M:358x201[16:9]     T:664x374[16:9]      D:1096x617[16:9]

STRESS SUMMARY (maxChars / mobile.land / tablet.land / desktop.wide):
  #topbar (M,maxChars=24): 2L wrap -> h=115px (+12px); #workspace_scroll adjusts -> h=729px (no overflow)
  #refresh_btn (tablet.land 1024x768 coarse): @fine inactive -> stays 44x44 PASS
```

Notice what an agent immediately sees in **one glance**:
1. Exact boxes across `mobile`, `tablet`, and `desktop`.
2. Signal coupling (`#topbar ↗height` → `#workspace_scroll ↙103/80/66`), including how `maxChars=24` wrapping shifts `#workspace_scroll` height from `741px` to `729px` with zero overlap!
3. That `@parent < 220px` automatically triggered inside `StatCard` on `tablet` (`179px` inner card width → stacked metrics, height `108px` instead of `87px`!).
4. The exact orphan row warning (`~W406`) on `tablet` (`3+1` cards!).

---

## 2. Sample Diagnostic (`HTMA-W406`) with Exact Repair Patch

```json
{
  "code": "HTMA-W406",
  "severity": "warning",
  "name": "ORPHAN_GRID_ROW",
  "nodeId": "kpi_grid",
  "viewports": ["tablet"],
  "state": "default",
  "sourceSpan": {
    "file": "dashboard-shell.htma",
    "startLine": 265,
    "startCol": 11,
    "endLine": 281,
    "endCol": 12
  },
  "message": "Grid #kpi_grid renders 4 items across 3 columns on tablet (664px inner width), leaving an imbalanced final row (3+1).",
  "math": {
    "availablePx": 664,
    "gapPx": 16,
    "minTrackPx": 210,
    "resolvedColumns": 3,
    "itemCount": 4,
    "resolvedTrackWidthsPx": [211, 211, 210],
    "rows": [3, 1]
  },
  "impactedNodes": ["kpi_grid", "kpis", "workspace"],
  "fixes": [
    {
      "id": "fix-balance-grid-min-240",
      "title": "Raise auto-fit minimum track width from 210px to 240px for balanced 1c / 2x2 / 4x1 layouts",
      "confidence": "exact",
      "sideEffects": [
        "tablet #kpi_grid changes from 3 cols (211px) to 2 cols (324px)",
        "tablet StatCard exits @parent < 220px stack mode (height 108px -> 87px)",
        "desktop #kpi_grid remains 4 cols (262px); mobile remains 1 col (358px)"
      ],
      "ops": [
        {
          "op": "set_prop",
          "nodeId": "kpi_grid",
          "scope": "base",
          "key": "cols",
          "value": "auto-fit(min: 240px, max: 1fr)"
        }
      ]
    }
  ]
}
```

---

## 3. Sample Multi-Agent Coordination Envelope (`contract.assign`)

```json
{
  "envelopeVersion": "0.1.0",
  "id": "env-00142",
  "kind": "contract.assign",
  "timestamp": "2026-12-22T09:00:00Z",
  "sender": { "agentId": "architect-01", "role": "architect" },
  "recipient": { "agentId": "builder-nav-02", "role": "builder" },
  "correlationId": "dashboard-shell-v1",
  "payload": {
    "contractRef": "app.dashboard#SidebarContract",
    "ownedNodeIds": ["sidebar"],
    "allowedLayers": ["drawer"],
    "viewportBudgets": {
      "mobile": { "mode": "drawer", "widthPx": [0, 280], "minTouchPx": 44, "safeAreaRequired": true },
      "tablet": { "mode": "rail", "widthPx": [72, 72], "minTouchPx": 44, "safeAreaRequired": true },
      "desktop": { "mode": "docked", "widthPx": [280, 280], "minTouchPx": 24, "safeAreaRequired": false }
    },
    "requiredSignals": {
      "shares": ["width", "mode"],
      "emits": ["navigate", "closeDrawer"]
    },
    "baseAstHash": "sha256:9f3c2a1b"
  }
}
```
