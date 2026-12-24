# 09 — Implementation Plan (Phases 0–5)

> **Document:** `plan/09-implementation-plan.md` · **Version:** `v0.1.0-draft`

## 1. Recommended Tech Stack

| Component | Recommended Choice | Rationale |
| --- | --- | --- |
| **Core compiler, solver, CLI, MCP server** | **TypeScript (Node.js ≥ 22)** | Fastest iteration for Phases 0–4, native JSON Schema tooling, seamless Playwright integration, direct Web target alignment |
| **Package manager & monorepo** | `pnpm` workspaces | Clean boundary between `parser`, `ir`, `solver`, `emitter-web`, `runtime`, `oracle`, and `cli` |
| **JSON Schema validation** | `ajv` (Draft 2020-12) | Fast runtime validation for `.htma.ast.json`, manifests, diagnostics, and agent envelopes |
| **Parser** | Hand-written recursive-descent parser + lexer | Superior error recovery, exact source spans, zero parser-generator quirks |
| **Browser oracle** | Playwright (Chromium primary; WebKit optional) | Exact rendered geometry measurement + font metric calibration |
| **Testing & fuzzing** | `vitest` + `fast-check` | Fast unit/snapshot/property testing |
| **Future optimization (Phase 5+)** | Optional Rust/WASM port of `packages/solver` | Only if profiling shows `> 250 ms` on `1,000+` node screens |

## 2. Proposed Source Repository Layout (When Phase 1 Begins)

```text
htma/
├── plan/                         # (Current folder — living design & spec docs)
├── docs/                         # Generated CLI ref + ~2k-token LLM cheat sheet
├── packages/
│   ├── spec/                     # Canonical JSON schemas, viewport profiles, token stdlib, error registry
│   ├── ast/                      # AST TypeScript types, formatter, lossless AST <-> JSON codec
│   ├── parser/                   # Lexer, recursive-descent parser, error recovery
│   ├── ir/                       # Module resolver, type/unit/token checker, normalizer, signal DAG builder
│   ├── text-metrics/             # Bundled glyph width tables, conservative/i18n inflation, fontmetrics loader
│   ├── solver/                   # Multi-viewport box/flow/grid/split/overlay solver, fluid checks, Spatial Digest
│   ├── diagnostics/              # HTMA-E/W/D builders, dry-run verified auto-fix patch generator
│   ├── patch/                    # Scoped AST patcher (baseAstHash concurrency guard, blast-radius analyzer)
│   ├── emitter-web/              # Semantic HTML5 + @layer CSS + typed TS output generator
│   ├── runtime/                  # < 5 KB gzip bridge (ResizeObserver signals, event bus, dev probe)
│   ├── oracle/                   # Playwright runner, HTMA-D5xx drift comparator, font calibrator
│   ├── cli/                      # `htma` CLI + MCP stdio JSON-RPC server
│   └── benchmarks/               # Phase 5 HTMA vs HTML+Tailwind vs React+CSS harness
├── fixtures/                     # 50+ golden .htma screens + expected manifests/digests
└── htma.config.json
```

## 3. Detailed Phase-by-Phase Backlog

### Phase 0 — Spec Freeze & Golden Corpus (Weeks 1–2)

