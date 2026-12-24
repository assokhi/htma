# Dropping HTMA Into Any Project (30-Second Setup)

1. **Copy the HTMA folder** into your project (for example, at `./htma/`). Zero `npm install`, zero `node_modules`, zero build step — only Node.js `>= 22` is required.
2. **Copy the editor rule files** into your project root:
   - **Codex / Antigravity / generic agents:** copy `AGENTS.md` to your repo root (update paths if placed in `./htma/`).
   - **Claude Code:** copy `CLAUDE.md` to your repo root.
   - **Cursor:** copy `kit/.cursor/rules/htma.mdc` to `.cursor/rules/htma.mdc`.
   - **MCP-capable editors:** merge `kit/mcp.json` into your editor's MCP settings so the agent can call `htma.check`, `htma.digest`, `htma.explain`, `htma.blast_radius`, and `htma.contracts` directly.
3. **Prompt your AI editor normally**, e.g.:
   > *"Use HTMA (`./htma/bin/htma.cmd`) to build a responsive billing settings page with sidebar drawer on mobile, rail on tablet, docked on desktop, and verify with `htma digest` and `htma verify-browser`."*
4. **Build output:** Run `htma build <page.htma> --out out/<page>` to emit standalone semantic `index.html`, `@layer`-ordered `styles.css`, `runtime.js` (drawer/toggle/signal/probe bridge), and `layout-manifest.json`.
