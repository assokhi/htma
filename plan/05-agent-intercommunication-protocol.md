# 05 — Intercommunication Protocol (Component Layer & Multi-Agent Layer)

> **Document:** `plan/05-agent-intercommunication-protocol.md` · **Version:** `v0.1.0-draft`

When AI agents build responsive UIs, two distinct communication failures occur:
1. **Components cannot tell each other their real spatial or mode changes** (e.g., a header wraps to `92px` on mobile, overlapping a sticky sidebar hardcoded to `top: 64px`).
2. **Multiple AI agents (or an agent + compiler loop) cannot exchange compact, unambiguous spatial state and edit contracts** across `mobile`, `tablet`, and `desktop`.

HTMA solves **both** with explicit, statically typed, schema-validated protocols.

---

## Layer A — Runtime Component-to-Component Intercommunication

### 1. Four Typed Communication Channels

| Channel | Direction | Purpose | Static Verification |
| --- | --- | --- | --- |
| **`props`** | Parent → Child | Typed data & configuration inputs | Type check, required fields, `sample`/`maxChars` stress bounds |
| **`slots`** | Parent → Child | Typed UI child holes with spatial budgets | Checks child fits slot's `fit`, `min..max`, `maxChildren`, and allowed roles |
| **`shares` / `reads`** | Node → Ancestor/Sibling (DAG) | Live computed **layout & mode metrics** (e.g., `topbar.height`, `sidebar.width`, `sidebar.mode`) | Acyclicity check (`HTMA-E309`), type check, range propagation (`min..max` across viewports!) |
| **`emits` / `listens`** | Child ↔ Parent / Bus | Typed interaction events (e.g., `toggle({ open: bool })`, `navigate({ route: string })`) | Payload type check, unused-signal warning (`HTMA-W409`), unreachable-action check |

### 2. Layout Signal Range Propagation (Zero Guessing!)

When component `#topbar` declares:
```htma
shares {
  height: self.h    // resolved: mobile 60px..96px, tablet 64px, desktop 64px
}
```
and sibling `#workspace` declares:
```htma
reads {
  topOffset: topbar.height
}
```
The static solver **propagates the exact resolved interval at every viewport AND every state**:
- At `mobile (390×844)` in `default` state: `topOffset = 60px` → `workspace.h = 844 - 60 - 34(safe) = 750px`.
- At `mobile (390×844)` with `maxChars` wrapped title: `topOffset = 92px` → `workspace.h = 718px`.
- At `desktop (1440×900)`: `topOffset = 64px` → `workspace.h = 836px`.

If `#workspace` overflows in *any* combination, the compiler emits `HTMA-E301` naming **both** publisher `#topbar` and consumer `#workspace`!

At runtime, the tiny `< 5 KB` HTMA bridge backs `shares` with CSS custom properties (`--htma-sig-topbar-height`) updated via a single batched `ResizeObserver` frame when dynamic content changes.

### 3. Responsive Mode Broadcast

Every `split`, `drawer`, or `nav` shell primitive exposes a built-in typed `mode` signal (e.g., `docked | rail | drawer`, `wide | compact`) so child components can adapt cleanly without re-querying raw media breakpoints.

---

## Layer B — Multi-Agent & Agent-Compiler Intercommunication

### 1. Canonical Contract Files (`.htma.contract.json` / `contract` block)

To let multiple agents work in parallel without stepping on each other:
1. An **Architect Agent** defines the root `screen` skeleton + `contract` blocks fixing each region's **spatial budget** across `mobile`, `tablet`, and `desktop`, its `slots`, `shares`/`reads`, `emits`/`listens`, and assigned `layer` band.
2. Each **Builder Agent** owns **one** `component` file implementing its assigned `contract`. It only needs the tiny contract file (often `< 300 tokens`), NOT the entire application source!
3. The **Compiler (`htma check --contracts`)** verifies that every component satisfies its `expects`/`guarantees` envelope across all canonical viewports and sweep points **independently**.
4. Integration merges cleanly because spatial budgets and signal contracts are mathematically disjoint!

