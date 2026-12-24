# 01 — Problem Analysis: Why HTML/CSS Fails AI Agents

> **Document:** `plan/01-problem-analysis.md` · **Version:** `v0.1.0-draft`

## 1. The Core Mismatch

HTML was invented in the early 1990s to mark up hyperlinked documents that browsers would *best-effort* reflow on unpredictable screens. CSS was layered on afterward as a global cascading stylesheet engine. Together, they optimize for **graceful forgiveness when humans omit information**—the exact opposite of what AI agents need.

An AI agent operating in source code has a **text/token window**, not a GPU layout engine. When HTML forgives missing constraints, the missing information doesn't disappear—it becomes **hidden runtime state** that the agent can only discover by guessing, writing brittle hacks, launching a headless browser, capturing screenshots, burning vision tokens, and iterating blindly.

## 2. Concrete Failure Modes in HTML + CSS (and Why Frameworks Don't Fix Them)

| # | Failure Mode | What Happens in HTML / CSS / Tailwind | Why AI Agents Struggle | How HTMA Fixes It |
| --- | --- | --- | --- | --- |
| **F1** | **Non-local layout resolution** | Sizing of `<div class="flex-1 min-w-0">` depends on ancestors' `display`, `overflow`, `width`, `flex-basis`, external stylesheets, and CSS specificity. | An agent editing one file cannot compute the node's actual width, height, or wrapping boundary from local context. | Every node carries an explicit local Fit/Scale contract, and parent space allocation is deterministic and DAG-ordered. |
| **F2** | **Hidden box-model quirks** | Margin collapsing, `content-box` vs `border-box`, anonymous block/flex boxes, percentage height resolving to `auto`, `min-width: auto` flex blowout. | Models memorize patterns statistically instead of reasoning over clean axioms; edge cases silently break layouts. | Zero margin collapse, single border-inclusive box model, explicit `gap` and `pad`, no anonymous wrappers. |
| **F3** | **Implicit fit & silent overflow** | When text, tables, or nested cards exceed their container, HTML silently overflows horizontally, clips text, or forces a page-wide horizontal scrollbar. | Zero compile-time signal! Nothing fails until a human or screenshot check notices broken layout on mobile. | Overflow is a typed per-axis policy (`wrap`, `truncate`, `scroll`, `clip`, `reflow`, or `error`). Default `error` turns silent overflow into a compile error. |
| **F4** | **Scattered responsiveness** | Breakpoint overrides live in distant `@media` rules, scattered Tailwind prefixes (`md:col-span-4 lg:flex-row xl:px-8`), or JS hooks (`useMediaQuery`). | Agents cannot verify completeness or detect contradictory rules across `mobile`, `tablet`, and `desktop` in one glance. | Co-located responsive matrix (`@mobile`, `@tablet`, `@desktop`, `@parent`) directly on the node; compiler validates continuity & exhaustiveness across all tiers. |
| **F5** | **No continuous scaling semantics** | Scaling rules are improvised ad-hoc using `clamp()`, `vw`, `fr`, `%`, `aspect-ratio`, and magic numbers (`max-w-[1380px]`). | Hard to verify whether fonts, padding, media, or grid columns scale smoothly between `320px` and `1920px` without awkward jumps or distortion. | First-class scale functions (`fluid`, `proportional`, `stepped`, `reflow`, `density`, `lock`) checked at both canonical viewports and sweep checkpoints. |
| **F6** | **Unbounded / missing state coverage** | Agents design the "happy path" with short mock text (`"Alice"`, `"$42"`) and ignore `loading`, `empty`, `error`, long translated labels, or large numbers. | Real data wraps, expands buttons, pushes footers off-screen, or collapses empty containers. | Components declare explicit `states` and text `sample`/`maxChars` bounds; the solver checks **every state × every viewport**. |
| **F7** | **Blind inter-component coordination** | Sticky header height (`64px` desktop, `56px` mobile, `96px` wrapped!) must be manually echoed into `scroll-padding-top`, sidebar `top`, and main `padding-top`. | Two components (or two agents) duplicate magic constants; when one changes, the other overlaps or drifts. | Explicit typed `shares` layout signals (`header.height`, `sidebar.width`, `nav.mode`) propagate deterministically across the tree. |
| **F8** | **Token-heavy verification loops** | To "check its work", an agent must run a dev server, launch Playwright, dump huge DOM/computed-style JSON or multi-image screenshots across 3 viewports. | Massive latency and token cost; still misses subtle scroll/truncation/touch-target bugs unless explicitly probed. | Fast (`< 50 ms`) static solver outputs a ~200–600-token **Spatial Tree Digest** covering all 3 canonical viewports + sweep extremes, flags, and exact math traces. |
| **F9** | **No safe multi-agent edit boundaries** | Concurrent agents editing HTML/CSS files collide on shared stylesheets, CSS variables, z-index wars (`z-[9999]`), and uncontracted DOM mutations. | Integration breaks silently; agents lack typed spatial budgets (`expects`/`guarantees`) to work in parallel. | Scoped node IDs, exported `.boundary` spatial/signal contracts, declared z-layer bands, and structured AST patch + handoff envelopes. |
| **F10** | **Duplicated syntactic noise** | Closing tags (`</div></div></div>`), repeated utility classes across children, verbose inline SVGs, and boilerplate wrappers burn context window. | More tokens to read/generate, higher probability of mismatched closing tags or dropped wrappers in large edits. | Concise typed blocks, inherited token scopes, reusable layouts, and lossless AST serialization minimize token overhead. |

