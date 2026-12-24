# AGENTS.md — HTMA UI Engineering Instructions

Whenever you are asked to design, build, edit, or review a UI page or responsive layout in this project:

1. **Read the compact spec first:** [docs/agent-cheatsheet.md](docs/agent-cheatsheet.md) (~1.5k tokens).
2. **Author UI in `.htma`** (zero external dependencies; use `.\bin\htma.cmd` on Windows or `./bin/htma` on POSIX, or the `htma mcp` server tools).
3. **Never guess layout fit/scale/overflow.** Follow the closed loop:
   - Run `htma digest <file.htma>` after creating or editing a screen to inspect exact `mobile (390×844)`, `tablet (768×1024)`, and `desktop (1440×900)` dimensions, wraps, signals, and sweep warnings (`320..1920px`).
   - Run `htma explain <file.htma> <nodeId> <viewport>` to inspect exact math traces.
   - Run `htma blast-radius <file.htma> <patch.json>` before mutating coupled components (`shares`/`reads`).
   - Resolve all `HTMA-E*` errors (and review `HTMA-W*` warnings like `HTMA-W406` orphan grid rows).
   - Use `@fine` (not `@desktop`) when shrinking buttons below `44px` so `tablet.land` (`1024×768, coarse`) remains touch-safe.
   - Use `@compact-height` for landscape phone viewports (`844×390`).
   - Add `safeArea: pad` on edge-pinned `header`/`nav`/`footer` nodes and `movedTo: #<id>` whenever hiding interactive controls on smaller tiers.
4. **Build & verify against real Chromium:**
   - `htma build <file.htma> --out out/<name>`
   - `htma verify-browser <file.htma>`
   - Confirm `0` unexpected scrollbars and `median <= 2px` / `p95 <= 5px` drift.
5. **Visual craft checklist:** Use tokens (`$color.*`, `$space.*`, `$radius.*`, `$type.*`), hairline `border: 1px solid $color.border`, `shadow: sm|md`, `hoverBg`, built-in `icon` names (`menu`, `refresh`, `search`, `home`, `chart`, `users`, `card`, `settings`, `bell`, `plus`, `check`, `close`, `mail`, `lock`, `cart`, `shield`), realistic `sample`/`samples` copy, and `maxChars` stress bounds.
