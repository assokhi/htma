# 00 — Master Roadmap

> **Document:** `plan/00-master-roadmap.md` · **Version:** `v0.1.0-draft` · **Last updated:** 2026-12-22

## 1. Executive Summary & Core Thesis

HTML and CSS were designed for human authors and forgiving document rendering, not for AI agents that need to **prove** how a user interface fits, scales, and coordinates before shipping it. When an AI agent writes or edits HTML/CSS/Tailwind today, it is effectively flying blind: it cannot tell from the source alone whether a label will wrap, whether a toolbar will overflow at `390px`, how a sidebar collapse propagates to siblings, or how a component transitions between `mobile`, `tablet`, and `desktop`.

**HTMA's core thesis:**

> If a UI language eliminates implicit global layout side effects, elevates **fit**, **scale**, **viewport behavior**, **state variants**, and **inter-component contracts** to first-class statically typed syntax, and ships with a deterministic multi-viewport layout solver that emits compact machine-readable spatial manifests and exact repair patches, then AI agents can author, verify, and collaborate on responsive UIs with **dramatically fewer tokens, fewer render-retry loops, and zero silent layout breakage**.

## 2. Design Pillars

1. **Zero Hidden Layout Magic:** No margin collapse, no ambiguous `box-sizing`, no global cascade leakage, no implicit stacking contexts, no silent overflow. Every pixel allocation has an auditable rule trace.
2. **First-Class Fit & Scale Algebra:** Every node declares *how it sizes* (`hug`, `fill`, `fixed`, `ratio`, `clamp`, `viewport`) on both axes, *what happens when content exceeds bounds* (`wrap`, `truncate`, `scroll`, `clip`, `reflow`, or compile-time `error`), and *how it scales* continuously across widths and discretely across viewport tiers.
3. **Co-Located Viewport Matrix:** `mobile`, `tablet`, and `desktop` (plus orthogonal `orientation` and `pointer` capability axes and container triggers) live right on the component/node where they apply—never scattered across distant `@media` blocks.
4. **Full Information Density per Token:** A compact declarative surface syntax (with a lossless 1:1 canonical JSON AST) paired with a compiler-generated **Spatial Tree Digest** (~200–600 tokens per screen) gives agents total geometric visibility without dumping raw DOM trees or high-cost screenshots.
5. **Two-Layer Intercommunication:**
   - **Runtime UI intercommunication:** Explicit typed `emits`, `listens`, `slots`, and `shares` (live layout metrics such as `header.height` or `sidebar.width`) connecting components and viewport modes.
   - **Agent-to-agent & agent-to-compiler intercommunication:** Boundary contracts, stable node IDs, scoped AST patches, structured diagnostics with patch candidates, and typed coordination envelopes so multiple agents can build and verify regions across all three viewport standards concurrently.
6. **Practical Adoption via Compilation:** HTMA compiles downward to standards-compliant semantic HTML5, deterministic scoped CSS, and a tiny (`< 5 KB` gzip) TypeScript runtime—verified against real Chromium via a closed-loop calibration oracle.

## 3. Non-Goals (For `v0.1`–`v1.0`)

To keep scope disciplined and ship something real:

- **Not replacing browser engines.** HTMA targets the web first by compiling to HTML/CSS/TS rather than building a custom GPU rasterizer.
- **Not a general-purpose programming language.** Business logic, network fetching, and complex algorithms stay in host TypeScript/JS modules bound via typed ports.
- **Not a 3D / WebGL / game-canvas language.** Canvas/SVG regions are modeled as opaque `surface` nodes with explicit aspect ratios and fit/scale contracts.
- **Not supporting arbitrary legacy CSS escape hatches inside core layout nodes.** Escape hatches are isolated inside explicit `unsafe-host` islands with manually declared spatial bounds so they cannot corrupt static proofs elsewhere.
- **Not pursuing full design-tool visual parity before proving solver accuracy.** Typography metrics, multi-viewport correctness, and agent productivity come first.

## 4. Phased Roadmap

```mermaid
flowchart LR
    P0["Phase 0: Spec & Schemas (Weeks 1-2)"]
    P1["Phase 1: Parser, AST & IR (Weeks 3-5)"]
    P2["Phase 2: Layout Solver & Digests (Weeks 6-9)"]
    P3["Phase 3: Web Emitter & Browser Oracle (Weeks 10-13)"]
    P4["Phase 4: Intercomm & Multi-Agent Tools (Weeks 14-17)"]
    P5["Phase 5: Benchmarks, Optimization & v1.0 (Weeks 18-22)"]
    P0 --> P1 --> P2 --> P3 --> P4 --> P5
```