```mermaid
sequenceDiagram
    participant Arch as Architect Agent
    participant Comp as HTMA Compiler / Solver
    participant Nav as Nav Builder Agent
    participant Grid as Content Builder Agent
    participant QA as Responsive Verifier / Oracle

    Arch->>Comp: Submit screen skeleton + region contracts
    Comp-->>Arch: Approved budgets (mobile / tablet / desktop)
    par Parallel component authoring
        Arch->>Nav: Envelope: task(SidebarNav contract, budget)
        Arch->>Grid: Envelope: task(MetricsGrid contract, budget)
    end
    Nav->>Comp: Submit SidebarNav.htma (check against contract)
    Comp-->>Nav: Spatial Digest + diagnostics (0 errors)
    Grid->>Comp: Submit MetricsGrid.htma (check against contract)
    Comp-->>Grid: Diagnostic HTMA-W406 + suggested patch
    Grid->>Comp: Apply htma patch (min: 220px -> 260px)
    Comp-->>Grid: Spatial Digest (0 errors, 0 warnings)
    Comp->>QA: Assemble full screen + compile HTML/CSS/TS
    QA-->>Arch: Browser Oracle report (median drift 1.1px, PASS)
```

### 2. Compact Spatial Tree Digest (Agent's "X-Ray Vision")

Instead of returning raw DOM dumps or expensive screenshots on every turn, `htma inspect --digest` emits an ultra-compact (~200–600 tokens) tree summarizing:
- Resolved `{ w × h }` per canonical viewport (`M`, `T`, `D`)
- `fit` modes & `slack` / `overflow` / `truncation` / `wrap lines`
- Active rule (`@mobile`, `@parent < 280`, `@state loading`)
- Signal publications (`↗ height`) and reads (`↙ topbar.height`)
- Diagnostic flags (`!E301`, `~W406`)

See [plan/examples/expected-layout-digest.md](examples/expected-layout-digest.md) for a full concrete example.

### 3. Scoped AST Patching (`htma patch`)

Agents editing large screens should not rewrite entire files (wastes tokens and risks dropping sibling nodes). `htma patch` accepts deterministic JSON operations anchored by stable `#nodeId`:

- `set_prop` — update a property inside base, `@mobile`, `@tablet`, `@desktop`, `@parent`, or `@state`
- `unset_prop` — revert to primitive default / inherited value
- `insert_node` / `remove_node` / `move_node` — structural edit inside a target parent (checking slot rules)
- `wrap_node` — wrap a node in `scroll`, `stack`, `row`, etc. (common fix for overflow!)
- `add_viewport_override` / `add_state_override` — scoped responsive/state repair

Every patch runs through **precondition hash check (`baseAstHash`)** so two concurrent agents editing the same file get an explicit conflict (`HTMA-E108 PATCH_CONFLICT`) rather than silent overwrite!

### 4. Structured Agent Envelopes (`agent-envelope.schema.json`)

Every handoff between agents or between an agent and the HTMA compiler/MCP server wraps its payload in a uniform envelope (full JSON Schema in [schemas/agent-envelope.schema.json](schemas/agent-envelope.schema.json)):

| Envelope `kind` | Sender → Receiver | Key Payload |
| --- | --- | --- |
| `contract.assign` | Architect → Builder | Target `componentId`, `contractRef`, viewport budgets (`mobile`, `tablet`, `desktop`), owned `#ids`, forbidden `layers` |
| `patch.propose` | Builder / Auto-Fix → Compiler | `baseAstHash`, ordered patch ops, `rationale`, expected diagnostic resolution |
| `verify.report` | Compiler / Oracle → Agent | `status` (`pass \| warn \| fail`), `digest`, `diagnostics[]`, `driftSummary?`, `viewportCoverage` |
| `negotiate.budget` | Builder → Architect | Requested space/height/layer delta (e.g., `"Sidebar rail needs 76px on tablet, current contract max is 72px"`), affected viewports, fallback option |
| `escalate.conflict` | Compiler → Orchestrator | Colliding `nodeId`s / signal cycle / contract breach across viewports, candidate merge resolutions |

### 5. Compiler Tool Interface (CLI + MCP / JSON-RPC)

To make HTMA natively callable by *any* modern AI agent framework, Phase 4 exposes the exact same compiler operations via CLI **and** an MCP-compatible stdio JSON-RPC server:

- `htma.check(path | source, options)` → diagnostics + summary
- `htma.digest(path, viewports?, state?)` → compact Spatial Tree Digest
- `htma.explain(path, nodeId, viewport)` → exact step-by-step math trace for *why* that node got `{ x, y, w, h }`
- `htma.blast_radius(path, patchOps)` → lists every node, contract, signal, and viewport affected by a proposed edit **before applying it**
- `htma.patch(path, baseAstHash, ops, dryRun?)` → safe atomic AST edit + re-solve diff
- `htma.contracts(path)` → extracts exported interface contracts for subagent fan-out
- `htma.verify_browser(path, viewports?)` → runs Playwright calibration oracle and returns `HTMA-D5xx` drift report