- [ ] Confirm open decisions in [00-master-roadmap.md](00-master-roadmap.md#7-open-decisions-to-confirm-before-phase-1) (name, syntax, overflow default, breakpoints, stack).
- [ ] Expand `plan/schemas/` to include `ast.schema.json` and `contract.schema.json`.
- [ ] Author 10 diverse golden `.htma` screens (dashboard, pricing, auth, product detail, settings, inbox split, navbar, modal wizard, chip flow, card grid library).
- [ ] Hand-trace expected `{ x, y, w, h }` at `mobile`, `tablet`, `desktop`, `mobile.land`, and `tablet.land` for 3 anchor screens.
- [ ] Freeze `v0.1` EBNF grammar and `HTMA-E/W/D` code registry.

**Exit Gate:** Zero contradictions between grammar, fit/scale math, schemas, and golden screens.

### Phase 1 — Frontend, Formatter, Type Checker & Normalized IR (Weeks 3–5)

- [ ] Initialize `pnpm` monorepo (`spec`, `ast`, `parser`, `ir`, `cli`).
- [ ] Implement lexer + recursive-descent parser with error recovery (`E101`, `E103`–`E105`).
- [ ] Implement canonical formatter and lossless `.htma` ↔ `.htma.ast.json` codec.
- [ ] Implement token/unit/color/layer resolver (`E201`–`E205`, `E210`–`E211`).
- [ ] Implement Normalizer + explicit default expander + signal/event DAG builder + cycle detector (`E309`).
- [ ] Ship `htma fmt` and `htma check --syntax-only`.

**Exit Gate:** `parse(format(ast)) ≡ ast` on all fixtures; 100% unit tests passing for parser/types/DAG.

### Phase 2 — Multi-Viewport Layout Solver, Spatial Digest & Diagnostics (Weeks 6–9)

- [ ] Implement `packages/text-metrics` (bundled Inter/system-ui/monospace advance tables, `--conservative`, `--i18n-expand`).
- [ ] Implement stdlib viewport profiles + boundary-injected sweep generator (`mobile`, `tablet`, `desktop`, `mobile.land`, `tablet.land`, `desktop.sm`, `desktop.laptop`, `desktop.wide`).
- [ ] Implement two-phase deterministic solvers for `stack`, `row` (incl. `wrap`), `grid` (incl. `auto-fit`), `split`, `flow`, `overlay`, `scroll`.
- [ ] Implement water-filling `fill(w, min..max)` allocator, largest-remainder rounding, and analytical `fluid(...)` bounds checker.
- [ ] Implement `shares`/`reads` interval propagation across states × viewports × `sample`/`maxChars`/`maxCount`.
- [ ] Implement `HTMA-E301`–`E312` and `HTMA-W401`–`W410` static checks (incl. WCAG contrast, touch targets, safe-area, action parity, orphan grid rows).
- [ ] Implement `layout-manifest.json` emitter + ultra-compact Spatial Tree Digest (`htma digest`) + `htma explain <nodeId> <viewport>`.
- [ ] Implement dry-run-verified repair patch candidate generator.
- [ ] Add `fast-check` property tests over random valid layout trees.

**Exit Gate:** `< 50 ms` solve for a 200-node screen across all canonical viewports + sweep + states; all 50+ conformance fixtures green.

### Phase 3 — Web Target Emitter, Runtime Bridge & Browser Oracle (Weeks 10–13)

- [ ] Implement `packages/emitter-web`: semantic HTML5, `@layer`-ordered deterministic CSS, `@media` + `@container` queries, safe-area `env(...)`, typed TS component exports.
- [ ] Implement `packages/runtime` (`< 5 KB` gzip): typed signal/event bus, batched `ResizeObserver` metric sync, tree-shaken dev `__HTMA_PROBE__()`.
- [ ] Implement `packages/oracle`: Playwright harness running all 11 profiles, `HTMA-D501`–`D505` comparator, and `htma calibrate-fonts` generating `.htma.fontmetrics.json`.
- [ ] Run full parity sweep across 50+ fixtures + 15 realistic screens; minimize any `D503`/`D504` mismatch into permanent regression tests.

**Exit Gate:** Calibrated median box error `≤ 2 px`, p95 `≤ 5 px`, overflow recall `≥ 95%`, runtime `< 5 KB` gzip.

### Phase 4 — Intercommunication, Scoped Patching & MCP Server (Weeks 14–17)

- [ ] Implement `packages/patch`: atomic `htma patch` with `baseAstHash` concurrency guard (`E108`), `htma blast-radius`, and contract-scoped dry-runs.
- [ ] Implement `htma contracts` extractor and independent component-vs-contract verifier (`E307`).
- [ ] Implement `agent-envelope.schema.json` validator and helper CLI commands for `contract.assign`, `patch.propose`, `verify.report`, `negotiate.budget`, `escalate.conflict`.
- [ ] Expose MCP-compatible stdio JSON-RPC server in `packages/cli` (`htma mcp`) with tools: `htma.check`, `htma.digest`, `htma.explain`, `htma.blast_radius`, `htma.patch`, `htma.contracts`, `htma.verify_browser`.
- [ ] Execute simulated multi-agent parallel authoring tests (Architect + 2 Builders + Oracle).

**Exit Gate:** Two simulated agents implement coupled components strictly from contracts and integrate cleanly with zero layout conflicts across `mobile`, `tablet`, and `desktop`.

### Phase 5 — Benchmarks, Developer Experience & `v1.0` Release (Weeks 18–22)

- [ ] Write ~2k-token `docs/agent-cheatsheet.md` and `docs/getting-started.md`.
- [ ] Run the 12-task quantitative benchmark suite ([08-testing-benchmarks-and-validation.md](08-testing-benchmarks-and-validation.md#3-quantitative-ai-agent-benchmark-design-phase-5-proof)): HTMA vs HTML+Tailwind vs React+CSS.
- [ ] Adjust grammar ergonomics, diagnostics, or JSON-AST authoring defaults based on empirical failure data.
- [ ] Build lightweight VS Code extension (TextMate grammar + LSP diagnostics/hover showing `M | T | D` computed dimensions inline!).
- [ ] Profile solver at 1,000 and 5,000 nodes; decide whether to execute Rust/WASM port of `packages/solver`.
- [ ] Tag `v1.0.0`.

**Exit Gate:** All north-star targets in [00-master-roadmap.md](00-master-roadmap.md#5-key-success-metrics-north-stars) met or explicitly revised with benchmark evidence.

## 4. Critical Path & Parallelizable Workstreams

```mermaid
flowchart TD
    S0["Phase 0: Spec Freeze"] --> P1["Phase 1: Parser & IR"]
    P1 --> P2["Phase 2: Layout Solver & Digests"]
    P1 --> P3a["Phase 3a: Web Emitter & Runtime (stub IR)"]
    P2 --> P3b["Phase 3b: Browser Oracle & Font Calibration"]
    P3a --> P3b
    P2 --> P4["Phase 4: Patching, Contracts & MCP Server"]
    P3b --> P5["Phase 5: Agent Benchmarks & v1.0"]
    P4 --> P5
```

- `emitter-web` and `runtime` can begin as soon as Phase 1 freezes the IR types—in parallel with Phase 2 solver development.
- `packages/patch` and MCP server scaffolding can begin as soon as Phase 2 diagnostics stabilize.