| Phase | Goal | Key Deliverables | Exit Criteria |
| --- | --- | --- | --- |
| **Phase 0 — Spec Freeze** | Finalize grammar, fit/scale math, viewport profiles, and JSON schemas | Frozen `v0.1` grammar, finalized schemas, 10+ golden `.htma` sample screens | Zero spec contradictions; all sample screens hand-traced across `mobile`, `tablet`, `desktop` |
| **Phase 1 — Frontend & IR** | Parse `.htma` and canonical JSON AST into normalized, type-checked IR | Lexer, parser, formatter, AST↔JSON lossless round-trip, token & unit checker, CLI `htma check` | 100% pass on syntax/type tests; byte-identical format idempotency |
| **Phase 2 — Solver & Spatial Outputs** | Solve geometry statically across viewports, sweeps, orientations, and states | Intrinsic sizing estimator, constraint/flow solver, layout manifest emitter, Spatial Tree Digest, `HTMA-E3xx/W4xx` diagnostics + patch hints | `< 50 ms` solve for a 200-node tree across all 3 canonical viewports + sweep points |
| **Phase 3 — Web Target & Oracle** | Compile to HTML/CSS/TS and measure parity against real Chromium | Semantic HTML5 + deterministic CSS emitter, `< 5 KB` signal runtime, Playwright calibration oracle, `HTMA-D5xx` drift detector | Median box-size drift `≤ 2 px` (width/height) and overflow prediction recall `≥ 95%` on corpus |
| **Phase 4 — Agent Intercomm & Tooling** | Enable safe multi-agent collaboration and structured repair loops | `htma patch`, contract extractor/checker (`boundary`), agent envelope validator, MCP server / JSON-RPC tool interface | Two simulated agents build coupled components in parallel from contracts with zero layout conflicts on merge |
| **Phase 5 — Benchmarks & `v1.0`** | Prove agent efficiency empirically and harden for real use | Quantitative benchmark suite (HTMA vs HTML+Tailwind vs React+CSS), docs, VS Code syntax highlighter, optional Rust/WASM solver plan | Measurably fewer tokens, fewer repair iterations, and higher first-pass zero-overflow rate on benchmark tasks |

Detailed task breakdowns live in [09-implementation-plan.md](09-implementation-plan.md).

## 5. Key Success Metrics (North Stars)

| Metric | Target (`v1.0`) | Why It Matters |
| --- | --- | --- |
| **Overflow prediction recall** | `≥ 95%` (vs real Chromium) | Agents must trust static diagnostics before rendering |
| **Median geometry prediction error** | `≤ 2 px` (box w/h after font calibration) | Proves HTMA tells agents true spatial extent |
| **Token efficiency (author + verify loop)** | `≥ 35%` fewer total tokens than HTML+Tailwind+Playwright-DOM/screenshot loop | Directly solves HTML's inefficiency for agents |
| **First-pass responsive pass rate** | `≥ 90%` zero `HTMA-E3xx` defects across `mobile`, `tablet`, `desktop` | Eliminates hidden breakage on non-primary viewports |
| **Average repair turns to green** | `≤ 1.5` turns with patch hints (vs baseline HTML/CSS) | Shows diagnostic quality and deterministic fixes |
| **Multi-viewport compile latency** | `< 50 ms` (200 nodes), `< 250 ms` (1,000 nodes) | Fast enough to run inside every agent tool call |

## 6. Top Risks & Mitigations

| Risk | Severity | Mitigation |
| --- | --- | --- |
| **Font/text-metric divergence** between static solver and real OS/browser rendering | High | Ship conservative default width tables + safety margins, plus Phase 3 Playwright calibration oracle that learns real font metrics and emits `HTMA-D501` drift errors |
| **Inventing a "leaky abstraction" over CSS** that outputs brittle CSS | High | Restrict HTMA `v0.1` layout primitives to structures that map 1:1 to deterministic CSS Grid, Flexbox, `container` queries, and explicit sizing—reject anything unprovable |
| **Syntax rejected by LLMs** due to zero pretraining exposure | High | Keep surface syntax concise and intuitive (CSS/SwiftUI/QML familiarity), provide a lossless JSON AST for structured tool-calling, publish a tiny (~2k-token) agent cheat sheet, and test empirically in Phase 5 |
| **Constraint solver ambiguity or slowness** on deep/cyclic trees | Medium | Enforce DAG-ordered flow + acyclic shared layout signals; forbid cyclic intrinsic dependencies (`HTMA-E309`); reserve Cassowary-style constraints only for bounded local sibling relations |
| **Over-engineering multi-agent protocol** before single-agent editing works | Medium | Keep Phase 4 envelopes thin and JSON-Schema-validated; prove single-agent solve→patch→verify in Phases 1–3 first |
| **Accessibility gaps** from custom primitives | Medium | Bake semantic `role` and landmark requirements into component primitives (`nav`, `header`, `main`, `button`, `dialog`, etc.) and verify touch target + contrast + heading hierarchy statically |

## 7. Open Decisions to Confirm Before Phase 1

1. **Final project & extension name:** Keep working name `HTMA` (`.htma`), or rename before publishing schemas/docs?
2. **Surface syntax preference:** Brace-delimited DSL (recommended in [02-language-spec.md](02-language-spec.md)) vs strictly indented DSL vs pure JSON AST?
3. **Default overflow policy:** Hard compile error `overflow: error` (recommended for maximum agent safety) vs warning-only by default for rapid prototyping (with `--strict` flag)?
4. **Canonical viewport customization:** Keep exact defaults `mobile: 390×844`, `tablet: 768×1024`, `desktop: 1440×900` (with non-overlapping tiers `0–639`, `640–1023`, `1024+`), or align with a specific design system (e.g., Tailwind/Bootstrap/Material breakpoints)?
5. **Implementation language for Phases 1–4:** TypeScript/Node.js ≥ 22 (recommended for ecosystem velocity & Playwright oracle parity) vs Rust from day one?
6. **First non-web target priority (post-`v1.0`):** React/Next.js component wrapper first, or native mobile (Flutter / SwiftUI / Compose)?
