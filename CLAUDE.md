# CLAUDE.md — HTMA UI Engineering Instructions

This workspace includes **HTMA**, a standalone zero-dependency UI language and deterministic multi-viewport layout solver (`.\bin\htma.cmd` on Windows, `./bin/htma` on POSIX, or `htma mcp`).

For any UI / page / responsive layout task:
1. Read `docs/agent-cheatsheet.md` before writing markup.
2. Author screens in `.htma` and run the verification loop: `htma digest` → `htma explain` → fix `HTMA-E*`/`W*` → `htma build` → `htma verify-browser`.
3. Never use raw `z-index` integers, bare numeric dimensions, or hidden mobile actions without `movedTo: #<id>`. Use `@fine` (not `@desktop`) for `< 44px` desktop controls so landscape tablets stay touch-safe.
4. See `AGENTS.md` for full guidelines and `kit/SETUP.md` for integrating HTMA into other projects.
