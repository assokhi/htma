# Adoption plan: from HTMA to a tool people use

Written 2026-12-24. Star and download counts are from that day.

## 1. Decision

**Stop pitching HTMA as a language. Build a small tool that finds a CSS fix for a broken responsive layout and proves it in a real browser before handing it over.**

One-line pitch: *"Other tools tell your agent the layout is broken. This one hands it a fix already tested at every width."*

This is a bet, not a certainty. A prototype works (section 3), but nobody has yet shown that it helps an agent more than existing tools do. Gate 2 tests that before you invest in a launch.

## 2. What I checked

| Claim | Result |
|---|---|
| HTMA solver matches Chromium | **Holds** on your 8 pages. Rerun: 0px median. p95 width error is 3px with your calibration file, 7px without it. |
| "87.8% token savings" | **Misleading; since removed.** It compared HTMA source with HTMA's own compiled output plus a DOM dump. In your NovaStore comparison, v0.1 source was about 3.5% smaller than plain HTML/CSS/JS. |
| v0.2 "proofs" | **False; since removed.** 8 of 10 checks in `buildAppProof` were hardcoded `PASS`. A long brand name pushed the cart button off-screen and still scored 10/10. |
| "Nobody checks layouts for agents" | **False.** See below. This also overturns my earlier advice to sell a checker. |
| The name HTMA is free | **No.** `htma` is taken on npm, and another project (`@fed1/dothtma`) already uses `.htma` files. |

### Who is already there