## 3. Why Existing Alternatives Don't Fully Solve This

| Ecosystem | What It Improves | What Still Falls Short for AI Agents |
| --- | --- | --- |
| **HTML + Tailwind CSS** | Colocates styling on elements, reduces external stylesheet lookups. | Still inherits CSS layout semantics, flex/grid traps, silent overflow, unverified `sm:/md:/lg:` combinations, no solver, no spatial manifest, no inter-component layout contracts. |
| **React / Vue / Svelte / JSX** | Component abstraction and typed JS/TS props. | Markup is still HTML/CSS under the hood; props don't carry spatial fit/scale budgets (`minWidth`, `overflow`, `shares`) or multi-viewport layout proofs. |
| **Flutter / SwiftUI / Jetpack Compose** | Cleaner layout trees (`Row`, `Column`, `Spacer`, `LayoutBuilder`), fewer legacy CSS quirks. | Still lack a language-native **multi-viewport static solver + Spatial Digest**, explicit multi-agent contract envelopes, built-in `mobile`/`tablet`/`desktop` sweep verification, and target-agnostic web compilation with closed-loop browser calibration. |
| **Figma Auto-Layout** | Strong intuitive `hug` / `fill` / `fixed` sizing model. | Proprietary GUI format, weak conditional/state/signal semantics, no text-first multi-agent patch protocol, no typed component events or continuous responsive sweep checks. |
| **HTML-in-JSON / SDUI schemas** | Machine-parseable JSON validation. | Verbose token footprint, usually just mirrors HTML/Flex props without static geometry proofs, cross-viewport invariants, or agent repair patches. |

**Key takeaway:** HTMA deliberately borrows the *best* mental model from **Figma Auto-Layout** (`hug`/`fill`/`fixed` + explicit constraints), **SwiftUI/Flutter** (clean composable flow containers without CSS quirks), **design tokens** (consistent scale/spacing/z-bands), and **TypeScript/Rust compilers** (static proofs, structured diagnostics, typed contracts)—and adds what *none* of them ship natively: **a multi-viewport layout solver, compact Spatial Tree Digests, and a first-class component + multi-agent intercommunication layer**.

## 4. What "Full Extent Information" Means for an Agent

Whenever an AI agent reads or modifies an HTMA node, it should be able to answer **all 10 questions deterministically** without opening a browser:

1. **Exact Box Footprint:** What are `{ x, y, w, h }` at `mobile`, `tablet`, `desktop`, and at the narrowest/widest supported widths?
2. **Sizing Origin (Trace):** *Why* is it that size? (e.g., `fill(1)` of `768 - 32 - 200 = 536 px`, clamped to `max: 640 px`, slack `104 px`.)
3. **Fit & Overflow Behavior:** If real content grows by 30% or wraps to 3 lines, does it `wrap`, `truncate`, `scroll`, `reflow`, or fail compilation?
4. **Scaling Curve:** Between `320px` and `1920px`, does it stay fixed, grow proportionally, fluidly interpolate, step between tiers, or reflow to a different container shape?
5. **Viewport & Capability Rules:** How does it change for `mobile` vs `tablet` vs `desktop`, `portrait` vs `landscape`, `coarse` vs `fine` pointer, and `safeArea` insets?
6. **State Matrix:** How does its geometry shift across `default`, `loading`, `empty`, `error`, `collapsed`, or `expanded`?
7. **Sibling/Parent Coupling:** Which layout metrics does it *depend on* (`header.height`) and which does it *publish* (`sidebar.width`), and what z-layer band does it occupy?
8. **Interaction & Data Ports:** What props/data go in, what typed events go out, and what typed slots accept children (and with what size constraints)?
9. **Ergonomics & Accessibility:** Does it meet minimum touch target sizes, contrast ratios, reading line-length (`ch`), landmark/ARIA roles, and focus order?
10. **Edit Blast Radius:** If I change this node's width, font, or state, which *other* nodes, contracts, or viewports are impacted—and can another agent safely edit sibling subtrees concurrently?