| Project | Traction | What it does | Tests the fix itself? |
|---|---|---|---|
| [renderlint](https://github.com/ngocanhnckh/renderlint) | 805 stars, 242 forks, created 2026-10-25 | 69 rules, width sweep, longer-text stress, Claude Code hook, CI, Vite, Storybook | Gives fix hints and reports fixed/new findings after a rerun. I found no fix search in its README, rules, results, agent docs or changelog. |
| [ViewProbe](https://github.com/Umang-sudo-su/ViewProbe) | 1 star, last push 2026-11-22 | Layout checks over MCP | Suggests patches, including `overflow-x: hidden`, which can hide the bug. Its README also says it verifies fixes; **inspect this one first.** |
| [Cornea](https://github.com/AbduljabbarBXR/cornea), [agent-eyes](https://github.com/oljodev/mcp-agent-eyes), [ViewportIQ](https://github.com/Opitien/Viewport-iq), [playwright-layout-inspector](https://github.com/spelech/playwright-layout-inspector) | 0-1 stars each | Overflow, overlap and tap-target checks | agent-eyes checks a fix you made; none documents a search |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp), [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) | 41k / 64k stars | General browser control | No |

Two lessons. Demand is real: renderlint got 805 stars in two months. Features alone don't bring users: several similar tools have 0 or 1.

### Research behind the idea

- [ReDeFix](https://arxiv.org/abs/2511.00678) repaired 38 of 43 real layout failures (88%) using an LLM plus Stack Overflow. The LLM without retrieval managed 60%.
- [Layout DR](https://eprints.whiterose.ac.uk/id/eprint/230094) reports a suitable fix for all 55 failures it tried, without an LLM.

So automatic repair is feasible. I found no widely used developer tool built on it.

## 3. The prototype

Code, raw results and screenshots are in [proof-spike/](proof-spike/).

**How it works:** load the page in Chromium, find layout failures at 8 widths, try 18 kinds of CSS change on the failing element and its parents, and reject any change that causes a new failure. Then test the winner at **9 widths the search never saw**. No LLM.

**Test pages:** renderlint's own MIT-licensed fixtures, so I didn't write the bugs. I tuned on 4 pages and excluded them below. Of 74 other non-clean pages, my rules found layout failures on 14; most of the rest test unrelated things such as contrast or loading. 13 of the 14 fail at the unseen widths.

| At the 9 unseen widths | Before | Usual CSS advice, unchecked | Searched and proven |
|---|---:|---:|---:|
| Pages fully fixed (of 13) | - | 3 | **9** |
| Failures remaining | 190 | 145 | **77** |
| New failures introduced | - | 34 | **0** |

"Usual CSS advice" means `max-width:100%; min-width:0; overflow-wrap:break-word` on each reported element. It is a simple baseline, **not** a stand-in for a good coding agent.

Median search time was 38ms per page, excluding page load. The slowest page hit its 5-second limit.

**What it got wrong:**
- **Blind spots.** In `negative-margin.html` a button sticks out of its card. My rules missed it, so the "fixed" page still looks broken. In `text-clipped.html` one label is still cut off.
- **Ugly but valid.** In `elementor.html` a long German word now fits, but breaks at bad points.
- **False alarms.** 6 of 29 clean pages were flagged. One was a page meant to be ignored.
- **Larger pages.** The demo page only went from 77 failures to 65 before time ran out. It accounts for most of the 77 remaining.
- **Small sample.** These are small test pages, not production apps, and the same rules both found and judged the failures.

**Conclusion:** the search works. The detector is the weak part, and renderlint already has a better one. Don't rebuild it.

## 4. The product: widthproof

One command and one MCP tool:

```
npx widthproof http://localhost:3000

FIXED  .nav overflows at 320-599px
  cause   flex row cannot wrap
  patch   @media (max-width:599px) { .nav { flex-wrap: wrap } }
  proof   17 widths, 0 failures left, 0 new
NO SAFE FIX  .org-chart overflows at 320-480px
  tried 212 changes, none passed. Needs a design decision.
```

Rules that make it trustworthy:
1. **Never print PASS for something that wasn't measured.**
2. **Never hide content to pass.** No `overflow: hidden`, no smaller text, no removed elements.
3. **Say "no safe fix" plainly.** That answer is useful too.
4. **Say exactly what was tested:** widths, text lengths, browser.
5. **Suggest, don't edit.** The agent or developer puts the change in the source.

Leave out of version 1: a language, a studio, themes, a score, a dashboard, accounts, any LLM call.

### What happens to the current code

| Keep and adapt | Archive on a branch |
|---|---|
| `oracle.mjs`: Chromium launcher. Add macOS paths, remove `--no-sandbox`. | `v2-compiler`, `studio`, `variants`, `templates`, `ai-bridge`: 6,103 lines, about 53% of `htma/` |
| MCP server code in `cli.mjs` | Parser, solver, emitter, patcher: good work, but they only understand `.htma` |
| `spec-profiles.mjs`: device sizes | The 86-90% token claims and the hardcoded proofs |

## 5. Steps and gates

Each gate has a stop condition. Take them seriously; they protect your time.

### Step 0: Clean up
- [x] Commit everything as it is.
- [x] Tag it `htma-language-archive`.
- [x] Remove the misleading claims from the README, reports and compiler.
- [x] Pick a new name: **widthproof**. Free on npm, GitHub, `.com` and `.dev` on 2026-12-24. Not reserved yet.
- [ ] Search the USPTO and EUIPO trademark databases for "widthproof".

### Step 1: Talk to users
- [ ] Find 10 people who build UI with Claude Code, Cursor or similar.
- [ ] Ask: "Show me the last layout bug your agent shipped. How did you fix it?" Don't pitch.
- [ ] Try renderlint and ViewProbe on your own project. Note where the fix step hurts.

**Gate 1:** at least 4 of 10 describe *fixing* as painful, not just *finding*. If finding is the pain, contribute to renderlint instead.

### Step 2: Prove it helps agents
- [ ] Take 20 real pages with layout bugs: older commits of open-source sites, using merged layout-fix PRs. renderlint's README links to many.
- [ ] Use renderlint for detection. Feed its findings to the search.
- [ ] Run the same agent and model three ways, 3 times each: (A) agent alone, (B) agent + renderlint, (C) agent + renderlint + proven fixes.
- [ ] Measure bugs left, new bugs, tokens and time. Have a person judge screenshots without knowing which setup made them.
- [ ] Publish everything, including failures. That is 180 agent runs, so price a 3-page trial first.

**Gate 2, the important one:** C must beat B by either 30% fewer tokens or half as many new bugs, with equal or better human ratings. renderlint reports that agents using it already reach 0 errors on their own, so C may not win. **If it doesn't, stop.** Publish the result and offer the engine to renderlint.

### Step 3: Build version 1
- [ ] Map each fix to a real selector and source file. The prototype uses temporary IDs, so its patches can't be pasted yet.
- [ ] Output Tailwind classes as well as CSS. `flex-wrap: wrap` becomes `flex-wrap`.
- [ ] Test each fix with 50% longer text, not only at other widths.
- [ ] Rank fixes: smallest change first, and penalise mid-word breaks.
- [ ] Search larger pages in sections so they finish in time.
- [ ] Judge with a different detector from the one that found the bug.
- [ ] Test on Windows, macOS and Linux in CI.

**Gate 3:** on 30 pages it has never seen: 60% or more fixed, 0 new failures, and a person approves at least 80% of the fixes by eye.

### Step 4: Launch
- [ ] **Fix real projects first.** Send 10 useful layout PRs to open-source sites. Check each by hand, follow their contribution rules, and disclose the tool. renderlint's README is built around merged PRs like this.
- [ ] README: a 10-second before/after GIF, one install command, the benchmark, then limitations.
- [ ] Offer renderlint an integration. Their users are your best first audience.
- [ ] Publish to npm and the MCP registries, with a Claude Code skill and a GitHub Action.
- [ ] Write one post: "I tested N AI-generated pages and proved a fix for X%." Share it on Hacker News, r/webdev and X.

**Gate 4, 60 days after launch:** 5 projects you don't know use it in CI, or 3 outside contributors. Watch weekly npm downloads and repeat use, not stars. If neither happens, keep it as a portfolio project and move on.

### Step 5: Only if people stay
Playwright and Storybook plugins, real-page fixes contributed by users, Safari and Firefox checks. Each one because a user asked.

## 6. Main risks

| Risk | What to do |
|---|---|
| renderlint adds this itself. It moves fast, and this is the biggest risk. | Integrate early. If they want it, contribute it: being a core contributor to a used tool beats owning an unused one. |
| Agents get good enough to fix layouts without help | Gate 2 measures exactly this. Repeat it with each major model. |
| A "proven" fix looks wrong | Human review in gates 2 and 3. Always say what was tested. |
| You drift back to building features | Nothing outside section 4 before gate 4. |

## 7. If you still want the language

Treat it as a hobby or research project, which is a perfectly good reason to build it. For real adoption it would need to compile to React and Tailwind, work inside existing apps one component at a time, and beat plain Tailwind in the same agent benchmark. I'd expect it to lose, because models already know Tailwind.

## Rerun the prototype

```
curl -L https://codeload.github.com/ngocanhnckh/renderlint/tar.gz/HEAD -o rl.tgz
mkdir rl && tar -xzf rl.tgz -C rl --strip-components=1
node plan/proof-spike/run.mjs rl <path-to-chrome-headless-shell> out.json test/fixtures/clean test/fixtures/defects test/fixtures/stress site/examples-src examples/demo examples/kpi-sweep
node plan/proof-spike/sum.mjs out.json
```

It opens those pages in a sandboxed browser with outside network access blocked.
