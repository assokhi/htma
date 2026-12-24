import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, watch, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import {
  STARTER_TEMPLATES,
  applyLocalStyleIntent,
  buildMcpConfigs,
  buildWebPromptPack,
  classifyPromptMode,
  extractHtmaResponse,
  generateWithProvider,
  getAntigravityConversationStatus,
  getAntigravityEnvStatus,
  getStarterTemplateList,
  isClaudeCodeInstalled,
  submitToAntigravity,
} from "./ai-bridge.mjs";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, copyUsedImages, downloadStock, listImages, saveImage, searchStock, setPixabayKey, stockSource } from "./media.mjs";
import { compileHtmaApp } from "./v2-compiler.mjs";
import { getCatalogPayload, listHtmaText, setHtmaImage, setHtmaText, updateHtmaSourceLookAndTheme } from "./variants.mjs";

const STUDIO_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>HTMA AI Studio</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      /* VS Code Dark Modern × Figma UI3 Neutral Surface Stack */
      --bg-chrome: #161616;
      --bg-panel: #1C1C1C;
      --bg-canvas: #222222;
      --bg-input: #262626;
      --bg-hover: #2C2C2C;
      --bg-active: #343434;
      --line: #2B2B2B;
      --line-strong: #3A3A3A;
      --text: #ECECEC;
      --text-2: #B0B0B0;
      --text-3: #787878;
      --accent: #0D99FF;
      --accent-hover: #1AA3FF;
      --accent-soft: rgba(13, 153, 255, 0.14);
      --accent-line: rgba(13, 153, 255, 0.45);
      --ok: #22C55E;
      --warn: #EAB308;
      --err: #EF4444;
      --mono: "Cascadia Code", "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace;
      --sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    }

    html, body {
      height: 100%; background: var(--bg-canvas); color: var(--text);
      font-family: var(--sans); font-size: 12px; line-height: 1.4;
      overflow: hidden; -webkit-font-smoothing: antialiased;
    }
    button, input, textarea, select { font: inherit; color: inherit; }
    ::selection { background: rgba(13, 153, 255, 0.35); }
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #343434; border-radius: 999px; border: 2px solid transparent; background-clip: content-box; }
    ::-webkit-scrollbar-thumb:hover { background: #4A4A4A; border: 2px solid transparent; background-clip: content-box; }
    ::-webkit-scrollbar-corner { background: transparent; }

    /* Shell: 40px Titlebar | Workspace | 24px Status Bar */
    .shell { display: grid; grid-template-rows: 40px 1fr 24px; height: 100vh; }

    /* Top Titlebar (VS Code × Figma minimal toolbar) */
    .topbar {
      background: var(--bg-chrome); border-bottom: 1px solid var(--line);
      display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
      padding: 0 10px; gap: 12px; user-select: none;
    }
    .tb-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .brand-mark {
      width: 22px; height: 22px; border-radius: 5px; background: var(--accent);
      display: grid; place-items: center; color: #FFFFFF; flex-shrink: 0;
    }
    .crumb { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-2); min-width: 0; white-space: nowrap; overflow: hidden; }
    .crumb strong { color: var(--text); font-weight: 600; }
    .crumb .sep { color: var(--text-3); }
    .crumb .file { color: var(--text-3); font-family: var(--mono); font-size: 11px; overflow: hidden; text-overflow: ellipsis; }
    .dirty-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--warn); flex-shrink: 0; display: none; }
    .dirty-dot.is-on { display: inline-block; }

    .tb-center { display: flex; align-items: center; gap: 6px; }
    .tool-seg { display: inline-flex; align-items: center; background: var(--bg-panel); border: 1px solid var(--line); border-radius: 6px; padding: 2px; gap: 1px; }
    .icon-btn {
      width: 26px; height: 24px; border: none; background: transparent; color: var(--text-2);
      border-radius: 4px; display: inline-flex; align-items: center; justify-content: center;
      cursor: pointer; transition: background 100ms, color 100ms;
    }
    .icon-btn:hover { background: var(--bg-hover); color: var(--text); }
    .icon-btn.is-on { background: var(--accent-soft); color: var(--accent); }
    .icon-btn.is-solid { background: var(--accent); color: #FFFFFF; }
    .icon-btn:disabled { opacity: 0.35; cursor: not-allowed; }
    .seg-btn {
      height: 24px; padding: 0 9px; border: none; background: transparent; color: var(--text-2);
      border-radius: 4px; font-size: 11px; font-weight: 500; cursor: pointer; white-space: nowrap;
      transition: background 100ms, color 100ms;
    }
    .seg-btn:hover { background: var(--bg-hover); color: var(--text); }
    .seg-btn.is-on { background: var(--bg-active); color: var(--text); font-weight: 600; }
    .v-div { width: 1px; height: 18px; background: var(--line); margin: 0 2px; }
    .zoom-lbl { min-width: 34px; text-align: center; font-size: 11px; color: var(--text-2); font-variant-numeric: tabular-nums; cursor: pointer; }

    .tb-right { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
    .ghost-btn {
      height: 26px; padding: 0 10px; border: 1px solid transparent; background: transparent;
      color: var(--text-2); border-radius: 5px; font-size: 11.5px; font-weight: 500;
      cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
    }
    .ghost-btn:hover { background: var(--bg-hover); color: var(--text); }
    .ghost-btn.outline { border-color: var(--line-strong); color: var(--text); }
    .ghost-btn.outline:hover { background: var(--bg-hover); }
    .primary-btn {
      height: 26px; padding: 0 11px; border: none; background: var(--accent); color: #FFFFFF;
      border-radius: 5px; font-size: 11.5px; font-weight: 600; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
    }
    .primary-btn:hover { background: var(--accent-hover); }
    .primary-btn:disabled { opacity: 0.5; cursor: wait; }

    /* Workspace: 44px Activity Bar | Left Sidebar | Canvas | Right Inspector */
    .workspace { display: flex; min-height: 0; overflow: hidden; }

    /* VS Code Activity Bar */
    .activity {
      width: 44px; flex-shrink: 0; background: var(--bg-chrome); border-right: 1px solid var(--line);
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: 8px 0;
    }
    .act-group { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; }
    .act-btn {
      position: relative; width: 34px; height: 34px; border: none; background: transparent;
      color: var(--text-3); border-radius: 6px; display: grid; place-items: center;
      cursor: pointer; transition: color 100ms, background 100ms;
    }
    .act-btn:hover { color: var(--text); background: var(--bg-hover); }
    .act-btn.is-on { color: var(--text); background: var(--bg-hover); }
    .act-btn.is-on::before {
      content: ""; position: absolute; left: -5px; top: 7px; bottom: 7px;
      width: 2px; border-radius: 99px; background: var(--accent);
    }

    /* Collapsible Left Sidebar */
    .sidebar {
      width: 276px; flex-shrink: 0; background: var(--bg-panel); border-right: 1px solid var(--line);
      display: flex; flex-direction: column; min-height: 0; overflow: hidden;
    }
    .sidebar.is-closed { display: none; }
    .pane { flex: 1; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
    .pane-head {
      height: 36px; flex-shrink: 0; padding: 0 12px; border-bottom: 1px solid var(--line);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .pane-title { font-size: 11px; font-weight: 600; color: var(--text); letter-spacing: 0.01em; }
    .pane-sub { font-size: 10.5px; color: var(--text-3); }
    .pane-scroll { flex: 1; overflow-y: auto; min-height: 0; }
    .sec { padding: 12px; border-bottom: 1px solid var(--line); }
    .sec-title {
      font-size: 10.5px; font-weight: 600; color: var(--text-2); margin-bottom: 8px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .sec-title button.text-link {
      background: none; border: none; color: var(--accent); font-size: 10.5px; font-weight: 500;
      cursor: pointer; padding: 0;
    }
    .sec-title button.text-link:hover { text-decoration: underline; }

    /* Figma Layer Tree (Sections) */
    .layer-list { display: flex; flex-direction: column; padding: 6px; gap: 1px; }
    .layer-row {
      height: 30px; padding: 0 8px; border: none; background: transparent; width: 100%;
      border-radius: 5px; display: flex; align-items: center; justify-content: space-between;
      gap: 8px; color: var(--text-2); font-size: 12px; cursor: pointer; text-align: left;
    }
    .layer-row:hover { background: var(--bg-hover); color: var(--text); }
    .layer-row.is-on { background: var(--accent-soft); color: var(--text); }
    .layer-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
    .layer-left svg { color: var(--text-3); flex-shrink: 0; }
    .layer-row.is-on .layer-left svg { color: var(--accent); }
    .layer-right { font-size: 10.5px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 112px; }
    .layer-row.is-on .layer-right { color: var(--accent); }

    /* Templates list in Layers & AI */
    .tpl-row-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
    .tpl-item {
      height: 30px; padding: 0 9px; border: 1px solid var(--line); background: var(--bg-input);
      border-radius: 5px; color: var(--text-2); font-size: 11px; font-weight: 500;
      cursor: pointer; display: flex; align-items: center; justify-content: space-between;
    }
    .tpl-item:hover { background: var(--bg-hover); color: var(--text); border-color: var(--line-strong); }
    .tpl-item.is-on { border-color: var(--accent-line); background: var(--accent-soft); color: var(--text); }
    .tpl-item span:last-child { font-size: 9.5px; color: var(--text-3); }

    /* AI Prompt Sidebar (Cursor-clean minimal chat) */
    .engine-row {
      padding: 8px 12px; border-bottom: 1px solid var(--line);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: #1A1A1A;
    }
    .engine-state { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--text-2); min-width: 0; }
    .engine-state span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); flex-shrink: 0; }
    .status-dot.warn { background: var(--warn); }
    .status-dot.blue { background: var(--accent); }
    .chat-list { flex: 1; overflow-y: auto; padding: 10px 12px; display: flex; flex-direction: column; gap: 10px; }
    .chat-msg { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; line-height: 1.48; }
    .chat-msg.user {
      background: var(--bg-input); border: 1px solid var(--line); border-radius: 7px;
      padding: 8px 10px; color: var(--text);
    }
    .chat-msg.ai { color: var(--text-2); padding: 2px 2px 6px; border-bottom: 1px solid var(--line); }
    .chat-msg.err {
      background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 7px; padding: 8px 10px; color: #FCA5A5;
    }
    .chat-meta { display: flex; align-items: center; justify-content: space-between; font-size: 10px; color: var(--text-3); }
    .chat-meta strong { color: var(--text-2); font-weight: 600; }
    .quick-pills { display: flex; flex-wrap: wrap; gap: 5px; }
    .q-pill {
      height: 24px; padding: 0 9px; background: var(--bg-input); border: 1px solid var(--line);
      border-radius: 5px; color: var(--text-2); font-size: 11px; cursor: pointer;
    }
    .q-pill:hover { background: var(--bg-hover); color: var(--text); border-color: var(--line-strong); }

    /* Minimal Cursor-style bottom Composer */
    .composer { border-top: 1px solid var(--line); padding: 10px 12px; background: var(--bg-panel); display: flex; flex-direction: column; gap: 7px; }
    .scope-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; background: var(--bg-chrome); border: 1px solid var(--line); border-radius: 5px; padding: 2px; }
    .scope-row.cols-4 { grid-template-columns: repeat(4, 1fr); }
    .scope-btn { height: 22px; border: none; background: transparent; color: var(--text-3); font-size: 10.5px; font-weight: 500; border-radius: 3px; cursor: pointer; }
    .scope-btn.is-on { background: var(--bg-active); color: var(--text); font-weight: 600; }
    .prompt-wrap {
      background: var(--bg-input); border: 1px solid var(--line-strong); border-radius: 7px;
      padding: 8px 9px; display: flex; flex-direction: column; gap: 6px;
    }
    .prompt-wrap:focus-within { border-color: var(--accent); }
    textarea.prompt-box {
      width: 100%; min-height: 52px; max-height: 110px; resize: vertical;
      background: transparent; border: none; outline: none; color: var(--text); font-size: 12px; line-height: 1.45;
    }
    textarea.prompt-box::placeholder { color: var(--text-3); }
    .prompt-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .prompt-foot-left { display: flex; align-items: center; gap: 4px; }
    .mini-btn {
      height: 24px; padding: 0 8px; border: 1px solid var(--line-strong); background: var(--bg-panel);
      color: var(--text-2); border-radius: 4px; font-size: 10.5px; font-weight: 500; cursor: pointer;
      display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
    }
    .mini-btn:hover { background: var(--bg-hover); color: var(--text); }
    .mini-btn.primary { background: var(--accent); border-color: var(--accent); color: #FFFFFF; font-weight: 600; }
    .mini-btn.primary:hover { background: var(--accent-hover); }
    .mini-btn:disabled { opacity: 0.45; cursor: wait; }

    /* Collapsible Web Bridge Drawer (quiet until requested) */
    .bridge-drawer {
      background: var(--bg-chrome); border: 1px solid var(--line-strong); border-radius: 6px;
      padding: 8px; display: flex; flex-direction: column; gap: 6px;
    }
    .bridge-head { display: flex; align-items: center; justify-content: space-between; font-size: 10.5px; color: var(--text-2); }
    .bridge-head a { color: var(--accent); text-decoration: none; margin-left: 8px; font-weight: 500; }
    .bridge-head a:hover { text-decoration: underline; }
    textarea.paste-box {
      width: 100%; height: 64px; resize: vertical; background: var(--bg-input);
      border: 1px solid var(--line); border-radius: 5px; padding: 6px 7px;
      color: var(--text); font: 10.5px/1.4 var(--mono); outline: none;
    }
    textarea.paste-box:focus { border-color: var(--accent); }

    /* VS Code Settings-style Connect Panel */
    .field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
    .field label { font-size: 10.5px; color: var(--text-2); font-weight: 500; }
    .field input {
      height: 28px; background: var(--bg-input); border: 1px solid var(--line-strong);
      border-radius: 5px; padding: 0 8px; font-size: 11.5px; color: var(--text); outline: none;
    }
    .field input:focus { border-color: var(--accent); }
    .field select { height: 28px; background: var(--bg-input); border: 1px solid var(--line-strong); border-radius: 5px; padding: 0 6px; font-size: 11.5px; color: var(--text); color-scheme: dark; }
    .photo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .photo-grid:not(:empty) { margin-top: 8px; }
    .photo { padding: 0; border: 1px solid var(--line); border-radius: 5px; overflow: hidden; aspect-ratio: 4 / 3; background: var(--bg-input); cursor: pointer; }
    .photo:hover, .photo:focus-visible { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); outline: none; }
    .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
    #mediaMsg { padding: 8px 12px; margin: 0; border-bottom: 1px solid var(--line); color: var(--text); }
    #mediaMsg:empty { display: none; }
    #pane-media[aria-busy="true"] .photo-grid { opacity: 0.5; }
    #guide { display: none; position: fixed; inset: 40px 0 0; width: 100%; height: calc(100% - 40px); border: 0; background: var(--bg-canvas); }
    .is-guiding ~ #guide { display: block; }
    .is-guiding .crumb { display: none; }
    .is-guiding .workspace, .is-guiding .statusbar, .is-guiding .tb-center, .is-guiding .tb-right { visibility: hidden; }
    #pane-words details { border-bottom: 1px solid var(--line); }
    #pane-words summary { padding: 9px 12px; cursor: pointer; font-size: 11.5px; font-weight: 600; color: var(--text); }
    #pane-words summary:hover { background: var(--bg-hover); }
    #pane-words .word-item summary { padding-left: 24px; font-weight: 400; color: var(--text-2); }
    #pane-words .word-body { padding: 2px 12px 8px; }
    .field textarea { background: var(--bg-input); border: 1px solid var(--line-strong); border-radius: 5px; padding: 6px 8px; font-size: 11.5px; line-height: 1.45; resize: vertical; outline: none; field-sizing: content; min-height: 46px; max-height: 180px; }
    .field textarea:focus { border-color: var(--accent); }
    #pane-media.is-drop { box-shadow: inset 0 0 0 2px var(--accent); }
    #pane-media a, #pane-media summary { color: var(--accent); font-size: 10.5px; cursor: pointer; }
    .check-row { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text-2); cursor: pointer; margin-bottom: 8px; }
    .note-quiet { font-size: 10.5px; color: var(--text-3); line-height: 1.45; margin-bottom: 8px; }
    .code-snip {
      background: var(--bg-chrome); border: 1px solid var(--line); border-radius: 5px;
      padding: 7px 8px; font: 10px/1.45 var(--mono); color: var(--text-2);
      overflow-x: auto; white-space: pre; max-height: 104px; margin-bottom: 8px;
    }
    .btn-row { display: flex; gap: 6px; }
    .btn-row .mini-btn { flex: 1; justify-content: center; height: 27px; }

    /* Code Editor Pane (VS Code Dark Modern) */
    textarea#editor {
      flex: 1; width: 100%; background: #1E1E1E; color: #D4D4D4; border: none; outline: none;
      resize: none; padding: 12px; font: 11.5px/1.6 var(--mono); tab-size: 2;
    }

    /* Center Figma Infinite Dot-Grid Canvas */
    .canvas-wrap {
      flex: 1; min-width: 0; min-height: 0; overflow: auto;
      background-color: var(--bg-canvas);
      background-image: radial-gradient(rgba(255, 255, 255, 0.065) 1px, transparent 1px);
      background-size: 20px 20px;
      display: flex; align-items: flex-start; justify-content: safe center;
      padding: 28px 20px 36px;
    }
    .canvas-wrap.is-single { align-items: flex-start; justify-content: safe center; }
    .artboards {
      display: flex; align-items: flex-start; justify-content: center; gap: 18px;
      margin: 0 auto; min-width: min-content; height: calc(100% - 8px); min-height: 420px;
    }
    .board { display: flex; flex-direction: column; gap: 7px; flex-shrink: 0; }
    .board-label {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      font-size: 11px; color: var(--text-3); padding: 0 2px; user-select: none;
    }
    .board-label strong { color: var(--text-2); font-weight: 500; }
    .board-label.is-target strong { color: var(--accent); }
    .board-ov-tag {
      font-size: 9.5px; color: var(--accent); background: var(--accent-soft);
      border: 1px solid var(--accent-line); padding: 1px 5px; border-radius: 3px; font-weight: 600;
      cursor: pointer;
    }
    .ov-badge {
      font-size: 9.5px; color: var(--accent); background: var(--accent-soft);
      padding: 1px 5px; border-radius: 3px; font-weight: 600; font-family: var(--mono);
    }
    .ov-dots { display: inline-flex; gap: 2px; margin-left: 5px; }
    .ov-dot {
      width: 5px; height: 5px; border-radius: 50%; background: var(--accent);
      display: inline-block;
    }
    .scope-bar { padding: 8px 12px; border-bottom: 1px solid var(--line); background: #191919; display: flex; flex-direction: column; gap: 5px; }
    .scope-bar-head { display: flex; align-items: center; justify-content: space-between; font-size: 10px; color: var(--text-3); }
    .scope-bar-head button.text-link { background: none; border: none; color: var(--accent); font-size: 10px; cursor: pointer; padding: 0; }
    .scope-bar-head button.text-link:hover { text-decoration: underline; }
    .edit-scope-seg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; background: var(--bg-chrome); border: 1px solid var(--line); border-radius: 5px; padding: 2px; }
    .edit-scope-btn { height: 22px; border: none; background: transparent; color: var(--text-3); font-size: 10px; font-weight: 500; border-radius: 3px; cursor: pointer; white-space: nowrap; }
    .edit-scope-btn:hover { color: var(--text-2); }
    .edit-scope-btn.is-on { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
    .board-frame {
      position: relative; background: #161616; overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.48), 0 1px 0 rgba(255, 255, 255, 0.05);
    }
    .board[data-dev="desktop"] .board-frame { border-radius: 4px; }
    .board[data-dev="tablet"] .board-frame { border-radius: 10px; }
    .board[data-dev="mobile"] .board-frame { border-radius: 18px; }
    .board-frame iframe { position: absolute; top: 0; left: 0; border: none; transform-origin: 0 0; background: #0F172A; }

    /* Right Figma Design Inspector (258px) */
    .inspector {
      width: 258px; flex-shrink: 0; background: var(--bg-panel); border-left: 1px solid var(--line);
      display: flex; flex-direction: column; min-height: 0; overflow: hidden;
    }
    .inspector.is-closed { display: none; }
    .insp-scroll { flex: 1; overflow-y: auto; min-height: 0; }

    /* Variant Stepper & Wireframes */
    .variant-bar {
      display: grid; grid-template-columns: 28px 1fr 28px; align-items: center; gap: 4px;
      background: var(--bg-input); border: 1px solid var(--line); border-radius: 6px; padding: 3px;
      margin-bottom: 8px;
    }
    .variant-bar button {
      width: 28px; height: 26px; border: none; background: transparent; color: var(--text-2);
      border-radius: 4px; cursor: pointer; display: grid; place-items: center;
    }
    .variant-bar button:hover { background: var(--bg-active); color: var(--text); }
    .variant-cur { text-align: center; min-width: 0; }
    .variant-cur strong { display: block; font-size: 11.5px; font-weight: 600; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .variant-cur span { font-size: 10px; color: var(--text-3); font-variant-numeric: tabular-nums; }
    .var-desc { font-size: 11px; color: var(--text-3); line-height: 1.45; margin-bottom: 10px; }

    .wire-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; max-height: 224px; overflow-y: auto; padding-right: 2px; }
    .wire-card {
      background: var(--bg-chrome); border: 1px solid var(--line); border-radius: 5px;
      padding: 6px; cursor: pointer; text-align: left; display: flex; flex-direction: column; gap: 5px;
      transition: border-color 100ms, background 100ms;
    }
    .wire-card:hover { border-color: var(--line-strong); background: var(--bg-input); }
    .wire-card.is-on { border-color: var(--accent); background: var(--accent-soft); }
    .wire-card svg { width: 100%; height: 28px; display: block; color: #D4D4D4; --ac: #0D99FF; }
    .wire-name { font-size: 10px; font-weight: 500; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wire-card.is-on .wire-name { color: var(--text); font-weight: 600; }

    /* Figma Swatch & Auto-Layout Dials */
    .swatch-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-bottom: 6px; }
    .swatch {
      aspect-ratio: 1 / 1; border-radius: 5px; border: 1px solid rgba(255, 255, 255, 0.14);
      cursor: pointer; transition: transform 100ms, box-shadow 100ms;
    }
    .swatch:hover { transform: scale(1.08); }
    .swatch.is-on { box-shadow: 0 0 0 2px var(--bg-panel), 0 0 0 3.5px var(--accent); border-color: transparent; }
    .prop-row { display: grid; grid-template-columns: 52px 1fr; align-items: center; gap: 6px; margin-bottom: 7px; }
    .prop-row:last-child { margin-bottom: 0; }
    .prop-lbl { font-size: 11px; color: var(--text-3); }
    .dial-seg { display: flex; background: var(--bg-chrome); border: 1px solid var(--line); border-radius: 5px; padding: 2px; gap: 1px; }
    .dial-btn { flex: 1 1 auto; height: 22px; padding: 0 4px; border: none; background: transparent; color: var(--text-3); font-size: 10px; font-weight: 500; border-radius: 3px; cursor: pointer; white-space: nowrap; }
    .dial-btn:hover { color: var(--text-2); }
    .dial-btn.is-on { background: var(--bg-active); color: var(--text); font-weight: 600; }

    /* Contract & Proofs Metadata */
    .meta-line { display: flex; gap: 6px; font-size: 10.5px; color: var(--text-3); margin-bottom: 4px; font-family: var(--mono); }
    .meta-line b { color: var(--text-2); font-family: var(--sans); font-weight: 500; min-width: 44px; }
    .proof-toggle {
      width: 100%; background: none; border: none; display: flex; align-items: center; justify-content: space-between;
      color: var(--text-2); font-size: 11px; font-weight: 500; cursor: pointer; padding: 0;
    }
    .proof-list { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
    .chk { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--text-2); padding: 3px 0; }
    .chk-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); flex-shrink: 0; }
    .chk.warn .chk-dot { background: var(--warn); }

    /* VS Code Status Bar (24px) */
    .statusbar {
      background: var(--bg-chrome); border-top: 1px solid var(--line);
      padding: 0 10px; display: flex; align-items: center; justify-content: space-between;
      font-size: 10.5px; color: var(--text-3); user-select: none;
    }
    .sb-group { display: flex; align-items: center; gap: 12px; white-space: nowrap; overflow: hidden; }
    .sb-item { display: inline-flex; align-items: center; gap: 5px; }
    .sb-item kbd { font: 600 9.5px/1 var(--mono); color: var(--text-2); background: var(--bg-input); border: 1px solid var(--line-strong); padding: 2px 4px; border-radius: 3px; }

    .toast {
      position: fixed; bottom: 36px; left: 50%; transform: translateX(-50%) translateY(6px);
      background: #2C2C2C; color: var(--text); border: 1px solid var(--line-strong);
      font-size: 11.5px; font-weight: 500; padding: 7px 14px; border-radius: 6px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55); opacity: 0; transition: opacity 140ms, transform 140ms;
      pointer-events: none; z-index: 900;
    }
    .toast.is-on { opacity: 1; transform: translateX(-50%) translateY(0); }
    .is-hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="shell">
    <!-- Top Titlebar -->
    <header class="topbar">
      <div class="tb-left">
        <div class="brand-mark" title="HTMA AI Studio">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="5" height="12" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>
        </div>
        <div class="crumb">
          <strong id="activeAppTag">NovaStore</strong>
          <span class="sep">·</span>
          <span class="pane-sub" id="activeKindTag">Store</span>
          <span class="sep">/</span>
          <span class="file" id="fileTag">example</span>
          <span class="dirty-dot" id="dirtyDot" title="Unsaved changes"></span>
        </div>
        <button type="button" class="ghost-btn outline" id="guideBtn" style="flex-shrink:0;">New site</button>
      </div>

      <div class="tb-center">
        <div class="tool-seg" role="group" aria-label="Canvas tool">
          <button type="button" class="icon-btn is-solid" id="toolPickBtn" title="Select Section Tool (Space)">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 2l10 5.5-4.3 1.2L6.8 13 3 2z"/></svg>
          </button>
          <button type="button" class="icon-btn" id="toolInteractBtn" title="Interact / Browse Mode (Space)">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5V3.5a1 1 0 1 1 2 0V7m0-2.5a1 1 0 1 1 2 0V7m0-1.5a1 1 0 1 1 2 0V9.5A4.5 4.5 0 0 1 7.5 14H7a4 4 0 0 1-3.5-2.1L2.2 9.4a1 1 0 0 1 1.6-1.2L5 9.5"/></svg>
          </button>
        </div>

        <div class="tool-seg" role="tablist" aria-label="Viewport focus">
          <button type="button" class="seg-btn is-on" data-view="all">All</button>
          <button type="button" class="seg-btn" data-view="desktop">Desktop</button>
          <button type="button" class="seg-btn" data-view="tablet">Tablet</button>
          <button type="button" class="seg-btn" data-view="mobile">Mobile</button>
        </div>

        <div class="tool-seg" role="group" aria-label="Zoom">
          <button type="button" class="icon-btn" id="zoomOutBtn" title="Zoom out">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.5 8h9"/></svg>
          </button>
          <span class="zoom-lbl" id="zoomLbl" title="Click to Fit">Fit</span>
          <button type="button" class="icon-btn" id="zoomInBtn" title="Zoom in">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3.5 8h9M8 3.5v9"/></svg>
          </button>
        </div>
      </div>

      <div class="tb-right">
        <button type="button" class="icon-btn" id="undoBtn" disabled title="Undo (Ctrl+Z)">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L2.5 7 6 10.5"/><path d="M3 7h6.5a3.5 3.5 0 0 1 0 7H8"/></svg>
        </button>
        <button type="button" class="icon-btn" id="redoBtn" disabled title="Redo (Ctrl+Shift+Z)">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5L13.5 7 10 10.5"/><path d="M13 7H6.5a3.5 3.5 0 0 0 0 7H8"/></svg>
        </button>
        <div class="v-div"></div>
        <button type="button" class="icon-btn is-on" id="toggleLeftBtn" title="Toggle Left Sidebar">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M5.5 2.5v11"/></svg>
        </button>
        <button type="button" class="icon-btn is-on" id="toggleRightBtn" title="Toggle Design Inspector">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M10.5 2.5v11"/></svg>
        </button>
        <button type="button" class="ghost-btn outline" id="saveBtn" title="Save .htma to disk (Ctrl+S)">Save</button>
        <button type="button" class="primary-btn" id="exportBtn" title="Export clean standalone HTML/CSS/JS">Export</button>
      </div>
    </header>

    <!-- Main IDE Workspace -->
    <div class="workspace">
      <!-- Far-left Activity Bar (VS Code style) -->
      <nav class="activity" aria-label="Workspace panels">
        <div class="act-group">
          <button type="button" class="act-btn" data-side="words" title="Words" aria-label="Words">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7V5h14v2"/><path d="M12 5v14"/><path d="M9 19h6"/></svg>
          </button>
          <button type="button" class="act-btn is-on" data-side="ai" title="AI Prompt Studio">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>
          </button>
          <button type="button" class="act-btn" data-side="layers" title="Page Sections &amp; Templates">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
          </button>
          <button type="button" class="act-btn" data-side="media" title="Photos" aria-label="Photos">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5L5 20"/></svg>
          </button>
          <button type="button" class="act-btn" data-side="connect" title="Connect ChatGPT / Claude / MCP">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8h12z"/></svg>
          </button>
          <button type="button" class="act-btn" data-side="code" title="Live .htma Source Code">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
          </button>
        </div>
        <div class="act-group">
          <button type="button" class="act-btn" id="xrayBtn" title="Toggle X-Ray Layout Proofs (X)">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg>
          </button>
        </div>
      </nav>

      <!-- Collapsible Left Sidebar -->
      <aside class="sidebar" id="leftSidebar">
        <!-- PANEL 1: AI PROMPT STUDIO -->
        <div class="pane" id="pane-ai">
          <div class="pane-head">
            <span class="pane-title">AI Prompt</span>
            <span class="pane-sub" id="engineTag">Prompt Bridge</span>
          </div>
          <div class="engine-row">
            <div class="engine-state">
              <span class="status-dot blue" id="engineDot"></span>
              <span id="engineSub">ChatGPT / Claude web ready</span>
            </div>
            <button type="button" class="mini-btn" id="goConnectBtn">Connect</button>
          </div>
          <div class="chat-list" id="chatFeed">
            <div class="chat-msg ai">
              <div class="chat-meta"><strong>HTMA Assistant</strong><span>Ready</span></div>
              <div>Describe any layout or brand vibe below. Use <b>Copy for Web</b> with your paid ChatGPT or Claude subscription, add an API key in <b>Connect</b>, or click a quick style preset:</div>
              <div class="quick-pills" style="margin-top:4px;">
                <button type="button" class="q-pill" data-idea="Minimal portfolio for a product designer">Portfolio</button>
                <button type="button" class="q-pill" data-idea="SaaS pricing platform with terminal hero">SaaS pricing</button>
                <button type="button" class="q-pill" data-idea="Warm terracotta restaurant menu site">Bistro menu</button>
                <button type="button" class="q-pill" data-idea="Material 3 docs site with sidebar rail">M3 docs</button>
                <button type="button" class="q-pill" data-idea="Brutalist editorial blog magazine">Brutalist blog</button>
                <button type="button" class="q-pill" data-idea="On mobile use editorial rows and compact spacing">Mobile rows</button>
              </div>
            </div>
          </div>

          <div class="composer">
            <div class="scope-row cols-4" role="tablist" aria-label="Prompt scope">
              <button type="button" class="scope-btn is-on" data-scope="auto" title="Auto-detect New Site vs Restyle vs Refine">Auto</button>
              <button type="button" class="scope-btn" data-scope="restyle" title="Keep existing copy, restyle theme and layout only">Restyle</button>
              <button type="button" class="scope-btn" data-scope="full" title="Replace entire site with a new brand and content">New Site</button>
              <button type="button" class="scope-btn" data-scope="refine" title="Edit existing site in place">Refine</button>
            </div>
            <div class="prompt-wrap">
              <textarea id="promptBox" class="prompt-box" placeholder="Describe a website or restyle... (Ctrl+Enter)"></textarea>
              <div class="prompt-foot">
                <div class="prompt-foot-left">
                  <button type="button" class="mini-btn" id="instantBtn" title="Apply offline style preset (no LLM)">Instant</button>
                  <button type="button" class="mini-btn" id="copyPackBtn" title="Copy HTMA prompt for ChatGPT Plus / Claude Pro web">Copy for Web</button>
                  <button type="button" class="mini-btn" id="togglePasteBtn" title="Paste response from ChatGPT / Claude">Paste</button>
                </div>
                <button type="button" class="mini-btn primary" id="generateBtn">Send</button>
              </div>
            </div>
            <div class="bridge-drawer is-hidden" id="pasteDrawer">
              <div class="bridge-head">
                <span>Paste AI response</span>
                <span>
                  <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT ↗</a>
                  <a href="https://claude.ai/" target="_blank" rel="noopener noreferrer">Claude ↗</a>
                </span>
              </div>
              <textarea id="pasteBox" class="paste-box" placeholder="Paste .htma code block or JSON patch..."></textarea>
              <button type="button" class="mini-btn primary" id="applyPasteBtn" style="width:100%;justify-content:center;">Apply to Canvas</button>
            </div>
          </div>
        </div>

        <!-- PANEL 2: LAYERS & STARTER TEMPLATES (Figma Layers panel) -->
        <div class="pane is-hidden" id="pane-layers">
          <div class="pane-head">
            <span class="pane-title">Layers</span>
            <span class="pane-sub">7 sections</span>
          </div>
          <div class="pane-scroll">
            <div class="layer-list" id="slotList"></div>
            <div class="sec" style="border-top:1px solid var(--line);margin-top:6px;">
              <div class="sec-title"><span>Starter Blueprints</span></div>
              <div class="tpl-row-grid" id="tplGrid"></div>
            </div>
          </div>
        </div>

        <!-- WORDS -->
        <div class="pane is-hidden" id="pane-words">
          <div class="pane-head"><span class="pane-title">Words</span></div>
          <div class="pane-scroll">
            <div class="sec">
              <p class="note-quiet">Replace the example text with your own. The page changes as you type.</p>
              <button type="button" class="mini-btn" id="wordsAiBtn" style="width:100%;justify-content:center;height:27px;">Ask AI to write it for me</button>
            </div>
            <div id="wordList"></div>
          </div>
        </div>

        <!-- PHOTOS -->
        <div class="pane is-hidden" id="pane-media">
          <div class="pane-head"><span class="pane-title">Photos</span></div>
          <p class="note-quiet" id="mediaMsg" role="status"></p>
          <div class="pane-scroll">
            <div class="sec">
              <div class="field" style="margin:0;">
                <label for="mediaSlot">1. Where should the photo go?</label>
                <select id="mediaSlot"></select>
              </div>
              <button type="button" class="mini-btn is-hidden" id="mediaClearBtn" style="margin-top:8px;">Remove this photo</button>
            </div>
            <div class="sec">
              <div class="sec-title"><span>2. Your photos</span></div>
              <input type="file" id="mediaFile" accept="image/*" multiple hidden>
              <button type="button" class="mini-btn" id="mediaUploadBtn" style="width:100%;justify-content:center;height:27px;">Add photos, or drop them here</button>
              <div class="photo-grid" id="mediaMine"></div>
            </div>
            <div class="sec">
              <div class="sec-title"><span>Or free stock photos</span></div>
              <form id="mediaSearch">
                <div class="field"><label for="mediaQuery">What should the photo show?</label><input id="mediaQuery" type="search" maxlength="100" placeholder="bakery, yoga, city at night"></div>
                <button class="mini-btn primary" style="width:100%;justify-content:center;height:27px;">Search</button>
              </form>
              <div class="photo-grid" id="mediaStock"></div>
              <div id="mediaMore" class="is-hidden" style="margin-top:8px;">
                <button type="button" class="mini-btn" id="mediaFillBtn" style="width:100%;justify-content:center;height:27px;">Fill every empty spot</button>
                <p class="note-quiet" style="margin:8px 0 0;">Photos from <a id="mediaFrom" target="_blank" rel="noopener noreferrer"></a></p>
              </div>
            </div>
            <div class="sec" style="border-bottom:none;">
              <details id="mediaKeyBox"><summary>Get more and better photos (free)</summary>
                <p class="note-quiet" style="margin-top:8px;">Without an account you get about 10 new searches a day. Sign up free at <a href="https://pixabay.com/api/docs/" target="_blank" rel="noopener noreferrer">Pixabay</a>, copy the key shown on that page, and paste it here. It stays on this computer.</p>
                <div class="field"><label for="mediaKey">Pixabay key</label><input id="mediaKey" type="password" autocomplete="off"></div>
                <button type="button" class="mini-btn" id="mediaKeyBtn">Save key</button>
              </details>
            </div>
          </div>
        </div>

        <!-- PANEL 3: CONNECT (ChatGPT / Claude / MCP) -->
        <div class="pane is-hidden" id="pane-connect">
          <div class="pane-head">
            <span class="pane-title">Connections</span>
            <span class="pane-sub" id="keyStatusPill">Bridge</span>
          </div>
          <div class="pane-scroll">
            <div class="sec">
              <div class="sec-title"><span>Claude Code (No API Key)</span><span id="ccStatusLabel" style="color:var(--text-3);font-size:10px;">Checking...</span></div>
              <p class="note-quiet">Sends prompts through the <code>claude</code> command on this computer, using its login and usage limits. Changes stay unsaved until you press Save.</p>
              <div class="scope-row" style="margin-bottom:8px;">
                <button type="button" class="scope-btn is-on" data-cc-model="sonnet">Sonnet</button>
                <button type="button" class="scope-btn" data-cc-model="opus">Opus</button>
                <button type="button" class="scope-btn" data-cc-model="haiku">Haiku</button>
              </div>
              <button type="button" class="mini-btn primary" id="useCcBtn" style="width:100%;justify-content:center;height:27px;">Use Claude Code</button>
            </div>

            <div class="sec" id="agyConnCard">
              <div class="sec-title"><span>Antigravity (Local Direct)</span><span id="agyStatusLabel" style="color:var(--text-3);font-size:10px;">Checking...</span></div>
              <p class="note-quiet" id="agyDesc">Sends prompts directly to your local Antigravity workspace, edits the active <code>.htma</code> file, and auto-reloads all 3 devices via Live Sync.</p>
              <div class="scope-row" style="margin-bottom:8px;">
                <button type="button" class="scope-btn" data-agy-model="flash_lite">Flash Lite</button>
                <button type="button" class="scope-btn is-on" data-agy-model="flash">Flash</button>
                <button type="button" class="scope-btn" data-agy-model="pro">Pro</button>
              </div>
              <button type="button" class="mini-btn primary" id="useAgyBtn" style="width:100%;justify-content:center;height:27px;">Use Antigravity</button>
            </div>

            <div class="sec">
              <div class="sec-title"><span>1. ChatGPT Plus / Claude Pro Web</span><span style="color:var(--ok);font-size:10px;">$0 extra</span></div>
              <p class="note-quiet">Web subscriptions do not provide third-party login APIs. Use Copy for Web → paste into ChatGPT or Claude → Paste reply back into HTMA.</p>
              <button type="button" class="mini-btn" id="useBridgeBtn" style="width:100%;justify-content:center;height:27px;">Use Prompt Bridge</button>
            </div>

            <div class="sec">
              <div class="sec-title"><span>2. Direct API Key (In-App)</span></div>
              <div class="scope-row" style="margin-bottom:9px;">
                <button type="button" class="scope-btn is-on" data-prov="openai">OpenAI</button>
                <button type="button" class="scope-btn" data-prov="anthropic">Anthropic</button>
                <button type="button" class="scope-btn" data-prov="compatible">Local / Compat</button>
              </div>
              <div class="field">
                <label for="modelInp">Model</label>
                <input id="modelInp" type="text" value="gpt-4o-mini">
              </div>
              <div class="field is-hidden" id="baseUrlField">
                <label for="baseUrlInp">Base URL</label>
                <input id="baseUrlInp" type="text" placeholder="http://127.0.0.1:11434/v1">
              </div>
              <div class="field">
                <label for="apiKeyInp">API Key</label>
                <input id="apiKeyInp" type="password" autocomplete="off" placeholder="sk-... (memory only by default)">
              </div>
              <label class="check-row"><input id="rememberKeyChk" type="checkbox"> Remember in this browser (localStorage)</label>
              <div class="btn-row">
                <button type="button" class="mini-btn primary" id="saveConnBtn">Activate</button>
                <button type="button" class="mini-btn" id="clearKeyBtn">Clear</button>
              </div>
            </div>

            <div class="sec" style="border-bottom:none;">
              <div class="sec-title"><span>3. MCP Live Connect</span><span style="color:var(--ok);font-size:10px;">● Watching</span></div>
              <p class="note-quiet">Connect Claude Desktop, Claude Code, or Cursor. Any edit via <code>htma.showroom_patch</code> updates the canvas automatically.</p>
              <div class="sec-title"><span>Claude Code CLI</span><button type="button" class="text-link" data-copy-target="mcpCmd">Copy</button></div>
              <pre class="code-snip" id="mcpCmd"></pre>
              <div class="sec-title"><span>Desktop / Cursor JSON</span><button type="button" class="text-link" data-copy-target="mcpJson">Copy</button></div>
              <pre class="code-snip" id="mcpJson"></pre>
              <div class="sec-title"><span>Starter Prompt</span><button type="button" class="text-link" data-copy-target="mcpPrompt">Copy</button></div>
              <pre class="code-snip" id="mcpPrompt"></pre>
            </div>
          </div>
        </div>

        <!-- PANEL 4: LIVE HTMA SOURCE CODE (VS Code Editor) -->
        <div class="pane is-hidden" id="pane-code">
          <div class="pane-head">
            <span class="pane-title" id="codeFile">example</span>
            <span class="pane-sub" id="mSrc">—</span>
          </div>
          <textarea id="editor" spellcheck="false" aria-label="HTMA source editor"></textarea>
        </div>
      </aside>

      <!-- Center Figma Dot-Grid Canvas -->
      <main class="canvas-wrap" id="canvasWrap">
        <div class="artboards" id="stage">
          <div class="board" data-dev="desktop">
            <div class="board-label" id="lbl-desktop"><strong>Desktop</strong><span>1440 × 900</span></div>
            <div class="board-frame" data-w="1440" data-h="900"><iframe id="fDesk" src="/app/index.html?showroom=1&vp=desktop" title="Desktop preview"></iframe></div>
          </div>
          <div class="board" data-dev="tablet">
            <div class="board-label" id="lbl-tablet"><strong>Tablet</strong><span>768 × 1024</span></div>
            <div class="board-frame" data-w="768" data-h="1024"><iframe id="fTab" src="/app/index.html?showroom=1&vp=tablet" title="Tablet preview"></iframe></div>
          </div>
          <div class="board" data-dev="mobile">
            <div class="board-label" id="lbl-mobile"><strong>Mobile</strong><span>390 × 844</span></div>
            <div class="board-frame" data-w="390" data-h="844"><iframe id="fMob" src="/app/index.html?showroom=1&vp=mobile" title="Mobile preview"></iframe></div>
          </div>
        </div>
      </main>

      <!-- Right Figma Design Inspector -->
      <aside class="inspector" id="rightInspector">
        <div class="pane-head">
          <span class="pane-title" id="ccSlot">Navbar</span>
          <span class="pane-sub" id="ccRatio">1 / 5</span>
        </div>
        <div class="scope-bar">
          <div class="scope-bar-head">
            <span id="editScopeHint">Editing shared base</span>
            <button type="button" class="text-link is-hidden" id="resetScopeBtn" title="Reset overrides for this device back to All">Reset all</button>
          </div>
          <div class="edit-scope-seg" role="tablist" aria-label="Override target viewport">
            <button type="button" class="edit-scope-btn is-on" data-edit-scope="all">All</button>
            <button type="button" class="edit-scope-btn" data-edit-scope="desktop">Desk</button>
            <button type="button" class="edit-scope-btn" data-edit-scope="tablet">Tab</button>
            <button type="button" class="edit-scope-btn" data-edit-scope="mobile">Mob</button>
          </div>
        </div>
        <div class="insp-scroll">
          <div class="sec">
            <div class="sec-title">
              <span style="display:inline-flex;align-items:center;gap:5px;">Variant <span class="ov-badge is-hidden" id="varOvBadge">@mobile</span></span>
              <button type="button" class="text-link is-hidden" id="resetSlotBtn">Reset</button>
            </div>
            <div class="variant-bar">
              <button type="button" id="prevVarBtn" title="Previous variant (←)">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5L5.5 8 10 12.5"/></svg>
              </button>
              <div class="variant-cur">
                <strong id="ccName">Classic Bar</strong>
                <span id="stepCount">1 of 5</span>
              </div>
              <button type="button" id="nextVarBtn" title="Next variant (→)">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5"/></svg>
              </button>
            </div>
            <p class="var-desc" id="ccTag"></p>
            <div class="wire-grid" id="wireGrid"></div>
          </div>

          <div class="sec">
            <div class="sec-title"><span>Theme</span><span class="pane-sub" id="themeName">Midnight Cyan</span></div>
            <div class="swatch-grid" id="swatchBar"></div>
          </div>

          <div class="sec">
            <div class="sec-title"><span>Layout</span></div>
            <div id="dialContainer"></div>
          </div>

          <div class="sec">
            <div class="sec-title"><span>Contract</span></div>
            <div id="contractBox"></div>
          </div>

          <div class="sec" style="border-bottom:none;">
            <button type="button" class="proof-toggle" id="proofsToggle">
              <span style="display:inline-flex;align-items:center;gap:6px;"><span class="status-dot" id="proofDot"></span><span id="proofsSummaryTxt">Checking contrast</span></span>
              <span class="pane-sub" id="gridPlan">—</span>
            </button>
            <div class="proof-list is-hidden" id="proofList"></div>
          </div>
        </div>
      </aside>
    </div>

    <!-- Slim VS Code Status Bar -->
    <footer class="statusbar">
      <div class="sb-group">
        <span class="sb-item" id="ssePill"><span class="status-dot"></span>Live Sync</span>
        <span class="sb-item" id="lastAction">Ready</span>
      </div>
      <div class="sb-group">
        <span class="sb-item" id="compStat">—</span>
        <span class="sb-item"><kbd>←</kbd><kbd>→</kbd> Variant</span>
        <span class="sb-item"><kbd>↑</kbd><kbd>↓</kbd> Section</span>
        <span class="sb-item"><kbd>Space</kbd> Tool</span>
        <span class="sb-item"><kbd>Ctrl+S</kbd> Save</span>
      </div>
    </footer>
  </div>
    <iframe id="guide" title="Find your design"></iframe>
  <div class="toast" id="toast"></div>

  <script>
    const frames = [document.getElementById("fDesk"), document.getElementById("fTab"), document.getElementById("fMob")];
    const leftSidebar = document.getElementById("leftSidebar");
    const rightInspector = document.getElementById("rightInspector");
    const canvasWrap = document.getElementById("canvasWrap");
    const editor = document.getElementById("editor");
    const proofList = document.getElementById("proofList");
    const chatFeed = document.getElementById("chatFeed");
    const toastEl = document.getElementById("toast");

    const STORAGE_KEY = "htma_studio_ai_conn_v1";
    const DEFAULT_MODELS = { openai: "gpt-4o-mini", anthropic: "claude-sonnet-4-20250514", compatible: "llama3.1" };
    const SLOT_ICONS = {
      navbar: '<rect x="2" y="3" width="12" height="3.5" rx="1"/><path d="M2 10h12M2 13h7"/>',
      hero: '<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M4.5 7h4M4.5 9.5h2.5"/><rect x="9.5" y="5.5" width="2.5" height="5" rx="0.5"/>',
      filters: '<rect x="2" y="6" width="3.5" height="4" rx="2"/><rect x="6.5" y="6" width="3.5" height="4" rx="2"/><rect x="11" y="6" width="3" height="4" rx="2"/>',
      products: '<rect x="2" y="2.5" width="5" height="5" rx="1"/><rect x="9" y="2.5" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="4.5" rx="1"/><rect x="9" y="9" width="5" height="4.5" rx="1"/>',
      promo: '<rect x="2" y="4" width="12" height="8" rx="1.5"/><path d="M7.5 4v8"/>',
      newsletter: '<rect x="2" y="4" width="12" height="8" rx="1.5"/><path d="M2.5 5l5.5 3.5L13.5 5"/>',
      footer: '<path d="M2 3h12M2 13h12"/><rect x="2" y="6" width="3" height="4.5" rx="0.5"/><rect x="6.5" y="6" width="3" height="4.5" rx="0.5"/><rect x="11" y="6" width="3" height="4.5" rx="0.5"/>',
    };

    let catalog = null;
    let state = {
      source: "", savedSource: "", fileName: "", appName: "",
      siteKind: "store", siteLabels: {},
      look: {},
      lookOverrides: { desktop: {}, tablet: {}, mobile: {} },
      lookByViewport: { desktop: {}, tablet: {}, mobile: {} },
      theme: {},
      activeSlot: "navbar",
      editScope: "all",
      sideTab: "ai",
      leftOpen: true,
      rightOpen: true,
      view: "all",
      zoom: "fit",
      scope: "auto",
      pickMode: true,
      xray: false,
      undoStack: [], redoStack: [],
      agyAvailable: false,
      agyModel: "flash",
      ccAvailable: false,
      ccModel: "sonnet",
      conn: { provider: "openai", model: "gpt-4o-mini", baseUrl: "", apiKey: "", remember: false, mode: "bridge" },
    };

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && saved.provider) Object.assign(state.conn, saved, { remember: !!saved.apiKey });
    } catch {}

    const escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const toast = (msg) => {
      toastEl.textContent = msg;
      toastEl.classList.add("is-on");
      clearTimeout(toast._t);
      toast._t = setTimeout(() => toastEl.classList.remove("is-on"), 1800);
    };
    const postAll = (msg) => frames.forEach((f) => f.contentWindow && f.contentWindow.postMessage(msg, "*"));

    // Smart Figma Artboard Scaling (exact proportional scale across D / T / M or crisp Fit for single device)
    const scaleFrames = () => {
      const availW = Math.max(260, canvasWrap.clientWidth - 48);
      const availH = Math.max(300, canvasWrap.clientHeight - 84);
      const boards = [...document.querySelectorAll(".board")].filter((b) => !b.classList.contains("is-hidden"));
      if (!boards.length) return;

      let scale = 1;
      if (state.zoom === "fit") {
        const totalNativeW = boards.reduce((s, b) => s + Number(b.querySelector(".board-frame").dataset.w), 0);
        const totalGap = Math.max(0, boards.length - 1) * 18;
        const maxNativeH = Math.max(...boards.map((b) => Number(b.querySelector(".board-frame").dataset.h)));
        const fitW = (availW - totalGap) / totalNativeW;
        const fitH = availH / maxNativeH;
        scale = boards.length === 1 ? Math.min(1, Math.max(0.24, fitW)) : Math.min(1, Math.max(0.12, Math.min(fitW, fitH * 1.18)));
        document.getElementById("zoomLbl").textContent = Math.round(scale * 100) + "%";
      } else {
        scale = state.zoom;
        document.getElementById("zoomLbl").textContent = Math.round(scale * 100) + "%";
      }

      boards.forEach((b) => {
        const frame = b.querySelector(".board-frame");
        const iframe = frame.querySelector("iframe");
        const nw = Number(frame.dataset.w);
        const nh = Number(frame.dataset.h);
        const fw = Math.round(nw * scale);
        const fh = boards.length === 1
          ? Math.max(Math.round(nh * scale), Math.round(availH))
          : Math.round(Math.min(Math.max(nh * scale, availH * 0.88), availH));
        frame.style.width = fw + "px";
        frame.style.height = fh + "px";
        iframe.style.width = nw + "px";
        iframe.style.height = Math.round(fh / scale) + "px";
        iframe.style.transform = "scale(" + scale + ")";
      });
    };

    window.addEventListener("resize", scaleFrames);
    new ResizeObserver(scaleFrames).observe(canvasWrap);

    const setZoomStep = (dir) => {
      const steps = [0.25, 0.35, 0.5, 0.65, 0.75, 0.9, 1.0];
      const cur = state.zoom === "fit" ? parseInt(document.getElementById("zoomLbl").textContent, 10) / 100 || 0.5 : state.zoom;
      if (dir > 0) state.zoom = steps.find((s) => s > cur + 0.02) ?? 1.0;
      else state.zoom = [...steps].reverse().find((s) => s < cur - 0.02) ?? 0.25;
      scaleFrames();
    };

    const pushFeed = (kind, sender, meta, body, actionsHtml = "") => {
      const el = document.createElement("div");
      el.className = "chat-msg " + kind;
      el.innerHTML = '<div class="chat-meta"><strong>' + escHtml(sender) + '</strong><span>' + escHtml(meta) + '</span></div><div>' + body + '</div>' + (actionsHtml ? '<div style="margin-top:4px;">' + actionsHtml + '</div>' : '');
      chatFeed.appendChild(el);
      chatFeed.scrollTop = chatFeed.scrollHeight;
    };

    const syncDirtyUI = () => {
      if (state.autosave) { state.savedSource = state.source; state.isExample = false; }
      document.getElementById("saveBtn").textContent = state.autosave ? "Saved" : "Save";
      const dirty = state.source !== state.savedSource;
      document.getElementById("dirtyDot").classList.toggle("is-on", dirty);
      document.getElementById("undoBtn").disabled = state.undoStack.length === 0;
      document.getElementById("redoBtn").disabled = state.redoStack.length === 0;
    };

    const syncConnUI = () => {
      const c = state.conn;
      const readyAgy = c.mode === "antigravity" && state.agyAvailable;
      const readyCc = c.mode === "claude-code" && state.ccAvailable;
      const readyApi = c.mode === "api" && (c.provider === "compatible" || !!c.apiKey);
      document.querySelectorAll("[data-prov]").forEach((b) => b.classList.toggle("is-on", b.dataset.prov === c.provider));
      document.querySelectorAll("[data-agy-model]").forEach((b) => b.classList.toggle("is-on", b.dataset.agyModel === state.agyModel));
      document.getElementById("baseUrlField").classList.toggle("is-hidden", c.provider !== "compatible");
      document.getElementById("modelInp").value = c.model || DEFAULT_MODELS[c.provider];
      document.getElementById("baseUrlInp").value = c.baseUrl || "";
      document.getElementById("apiKeyInp").value = c.apiKey || "";
      document.getElementById("rememberKeyChk").checked = !!c.remember;
      document.querySelectorAll("[data-cc-model]").forEach((b) => b.classList.toggle("is-on", b.dataset.ccModel === state.ccModel));
      const ccLbl = document.getElementById("ccStatusLabel");
      ccLbl.textContent = state.ccAvailable ? "● Installed" : "Not found";
      ccLbl.style.color = state.ccAvailable ? "var(--ok)" : "var(--text-3)";
      document.getElementById("useCcBtn").disabled = !state.ccAvailable;
      const agyLbl = document.getElementById("agyStatusLabel");
      const agyBtn = document.getElementById("useAgyBtn");
      agyLbl.textContent = state.agyAvailable ? "● Connected" : "Unavailable";
      agyLbl.style.color = state.agyAvailable ? "var(--ok)" : "var(--text-3)";
      agyBtn.disabled = !state.agyAvailable;
      document.getElementById("keyStatusPill").textContent = readyCc ? "Claude Code" : readyAgy ? "Antigravity" : readyApi ? c.provider : "Bridge";
      const dot = document.getElementById("engineDot");
      if (readyCc) {
        dot.className = "status-dot";
        document.getElementById("engineTag").textContent = "Claude Code";
        document.getElementById("engineSub").textContent = "Local login · " + state.ccModel;
        document.getElementById("generateBtn").textContent = "Run";
      } else if (readyAgy) {
        dot.className = "status-dot";
        document.getElementById("engineTag").textContent = "Antigravity";
        document.getElementById("engineSub").textContent = "Direct · " + state.agyModel;
        document.getElementById("generateBtn").textContent = "Run";
      } else if (readyApi) {
        dot.className = "status-dot";
        const name = c.provider === "anthropic" ? "Anthropic" : c.provider === "compatible" ? "Local / Compat" : "OpenAI";
        document.getElementById("engineTag").textContent = name;
        document.getElementById("engineSub").textContent = c.model || DEFAULT_MODELS[c.provider];
        document.getElementById("generateBtn").textContent = "Run";
      } else {
        dot.className = "status-dot blue";
        document.getElementById("engineTag").textContent = "Prompt Bridge";
        document.getElementById("engineSub").textContent = "ChatGPT / Claude web ready";
        document.getElementById("generateBtn").textContent = "Send";
      }
    };

    const setSideTab = (tab, forceOpen = true) => {
      if (tab === state.sideTab && state.leftOpen && !forceOpen) {
        state.leftOpen = false;
      } else {
        state.sideTab = tab;
        state.leftOpen = true;
      }
      leftSidebar.classList.toggle("is-closed", !state.leftOpen);
      document.getElementById("toggleLeftBtn").classList.toggle("is-on", state.leftOpen);
      document.querySelectorAll("[data-side]").forEach((b) => b.classList.toggle("is-on", state.leftOpen && b.dataset.side === state.sideTab));
      ["words", "ai", "layers", "media", "connect", "code"].forEach((id) => {
        document.getElementById("pane-" + id).classList.toggle("is-hidden", id !== state.sideTab);
      });
      if (state.sideTab === "media") loadMedia();
      if (state.sideTab === "words") loadWords();
      setTimeout(scaleFrames, 15);
    };

    const getEffectiveLook = () => {
      if (state.editScope === "all") return state.look;
      return state.lookByViewport[state.editScope] || state.look;
    };

    const setEditScope = (sc) => {
      state.editScope = sc;
      document.querySelectorAll("[data-edit-scope]").forEach((b) => b.classList.toggle("is-on", b.dataset.editScope === sc));
      ["desktop", "tablet", "mobile"].forEach((t) => {
        const lbl = document.getElementById("lbl-" + t);
        if (lbl) lbl.classList.toggle("is-target", sc === t);
      });
      renderWardrobe();
      broadcastSelection(false);
    };

    const broadcastSelection = (scroll = false) => {
      if (!catalog) return;
      const slot = state.activeSlot;
      const list = catalog.variants[slot] || [];
      const mkBadge = (vp) => {
        const lk = (vp && state.lookByViewport[vp]) || state.look;
        const ov = vp && state.lookOverrides[vp] && state.lookOverrides[vp][slot];
        const curId = lk[slot];
        const idx = Math.max(0, list.findIndex((v) => v.id === curId));
        const v = list[idx];
        const prefix = ov ? ("@" + vp + " · ") : "";
        return prefix + (catalog.slotLabels[slot] || slot) + " · " + (v ? v.name : curId) + " (" + (idx + 1) + "/" + list.length + ")";
      };
      postAll({ type: "htma-showroom-mode", enabled: true, pick: state.pickMode });
      postAll({
        type: "htma-active-slot",
        slot: state.pickMode ? slot : null,
        badge: mkBadge(null),
        badgesByViewport: { desktop: mkBadge("desktop"), tablet: mkBadge("tablet"), mobile: mkBadge("mobile") },
        scroll,
      });
    };

    const renderProofAndStats = (data) => {
      document.getElementById("mSrc").textContent = data.stats.htmaSourceLines + "L · " + data.stats.htmaEstTokens + "t";
      document.getElementById("compStat").textContent = data.stats.compressionRatio + "× · " + data.stats.compileMs + " ms";
      const c = data.proof.cols;
      const passed = data.proof.checks.filter((k) => k.status === "PASS").length;
      document.getElementById("gridPlan").textContent = "M:" + c.mobile + " T:" + c.tablet + " D:" + c.desktop;
      document.getElementById("proofsSummaryTxt").textContent = passed + "/" + data.proof.checks.length + " contrast checks pass";
      document.getElementById("proofDot").className = "status-dot" + (passed === data.proof.checks.length ? "" : " warn");
      proofList.innerHTML = data.proof.checks.map((k) =>
        '<div class="chk ' + (k.status === "WARN" ? "warn" : "") + '"><span class="chk-dot"></span><span>' + escHtml(k.label) + '</span></div>'
      ).join("");
    };

    const renderWardrobe = () => {
      if (!catalog) return;
      const effLook = getEffectiveLook();
      const sc = state.editScope;
      const curOv = sc === "all" ? {} : (state.lookOverrides[sc] || {});
      const ovKeysCount = Object.keys(curOv).length;
      document.getElementById("editScopeHint").textContent = sc === "all"
        ? "Editing shared base (all devices)"
        : ("Editing @" + sc + (ovKeysCount ? " · " + ovKeysCount + " override" + (ovKeysCount === 1 ? "" : "s") : " · inherits All"));
      document.getElementById("resetScopeBtn").classList.toggle("is-hidden", sc === "all" || ovKeysCount === 0);

      // Show override counts on artboard labels
      [["desktop", "Desktop", "1440 × 900"], ["tablet", "Tablet", "768 × 1024"], ["mobile", "Mobile", "390 × 844"]].forEach(([t, label, dims]) => {
        const el = document.getElementById("lbl-" + t);
        if (!el) return;
        const n = Object.keys(state.lookOverrides[t] || {}).length;
        el.innerHTML = '<strong>' + label + (n ? ' <span class="ov-tag-inline" style="color:var(--accent);font-size:10px;">@' + t + ':' + n + '</span>' : '') + '</strong><span>' + dims + '</span>';
      });

      const slotLabelFor = (slot) => slot === "products" ? (state.siteLabels.itemsLabel || catalog.slotLabels[slot]) : (catalog.slotLabels[slot] || slot);
      document.getElementById("slotList").innerHTML = catalog.slotOrder.map((slot) => {
        const list = catalog.variants[slot];
        const curId = effLook[slot];
        const idx = Math.max(0, list.findIndex((v) => v.id === curId));
        const v = list[idx];
        const hasAnyOv = ["desktop", "tablet", "mobile"].some((t) => state.lookOverrides[t] && state.lookOverrides[t][slot]);
        return '<button type="button" class="layer-row ' + (slot === state.activeSlot ? "is-on" : "") + '" data-pick-slot="' + slot + '">' +
          '<span class="layer-left"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35">' + (SLOT_ICONS[slot] || "") + '</svg><span>' + escHtml(slotLabelFor(slot)) + '</span>' + (hasAnyOv ? '<span class="ov-dot" title="Has device-specific override"></span>' : '') + '</span>' +
          '<span class="layer-right">' + escHtml(v ? v.name : curId) + '</span></button>';
      }).join("");

      const slot = state.activeSlot;
      const list = catalog.variants[slot] || [];
      const curId = effLook[slot];
      const idx = Math.max(0, list.findIndex((v) => v.id === curId));
      const v = list[idx] || {};
      const slotOverridden = sc !== "all" && !!curOv[slot];
      document.getElementById("ccSlot").textContent = slotLabelFor(slot);
      document.getElementById("ccName").textContent = v.name || curId;
      document.getElementById("ccTag").textContent = v.tagline || "";
      document.getElementById("ccRatio").textContent = (idx + 1) + " / " + list.length;
      document.getElementById("stepCount").textContent = (idx + 1) + " of " + list.length;
      const ovBadge = document.getElementById("varOvBadge");
      ovBadge.textContent = "@" + sc;
      ovBadge.classList.toggle("is-hidden", !slotOverridden);
      document.getElementById("resetSlotBtn").classList.toggle("is-hidden", !slotOverridden);

      document.getElementById("wireGrid").innerHTML = list.map((item) =>
        '<button type="button" class="wire-card ' + (item.id === curId ? "is-on" : "") + '" data-set-var="' + item.id + '">' +
        '<svg viewBox="0 0 96 32" fill="none">' + item.wire + '</svg>' +
        '<span class="wire-name">' + escHtml(item.name) + '</span></button>'
      ).join("");

      document.getElementById("swatchBar").innerHTML = Object.values(catalog.presets).map((p) =>
        '<button type="button" class="swatch ' + (state.theme.preset === p.id ? "is-on" : "") + '" data-preset="' + p.id + '" title="' + escHtml(p.name) + '" style="background:linear-gradient(135deg,' + p.bg + ' 48%,' + p.accent + ' 52%)"></button>'
      ).join("");
      const activePreset = catalog.presets[state.theme.preset];
      document.getElementById("themeName").textContent = activePreset ? activePreset.name : "Custom";

      document.getElementById("dialContainer").innerHTML = Object.entries(catalog.dials).map(([dial, opts]) => {
        const dialOv = sc !== "all" && !!curOv[dial];
        const label = dial === "fontStyle" ? "Font" : dial[0].toUpperCase() + dial.slice(1);
        return '<div class="prop-row"><span class="prop-lbl">' + label + (dialOv ? ' <span class="ov-dot"></span>' : '') + '</span><div class="dial-seg">' +
          opts.map((o) => '<button type="button" class="dial-btn ' + (effLook[dial] === o.id ? "is-on" : "") + '" data-dial="' + dial + '" data-val="' + o.id + '">' + escHtml(o.name) + '</button>').join("") +
          '</div></div>';
      }).join("");

      const ct = catalog.contracts[slot] || { reads: [], emits: [], guarantees: [] };
      document.getElementById("contractBox").innerHTML =
        '<div class="meta-line"><b>Reads</b><span>' + escHtml(ct.reads.join(", ") || "none") + '</span></div>' +
        '<div class="meta-line"><b>Emits</b><span>' + escHtml(ct.emits.join(", ") || "none") + '</span></div>' +
        '<div class="meta-line"><b>Proof</b><span>' + escHtml(ct.guarantees.join(" · ")) + '</span></div>';
    };

    const reloadFrames = () => {
      const v = Date.now();
      const vps = ["desktop", "tablet", "mobile"];
      frames.forEach((f, idx) => { f.src = "/app/index.html?showroom=1&vp=" + vps[idx] + "&v=" + v + (state.xray ? "&xray=1" : ""); });
    };

    const applyCompiledResponse = (data, reload = false) => {
      state.source = data.source;
      state.autosave = data.autosave;
      if (data.fileName) showFileName(data.fileName);
      state.look = data.look;
      state.lookOverrides = data.lookOverrides || { desktop: {}, tablet: {}, mobile: {} };
      state.lookByViewport = data.lookByViewport || { desktop: data.look, tablet: data.look, mobile: data.look };
      state.theme = data.theme;
      if (data.siteKind) state.siteKind = data.siteKind;
      if (data.siteLabels) state.siteLabels = data.siteLabels;
      if (data.appName) {
        state.appName = data.appName;
        document.getElementById("activeAppTag").textContent = data.appName;
      }
      document.getElementById("activeKindTag").textContent = state.siteLabels.label || state.siteKind || "Store";
      editor.value = state.source;
      renderProofAndStats(data);
      renderWardrobe();
      syncDirtyUI();
      if (state.sideTab === "media") loadMedia();
      if (state.sideTab === "words" && !data.typed) loadWords();
      if (reload || data.reloadRequired) reloadFrames();
      else {
        postAll({ type: "htma-hot-swap", ...data.hotSwapPayload });
        broadcastSelection(false);
      }
    };

    const applyPatch = async (lookPatch, themePatch, note = "", { viewport = state.editScope, resetKeys = [] } = {}) => {
      state.undoStack.push(state.source);
      if (state.undoStack.length > 60) state.undoStack.shift();
      state.redoStack = [];
      const res = await fetch("/api/patch", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ lookPatch, themePatch, viewport, resetKeys }),
      });
      const data = await res.json();
      if (!data.ok) { toast(data.error); return; }
      applyCompiledResponse(data, false);
      if (note) document.getElementById("lastAction").textContent = (viewport !== "all" ? "@" + viewport + " " : "") + note;
    };

    const compileRawSource = async (src, pushUndo = false, reload = true) => {
      if (pushUndo) { state.undoStack.push(state.source); state.redoStack = []; }
      const res = await fetch("/api/compile", { method: "POST", headers: { "content-type": "text/plain" }, body: src });
      const data = await res.json();
      if (!data.ok) { toast("Syntax: " + data.error); return; }
      applyCompiledResponse(data, reload);
    };

    const keepNote = () => (state.autosave ? "" : " Press Save to keep it.");
    const showFileName = (name) => { state.fileName = name; document.getElementById("fileTag").textContent = name; document.getElementById("codeFile").textContent = name; };

    // ---- Guide: the questions that lead to a design, shown over the studio ----
    const shell = document.querySelector(".shell"), guide = document.getElementById("guide"), guideBtn = document.getElementById("guideBtn");
    const showGuide = (on) => {
      if (on && !guide.src) guide.src = "/taste/index.html";
      shell.classList.toggle("is-guiding", on);
      document.querySelector(".workspace").inert = on;
      guideBtn.textContent = !on ? "New site" : state.isExample ? "Skip and use the example" : "Back to my site";
      if (!on) setTimeout(scaleFrames, 15);
    };
    guideBtn.addEventListener("click", async () => { await flushWords(); showGuide(!shell.classList.contains("is-guiding")); });

    // ---- Words ----
    const words = { pending: null, timer: 0, open: new Set(["Top of the page"]), last: "" };
    const setText = async (path, value, typed) => {
      const prev = state.source;
      const res = await fetch("/api/text", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path, value }) });
      const data = await res.json();
      if (!data.ok) { toast(data.error); return; }
      // Typing in one field is one undo step.
      if (!typed || words.last !== path) { state.undoStack.push(prev); state.redoStack = []; }
      words.last = typed ? path : "";
      applyCompiledResponse({ ...data, typed }, false);
    };
    const flushWords = async () => {
      clearTimeout(words.timer);
      const p = words.pending; words.pending = null;
      if (p) await setText(p.path, p.value, true);
    };
    const wordField = (f, slot) => {
      const box = document.createElement("div"), label = document.createElement("label"), inp = document.createElement(f.long ? "textarea" : "input");
      box.className = "field"; label.textContent = f.label; inp.id = "w-" + f.path; label.htmlFor = inp.id; inp.value = f.value;
      inp.addEventListener("focus", () => { if (state.activeSlot !== slot) { state.activeSlot = slot; renderWardrobe(); broadcastSelection(true); } });
      inp.addEventListener("input", () => { words.pending = { path: f.path, value: inp.value }; clearTimeout(words.timer); words.timer = setTimeout(flushWords, 300); });
      inp.addEventListener("blur", () => { flushWords(); words.last = ""; });
      box.append(label, inp);
      return box;
    };
    const wordBtn = (text, job) => { const b = document.createElement("button"); b.type = "button"; b.className = "mini-btn"; b.textContent = text; b.onclick = async () => { await flushWords(); job(); }; return b; };
    const loadWords = async () => {
      const { groups } = await (await fetch("/api/text")).json();
      const items = groups.filter((g) => g.item !== undefined);
      document.getElementById("wordList").replaceChildren(...groups.map((g) => {
        const d = document.createElement("details"), s = document.createElement("summary"), body = document.createElement("div");
        const key = g.item === undefined ? g.title : "item" + g.item;
        s.textContent = g.title; body.className = "word-body"; d.className = g.item === undefined ? "" : "word-item"; d.dataset.slot = g.slot; d.open = words.open.has(key);
        d.addEventListener("toggle", () => { if (d.open) words.open.add(key); else words.open.delete(key); });
        body.append(...g.fields.map((f) => wordField(f, g.slot)));
        if (g.item !== undefined && items.length > 1) body.append(wordBtn("Remove this item", () => { words.open.delete(key); setText("product." + g.item + ".remove"); }));
        if (g.item === undefined && g.slot === "products") body.append(wordBtn("Add an item", () => { words.open.add("item" + items.length); setText("product.add"); }));
        d.append(s, body);
        return d;
      }));
    };
    document.getElementById("wordsAiBtn").addEventListener("click", async () => {
      await flushWords();
      document.getElementById("promptBox").value = "Rewrite all the words on this page for my business. Keep the design, colours, photos and layout as they are.\\n\\nMy business: " + state.appBrand() + "\\n" + (state.idea ? "In my own words: " + state.idea + "\\n" : "What we do: \\n") + "\\nDon't make up prices, reviews, awards, addresses or opening hours. Write [add price] style notes where I need to fill something in.";
      document.querySelector('[data-scope="refine"]').click();
      setSideTab("ai", true);
      document.getElementById("promptBox").focus();
    });
    state.appBrand = () => (/^\\s*brand:\\s*"([^"]*)"/m.exec(state.source) || [])[1] || state.appName;

    // ---- Photos ----
    const media = { slots: [], hits: [], busy: false, placed: null };
    const mPane = document.getElementById("pane-media"), mSlot = document.getElementById("mediaSlot");
    const mediaRun = async (say, job) => {
      if (media.busy) return;
      const msg = document.getElementById("mediaMsg");
      media.busy = true; mPane.setAttribute("aria-busy", "true"); msg.textContent = say;
      try { msg.textContent = (await job()) || ""; } catch (err) { msg.textContent = err.message; }
      media.busy = false; mPane.removeAttribute("aria-busy");
    };
    const mediaPost = async (url, body) => {
      const isFile = body instanceof Blob;
      const res = await fetch(url, { method: "POST", headers: { "content-type": isFile ? "application/octet-stream" : "application/json" }, body: isFile ? body : JSON.stringify(body) });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      return data;
    };
    const photoGrid = (id, items) => document.getElementById(id).replaceChildren(...items.map((it) => {
      const b = document.createElement("button"), img = new Image();
      b.type = "button"; b.className = "photo"; b.title = it.title;
      img.referrerPolicy = "no-referrer"; img.loading = "lazy"; img.alt = "Use photo: " + it.title; img.src = it.src;
      // The free photo service can time out the first time it prepares a picture.
      img.onerror = () => { img.onerror = null; setTimeout(() => { img.src = it.src + "?retry=1"; }, 4000); };
      b.append(img); b.onclick = it.pick;
      return b;
    }));
    const slotLabel = () => (media.slots.find((s) => s.id === mSlot.value) || {}).label;
    const syncClearBtn = () => document.getElementById("mediaClearBtn").classList.toggle("is-hidden", !(media.slots.find((s) => s.id === mSlot.value) || {}).image);
    const loadMedia = async () => {
      const data = await (await fetch("/api/media")).json();
      const keep = mSlot.value;
      media.slots = data.slots;
      mSlot.replaceChildren(...data.slots.map((s) => new Option(s.label + (s.image ? "  ✓" : ""), s.id)));
      if (data.slots.some((s) => s.id === keep)) mSlot.value = keep;
      syncClearBtn();
      photoGrid("mediaMine", data.files.map((f) => ({ src: "/app/images/" + f, title: f, pick: () => placeOne({ file: f }) })));
      document.getElementById("mediaKeyBox").querySelector("summary").textContent = data.source === "Pixabay" ? "Change your Pixabay key" : "Get more and better photos (free)";
    };
    const placePhotos = async (places) => {
      const prev = state.source;
      const data = await mediaPost("/api/media/place", { places });
      state.undoStack.push(prev); state.redoStack = [];
      media.placed = data.placed;
      state.activeSlot = data.placed[0].target.replace(/^product:.*/, "products");
      applyCompiledResponse(data, true);
      return data;
    };
    const placeOne = (pick) => mediaRun("Adding the photo…", async () => { const where = slotLabel(); await placePhotos([{ target: mSlot.value, ...pick }]); return "Added to: " + where + "." + keepNote(); });
    // Some styles have no room for photos. Look at the real page and say so.
    const checkPlaced = (frame) => {
      if (!media.placed || !frame.offsetWidth) return;
      const imgs = [...frame.contentDocument.querySelectorAll("img")];
      const lost = media.placed.find((p) => p.path && !imgs.some((i) => i.getAttribute("src") === p.path && i.offsetWidth));
      media.placed = null;
      if (lost) {
        state.activeSlot = lost.target.replace(/^product:.*/, "products");
        renderWardrobe();
        document.getElementById("mediaMsg").textContent = "Added, but the “" + document.getElementById("ccName").textContent + "” style doesn't show this photo. Pick another style on the right.";
      }
      broadcastSelection(true);
    };
    // Redrawing keeps pages fast and drops hidden details such as where a phone photo was taken.
    const tidyPhoto = async (file) => {
      if (file.type === "image/gif") return file;
      const bmp = await createImageBitmap(file).catch(() => { throw new Error(file.name + " can't be opened here. Save it as JPG or PNG and try again."); });
      const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise((done) => c.toBlob(done, ["image/png", "image/webp"].includes(file.type) ? file.type : "image/jpeg", 0.86));
    };
    const addPhotos = (files) => mediaRun("Adding your photos…", async () => {
      let n = 0; const bad = [];
      for (const f of files) {
        try { await mediaPost("/api/media/upload?name=" + encodeURIComponent(f.name), await tidyPhoto(f)); n++; } catch (err) { bad.push(err.message); }
      }
      await loadMedia();
      return [n ? "Added " + n + (n === 1 ? " photo" : " photos") + ". Click one to put it on the page." : "", ...bad].join(" ").trim();
    });
    mSlot.addEventListener("change", syncClearBtn);
    document.getElementById("mediaClearBtn").addEventListener("click", () => mediaRun("Removing…", async () => { await placePhotos([{ target: mSlot.value }]); return "Photo removed from the page."; }));
    document.getElementById("mediaUploadBtn").addEventListener("click", () => document.getElementById("mediaFile").click());
    document.getElementById("mediaFile").addEventListener("change", (e) => { const files = [...e.target.files]; e.target.value = ""; if (files.length) addPhotos(files); });
    mPane.addEventListener("dragover", (e) => { e.preventDefault(); mPane.classList.add("is-drop"); });
    mPane.addEventListener("dragleave", () => mPane.classList.remove("is-drop"));
    mPane.addEventListener("drop", (e) => { e.preventDefault(); mPane.classList.remove("is-drop"); if (e.dataTransfer.files.length) addPhotos([...e.dataTransfer.files]); });
    document.getElementById("mediaSearch").addEventListener("submit", (e) => {
      e.preventDefault();
      const q = document.getElementById("mediaQuery").value;
      mediaRun("Searching…", async () => {
        const data = await mediaPost("/api/media/search", { q });
        media.hits = data.hits;
        photoGrid("mediaStock", data.hits.map((h) => ({ src: h.thumb, title: h.title, pick: () => placeOne({ stock: h.id }) })));
        const from = document.getElementById("mediaFrom");
        from.textContent = data.source; from.href = data.source === "Pixabay" ? "https://pixabay.com/" : "https://openverse.org/";
        document.getElementById("mediaMore").classList.toggle("is-hidden", !data.hits.length);
        return data.hits.length ? "Click a photo to put it in: " + slotLabel() + "." : "No photos found. Try a simpler word.";
      });
    });
    document.getElementById("mediaFillBtn").addEventListener("click", () => mediaRun("Downloading photos. This can take up to a minute…", async () => {
      const pool = [...media.hits];
      const places = media.slots.filter((s) => !s.image).map((s) => {
        const wide = s.id.startsWith("product") ? 0 : Math.max(0, pool.findIndex((h) => h.w > h.h));
        const hit = pool.splice(wide, 1)[0];
        return hit && { target: s.id, stock: hit.id };
      }).filter(Boolean);
      if (!places.length) return "Every spot already has a photo. Choose a spot above to change one.";
      const data = await placePhotos(places);
      return "Added " + data.placed.length + " photos" + (data.failed ? ". " + data.failed + " couldn't be downloaded" : "") + "." + keepNote();
    }));
    document.getElementById("mediaKeyBtn").addEventListener("click", () => mediaRun("Checking the key…", async () => {
      const inp = document.getElementById("mediaKey");
      await mediaPost("/api/media/key", { key: inp.value });
      const removed = !inp.value.trim(); inp.value = ""; await loadMedia();
      return removed ? "Key removed." : "Key works. Searches now use Pixabay.";
    }));

    const stepVariant = (delta) => {
      if (!catalog) return;
      const list = catalog.variants[state.activeSlot];
      if (!list || !list.length) return;
      const eff = getEffectiveLook();
      const idx = Math.max(0, list.findIndex((v) => v.id === eff[state.activeSlot]));
      const next = list[(idx + delta + list.length) % list.length];
      applyPatch({ [state.activeSlot]: next.id }, null, catalog.slotLabels[state.activeSlot] + " → " + next.name);
    };

    const stepSlot = (delta) => {
      if (!catalog) return;
      const order = catalog.slotOrder;
      const idx = Math.max(0, order.indexOf(state.activeSlot));
      state.activeSlot = order[(idx + delta + order.length) % order.length];
      renderWardrobe();
      broadcastSelection(true);
      document.getElementById("lastAction").textContent = "Selected " + catalog.slotLabels[state.activeSlot];
    };

    const doUndo = async () => { if (!state.undoStack.length) return; state.redoStack.push(state.source); await compileRawSource(state.undoStack.pop(), false, true); toast("Undid"); };
    const doRedo = async () => { if (!state.redoStack.length) return; state.undoStack.push(state.source); await compileRawSource(state.redoStack.pop(), false, true); toast("Redid"); };
    const doSave = async () => {
      await flushWords();
      const res = await fetch("/api/save", { method: "POST" });
      const data = await res.json();
      if (!data.ok) { toast("Save failed: " + data.error); return; }
      state.savedSource = state.source; state.autosave = data.autosave; state.isExample = false; showFileName(data.fileName);
      syncDirtyUI(); toast("Saved " + data.fileName);
    };
    const doExport = async () => {
      await flushWords();
      const res = await fetch("/api/export", { method: "POST" });
      const data = await res.json();
      if (!data.ok) { toast("Export failed: " + data.error); return; }
      document.getElementById("lastAction").textContent = "Exported " + data.outDir;
      toast("Your website is ready in " + data.outDir);
    };

    const runInstantStyle = async (promptText) => {
      const q = (promptText || document.getElementById("promptBox").value).trim();
      if (!q) { toast("Type a style prompt first"); return; }
      pushFeed("user", "You", "Instant", escHtml(q));
      state.undoStack.push(state.source); state.redoStack = [];
      const res = await fetch("/api/ai/instant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: q }) });
      const data = await res.json();
      if (!data.ok) { pushFeed("err", "Error", "Instant", escHtml(data.error)); return; }
      applyCompiledResponse(data, !!data.reloadRequired);
      pushFeed("ai", "Style Matcher", data.stats.compileMs + "ms", escHtml(data.summary));
      document.getElementById("lastAction").textContent = data.summary;
    };

    const describeCurrentSite = () => {
      const kind = (state.siteLabels && state.siteLabels.label) || state.siteKind || "Site";
      const preset = (catalog && catalog.presets && catalog.presets[state.theme.preset] && catalog.presets[state.theme.preset].name) || state.theme.preset || "Custom";
      return "Updated to <b>" + escHtml(state.appName) + "</b> (" + escHtml(kind) + " · " + escHtml(preset) + ") — preview refreshed across all 3 devices.";
    };

    const runAntigravityPrompt = async (q) => {
      const btn = document.getElementById("generateBtn");
      btn.disabled = true; btn.textContent = "Sending...";
      const userMsg = document.createElement("div");
      userMsg.className = "chat-msg user";
      userMsg.innerHTML = '<div class="chat-meta"><strong>You</strong><span class="agy-mode">Antigravity · ' + escHtml(state.scope) + '</span></div><div>' + escHtml(q) + '</div>';
      chatFeed.appendChild(userMsg);
      chatFeed.scrollTop = chatFeed.scrollHeight;
      const modeSpan = userMsg.querySelector(".agy-mode");
      const statusEl = document.createElement("div");
      statusEl.className = "chat-msg ai";
      statusEl.innerHTML = '<div class="chat-meta"><strong>Antigravity (' + escHtml(state.agyModel) + ')</strong><span class="agy-st">Starting...</span></div><div class="agy-body">Editing <code>' + escHtml(state.fileName) + '</code> — preview updates automatically when saved.</div>';
      chatFeed.appendChild(statusEl);
      chatFeed.scrollTop = chatFeed.scrollHeight;
      const stSpan = statusEl.querySelector(".agy-st");
      const bodyDiv = statusEl.querySelector(".agy-body");
      try {
        const res = await fetch("/api/antigravity/prompt", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ prompt: q, mode: state.scope, model: state.agyModel }),
        });
        const data = await res.json();
        if (!data.ok) {
          statusEl.className = "chat-msg err";
          stSpan.textContent = "Error";
          bodyDiv.textContent = data.error;
          return;
        }
        if (data.resolvedMode && modeSpan) {
          modeSpan.textContent = state.scope === "auto"
            ? ("Antigravity · auto → " + data.resolvedMode)
            : ("Antigravity · " + data.resolvedMode);
        }
        stSpan.textContent = "Running...";
        document.getElementById("lastAction").textContent = "Antigravity running (" + (data.resolvedMode || state.scope) + ")...";
        let polls = 0;
        const poll = async () => {
          polls++;
          if (polls > 96) { stSpan.textContent = "Timed out"; return; }
          try {
            const sr = await fetch("/api/antigravity/status?id=" + encodeURIComponent(data.conversationId));
            const sd = await sr.json();
            if (!sd.ok) { stSpan.textContent = "Check app"; return; }
            if (sd.runState === "RUN_STATE_IDLE") {
              stSpan.textContent = "Done";
              bodyDiv.innerHTML = (sd.summary ? escHtml(sd.summary) : describeCurrentSite()) + ' <span style="color:var(--ok);">· Live Sync</span>';
              document.getElementById("lastAction").textContent = "Antigravity finished · " + state.appName;
              return;
            }
            setTimeout(poll, 2200);
          } catch { setTimeout(poll, 3500); }
        };
        setTimeout(poll, 2200);
      } catch (err) {
        statusEl.className = "chat-msg err";
        stSpan.textContent = "Failed";
        bodyDiv.textContent = err.message;
      } finally {
        btn.disabled = false;
        syncConnUI();
      }
    };

    const runApiGenerate = async () => {
      const q = document.getElementById("promptBox").value.trim();
      if (!q) { toast("Describe the website or change first"); return; }
      const c = state.conn;
      if (c.mode === "antigravity" && state.agyAvailable) {
        await runAntigravityPrompt(q);
        return;
      }
      const useCc = c.mode === "claude-code" && state.ccAvailable;
      if (!useCc && (c.mode !== "api" || (c.provider !== "compatible" && !c.apiKey))) {
        toast("Connect Claude Code, Antigravity or an API key — or use Instant / Copy for Web");
        setSideTab("connect", true);
        return;
      }
      const btn = document.getElementById("generateBtn");
      btn.disabled = true; btn.textContent = "Working...";
      const engine = useCc ? "Claude Code" : c.provider;
      pushFeed("user", "You", state.scope, escHtml(q));
      try {
        const res = await fetch("/api/ai/generate", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify(useCc ? { provider: "claude-code", model: state.ccModel, prompt: q, mode: state.scope } : { provider: c.provider, apiKey: c.apiKey, baseUrl: c.baseUrl, model: c.model || DEFAULT_MODELS[c.provider], prompt: q, mode: state.scope }),
        });
        const data = await res.json();
        if (!data.ok) { pushFeed("err", engine, "Error", escHtml(data.error)); return; }
        state.undoStack.push(state.source); // read now, so edits made while waiting stay undoable
        state.redoStack = [];
        applyCompiledResponse(data, data.kind === "full");
        pushFeed("ai", engine, data.stats.compileMs + "ms", "Updated <b>" + escHtml(data.kind === "full" ? data.appName : "styles") + "</b> across all viewports.");
      } catch (err) {
        pushFeed("err", "Network", "Failed", escHtml(err.message));
      } finally { btn.disabled = false; syncConnUI(); }
    };

    const copyPromptPack = async () => {
      const q = document.getElementById("promptBox").value.trim() || "Restyle this site with a refined modern editorial aesthetic and WCAG-AA colors.";
      const res = await fetch("/api/ai/prompt-pack", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: q, mode: state.scope }) });
      const data = await res.json();
      if (!data.ok) { toast(data.error); return; }
      document.getElementById("pasteDrawer").classList.remove("is-hidden");
      try {
        await navigator.clipboard.writeText(data.promptPack);
        toast("Copied prompt for ChatGPT / Claude Web");
      } catch {
        document.getElementById("pasteBox").value = data.promptPack;
        toast("Prompt ready in box below");
      }
      document.getElementById("pasteBox").focus();
    };

    const applyPastedResponse = async () => {
      const raw = document.getElementById("pasteBox").value.trim();
      if (!raw) { toast("Paste ChatGPT / Claude response first"); return; }
      const prev = state.source;
      const res = await fetch("/api/ai/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ response: raw }) });
      const data = await res.json();
      if (!data.ok) { pushFeed("err", "Prompt Bridge", "Invalid", escHtml(data.error)); toast("Invalid HTMA / JSON response"); return; }
      state.undoStack.push(prev); state.redoStack = [];
      applyCompiledResponse(data, data.kind === "full");
      document.getElementById("pasteBox").value = "";
      document.getElementById("pasteDrawer").classList.add("is-hidden");
      pushFeed("ai", "Prompt Bridge", data.stats.compileMs + "ms", "Applied <b>" + escHtml(data.kind === "full" ? data.appName : "look/theme patch") + "</b> live.");
      toast("Applied AI response");
    };

    const loadTemplate = async (tplId) => {
      const prev = state.source;
      const res = await fetch("/api/template", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: tplId }) });
      const data = await res.json();
      if (!data.ok) { toast(data.error); return; }
      state.undoStack.push(prev); state.redoStack = [];
      document.querySelectorAll("[data-tpl]").forEach((b) => b.classList.toggle("is-on", b.dataset.tpl === tplId));
      applyCompiledResponse(data, true);
      toast("Loaded " + data.templateName);
    };

    const setPickMode = (pick) => {
      state.pickMode = pick;
      document.getElementById("toolPickBtn").classList.toggle("is-solid", pick);
      document.getElementById("toolInteractBtn").classList.toggle("is-solid", !pick);
      broadcastSelection(false);
    };

    const toggleXray = () => {
      state.xray = !state.xray;
      document.getElementById("xrayBtn").classList.toggle("is-on", state.xray);
      postAll({ type: "htma-xray", enabled: state.xray });
    };

    const handleShowroomKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { doSave(); return true; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { if (e.shiftKey) doRedo(); else doUndo(); return true; }
      if (e.key === "ArrowLeft") { stepVariant(-1); return true; }
      if (e.key === "ArrowRight") { stepVariant(1); return true; }
      if (e.key === "ArrowUp") { stepSlot(-1); return true; }
      if (e.key === "ArrowDown") { stepSlot(1); return true; }
      if (e.key === " ") { setPickMode(!state.pickMode); return true; }
      if (e.key === "x" || e.key === "X") { toggleXray(); return true; }
      if (/^[1-9]$/.test(e.key) && catalog) {
        const pick = (catalog.variants[state.activeSlot] || [])[Number(e.key) - 1];
        if (pick) applyPatch({ [state.activeSlot]: pick.id }, null, catalog.slotLabels[state.activeSlot] + " → " + pick.name);
        return true;
      }
      return false;
    };

    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); doSave(); return; }
      if (e.target && e.target.id === "promptBox" && (e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); runApiGenerate(); return; }
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (handleShowroomKey(e)) e.preventDefault();
    });

    window.addEventListener("message", (ev) => {
      const m = ev.data;
      if (!m || typeof m !== "object") return;
      if (m.type === "htma-select-slot" && m.slot && catalog && catalog.variants[m.slot]) {
        state.activeSlot = m.slot;
        state.rightOpen = true;
        rightInspector.classList.remove("is-closed");
        document.getElementById("toggleRightBtn").classList.add("is-on");
        if (state.sideTab === "words") {
          const d = document.querySelector('#wordList details[data-slot="' + m.slot + '"]');
          if (d) { d.open = true; d.scrollIntoView({ block: "nearest" }); }
        }
        if (m.viewport && ["desktop", "tablet", "mobile"].includes(m.viewport) && state.editScope !== "all") {
          setEditScope(m.viewport);
        } else {
          renderWardrobe();
          broadcastSelection(false);
        }
        document.getElementById("lastAction").textContent = (state.editScope !== "all" ? "@" + state.editScope + " " : "") + "Selected " + catalog.slotLabels[m.slot];
      }
      if (m.type === "htma-key") handleShowroomKey(m);
    });

    document.addEventListener("click", (e) => {
      const es = e.target.closest("[data-edit-scope]");
      if (es) { setEditScope(es.dataset.editScope); return; }
      const sb = e.target.closest("[data-side]");
      if (sb) { setSideTab(sb.dataset.side, false); return; }
      const idea = e.target.closest("[data-idea]");
      if (idea) { document.getElementById("promptBox").value = idea.dataset.idea; runInstantStyle(idea.dataset.idea); return; }
      const tpl = e.target.closest("[data-tpl]");
      if (tpl) { loadTemplate(tpl.dataset.tpl); return; }
      const sc = e.target.closest("[data-scope]");
      if (sc) { state.scope = sc.dataset.scope; document.querySelectorAll("[data-scope]").forEach((b) => b.classList.toggle("is-on", b.dataset.scope === state.scope)); return; }
      const am = e.target.closest("[data-agy-model]");
      if (am) { state.agyModel = am.dataset.agyModel; syncConnUI(); return; }
      const cm = e.target.closest("[data-cc-model]");
      if (cm) { state.ccModel = cm.dataset.ccModel; syncConnUI(); return; }
      const pb = e.target.closest("[data-prov]");
      if (pb) { state.conn.provider = pb.dataset.prov; state.conn.model = DEFAULT_MODELS[pb.dataset.prov]; syncConnUI(); return; }
      const cp = e.target.closest("[data-copy-target]");
      if (cp) { navigator.clipboard?.writeText(document.getElementById(cp.dataset.copyTarget)?.textContent || "").then(() => toast("Copied")); return; }
      const slotBtn = e.target.closest("[data-pick-slot]");
      if (slotBtn) { state.activeSlot = slotBtn.dataset.pickSlot; renderWardrobe(); broadcastSelection(true); return; }
      const varBtn = e.target.closest("[data-set-var]");
      if (varBtn) { applyPatch({ [state.activeSlot]: varBtn.dataset.setVar }, null, catalog.slotLabels[state.activeSlot] + " → " + varBtn.dataset.setVar); return; }
      const dialBtn = e.target.closest("[data-dial]");
      if (dialBtn) { applyPatch({ [dialBtn.dataset.dial]: dialBtn.dataset.val }, null, dialBtn.dataset.dial + ": " + dialBtn.dataset.val); return; }
      const presetBtn = e.target.closest("[data-preset]");
      if (presetBtn && catalog) {
        const p = catalog.presets[presetBtn.dataset.preset];
        if (p) applyPatch(null, { preset: p.id, bg: p.bg, bgDeep: p.bgDeep, surface: p.surface, border: p.border, text: p.text, muted: p.muted, accent: p.accent, accentText: p.accentText }, "Theme → " + p.name);
        return;
      }
      const viewBtn = e.target.closest("[data-view]");
      if (viewBtn) {
        state.view = viewBtn.dataset.view;
        state.zoom = "fit";
        document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("is-on", b.dataset.view === state.view));
        document.querySelectorAll(".board").forEach((b) => b.classList.toggle("is-hidden", state.view !== "all" && b.dataset.dev !== state.view));
        canvasWrap.classList.toggle("is-single", state.view !== "all");
        // Focus-editing ergonomics: picking Mobile/Tablet/Desktop view automatically targets that device's override scope!
        setEditScope(state.view);
        setTimeout(scaleFrames, 10);
      }
    });

    document.getElementById("resetSlotBtn").addEventListener("click", () => {
      if (state.editScope === "all") return;
      applyPatch({}, null, "Reset " + state.activeSlot + " to All", { viewport: state.editScope, resetKeys: [state.activeSlot] });
      toast("Reset " + catalog.slotLabels[state.activeSlot] + " to shared base");
    });
    document.getElementById("resetScopeBtn").addEventListener("click", () => {
      if (state.editScope === "all") return;
      const keys = Object.keys(state.lookOverrides[state.editScope] || {});
      if (!keys.length) return;
      applyPatch({}, null, "Cleared @" + state.editScope + " overrides", { viewport: state.editScope, resetKeys: keys });
      toast("Cleared @" + state.editScope + " overrides");
    });

    document.getElementById("toggleLeftBtn").addEventListener("click", () => {
      state.leftOpen = !state.leftOpen;
      leftSidebar.classList.toggle("is-closed", !state.leftOpen);
      document.getElementById("toggleLeftBtn").classList.toggle("is-on", state.leftOpen);
      document.querySelectorAll("[data-side]").forEach((b) => b.classList.toggle("is-on", state.leftOpen && b.dataset.side === state.sideTab));
      setTimeout(scaleFrames, 15);
    });
    document.getElementById("toggleRightBtn").addEventListener("click", () => {
      state.rightOpen = !state.rightOpen;
      rightInspector.classList.toggle("is-closed", !state.rightOpen);
      document.getElementById("toggleRightBtn").classList.toggle("is-on", state.rightOpen);
      setTimeout(scaleFrames, 15);
    });
    document.getElementById("toolPickBtn").addEventListener("click", () => setPickMode(true));
    document.getElementById("toolInteractBtn").addEventListener("click", () => setPickMode(false));
    document.getElementById("zoomOutBtn").addEventListener("click", () => setZoomStep(-1));
    document.getElementById("zoomInBtn").addEventListener("click", () => setZoomStep(1));
    document.getElementById("zoomLbl").addEventListener("click", () => { state.zoom = "fit"; scaleFrames(); });
    document.getElementById("goConnectBtn").addEventListener("click", () => setSideTab("connect", true));
    document.getElementById("useAgyBtn").addEventListener("click", () => {
      if (!state.agyAvailable) return;
      state.conn.mode = "antigravity";
      syncConnUI();
      setSideTab("ai", true);
      toast("Antigravity connected (" + state.agyModel + ")");
    });
    document.getElementById("useCcBtn").addEventListener("click", () => {
      state.conn.mode = "claude-code";
      syncConnUI();
      setSideTab("ai", true);
      toast("Claude Code selected (" + state.ccModel + ")");
    });
    document.getElementById("useBridgeBtn").addEventListener("click", () => { state.conn.mode = "bridge"; syncConnUI(); setSideTab("ai", true); toast("Prompt Bridge active"); });
    document.getElementById("togglePasteBtn").addEventListener("click", () => document.getElementById("pasteDrawer").classList.toggle("is-hidden"));
    document.getElementById("saveConnBtn").addEventListener("click", () => {
      state.conn.model = document.getElementById("modelInp").value.trim() || DEFAULT_MODELS[state.conn.provider];
      state.conn.baseUrl = document.getElementById("baseUrlInp").value.trim();
      state.conn.apiKey = document.getElementById("apiKeyInp").value.trim();
      state.conn.remember = document.getElementById("rememberKeyChk").checked;
      state.conn.mode = (state.conn.provider === "compatible" || state.conn.apiKey) ? "api" : "bridge";
      if (state.conn.remember) localStorage.setItem(STORAGE_KEY, JSON.stringify(state.conn));
      else localStorage.removeItem(STORAGE_KEY);
      syncConnUI();
      toast(state.conn.mode === "api" ? "Engine activated" : "Enter a key or use Prompt Bridge");
      if (state.conn.mode === "api") setSideTab("ai", true);
    });
    document.getElementById("clearKeyBtn").addEventListener("click", () => {
      state.conn.apiKey = ""; state.conn.remember = false; state.conn.mode = "bridge";
      localStorage.removeItem(STORAGE_KEY); syncConnUI(); toast("Key cleared");
    });
    document.getElementById("generateBtn").addEventListener("click", runApiGenerate);
    document.getElementById("instantBtn").addEventListener("click", () => runInstantStyle());
    document.getElementById("copyPackBtn").addEventListener("click", copyPromptPack);
    document.getElementById("applyPasteBtn").addEventListener("click", applyPastedResponse);
    document.getElementById("prevVarBtn").addEventListener("click", () => stepVariant(-1));
    document.getElementById("nextVarBtn").addEventListener("click", () => stepVariant(1));
    document.getElementById("xrayBtn").addEventListener("click", toggleXray);
    document.getElementById("undoBtn").addEventListener("click", doUndo);
    document.getElementById("redoBtn").addEventListener("click", doRedo);
    document.getElementById("saveBtn").addEventListener("click", doSave);
    document.getElementById("exportBtn").addEventListener("click", doExport);
    document.getElementById("proofsToggle").addEventListener("click", () => proofList.classList.toggle("is-hidden"));

    let editTimer = null;
    editor.addEventListener("input", () => { clearTimeout(editTimer); editTimer = setTimeout(() => compileRawSource(editor.value, true, true), 260); });
    frames.forEach((f) => f.addEventListener("load", () => {
      broadcastSelection(false);
      if (state.xray) f.contentWindow && f.contentWindow.postMessage({ type: "htma-xray", enabled: true }, "*");
      checkPlaced(f);
    }));

    const startLiveSync = () => {
      try {
        const es = new EventSource("/api/events");
        es.addEventListener("file-updated", (ev) => {
          const data = JSON.parse(ev.data);
          state.savedSource = data.source;
          applyCompiledResponse(data, true);
          pushFeed("ai", "MCP / Disk Sync", "Reloaded", "Updated from external edit to <b>" + escHtml(state.fileName) + "</b>.");
          toast("Synced from disk");
        });
        es.addEventListener("site-opened", async () => {
          clearTimeout(words.timer); words.pending = null;
          await loadSite();
          state.undoStack = []; state.redoStack = []; syncDirtyUI();
          reloadFrames(); showGuide(false); setSideTab("words", true);
        });
        es.onerror = () => { document.getElementById("ssePill").innerHTML = '<span class="status-dot warn"></span>Reconnecting'; };
        es.onopen = () => { document.getElementById("ssePill").innerHTML = '<span class="status-dot"></span>Live Sync'; };
      } catch {}
    };

    const loadSite = async () => {
      const meta = await (await fetch("/api/source?meta=1")).json();
      state.source = meta.source; state.savedSource = meta.savedSource; state.autosave = meta.autosave;
      state.isExample = meta.isExample; state.idea = meta.idea;
      state.appName = meta.appName; state.look = meta.look;
      state.siteKind = meta.siteKind || "store"; state.siteLabels = meta.siteLabels || {};
      state.lookOverrides = meta.lookOverrides || { desktop: {}, tablet: {}, mobile: {} };
      state.lookByViewport = meta.lookByViewport || { desktop: meta.look, tablet: meta.look, mobile: meta.look };
      state.theme = meta.theme;
      editor.value = state.source;
      showFileName(meta.fileName);
      document.getElementById("activeAppTag").textContent = meta.appName;
      document.getElementById("activeKindTag").textContent = state.siteLabels.label || state.siteKind || "Store";
      renderProofAndStats(meta);
      renderWardrobe();
      syncDirtyUI();
    };

    (async () => {
      const [catRes, tplRes, connRes] = await Promise.all([
        fetch("/api/catalog"),
        fetch("/api/templates"),
        fetch("/api/connect-info"),
      ]);
      catalog = await catRes.json();
      const tpls = await tplRes.json();
      const connInfo = await connRes.json();

      document.getElementById("tplGrid").innerHTML = tpls.map((t) =>
        '<button type="button" class="tpl-item" data-tpl="' + t.id + '" title="' + escHtml(t.desc) + '"><span>' + escHtml(t.shortLabel || t.name.split(" ")[0]) + '</span><span>' + escHtml(t.badge.split(" ")[0]) + '</span></button>'
      ).join("");
      document.getElementById("mcpCmd").textContent = connInfo.claudeCodeCommand;
      document.getElementById("mcpJson").textContent = connInfo.claudeDesktopConfig;
      document.getElementById("mcpPrompt").textContent = connInfo.samplePrompt;
      state.agyAvailable = Boolean(connInfo.antigravity && connInfo.antigravity.available);
      if (state.agyAvailable && state.conn.mode !== "api") {
        state.conn.mode = "antigravity";
      }
      state.ccAvailable = Boolean(connInfo.claudeCode && connInfo.claudeCode.available);
      if (state.ccAvailable && !state.agyAvailable && state.conn.mode !== "api") state.conn.mode = "claude-code";

      await loadSite();
      if (state.isExample) showGuide(true);
      if (state.autosave) setSideTab("words", true);
      syncConnUI();
      startLiveSync();
      setTimeout(() => { scaleFrames(); broadcastSelection(false); }, 50);
    })();
  </script>
</body>
</html>`;

async function readBytes(req, max = MAX_IMAGE_BYTES) {
  const parts = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size <= max) parts.push(c); // keep draining so the browser gets the error message
  }
  if (size > max) throw new Error("That file is over 20 MB. Use a smaller one.");
  return Buffer.concat(parts);
}

const readBody = async (req) => (await readBytes(req)).toString("utf8");

function isAllowedSameOriginLocal(req) {
  const host = String(req.headers.host || "");
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const u = new URL(String(origin));
    return (u.hostname === "127.0.0.1" || u.hostname === "localhost") && u.host === host;
  } catch {
    return false;
  }
}

function isAllowedBaseUrl(urlStr) {
  if (!urlStr) return true;
  try {
    const u = new URL(urlStr);
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return true;
    return false;
  } catch {
    return false;
  }
}

const ROOT = resolve(import.meta.dirname, "..");

// Opens a web address or a folder with whatever the computer uses for it.
function openOnDesktop(target) {
  const cmd = { win32: "explorer", darwin: "open" }[process.platform] ?? "xdg-open";
  spawn(cmd, [target], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

// Without a file, the studio starts on the guide ("What do you want to make?").
// desktop: started by a person from a launcher, so open the browser and the exported folder for them.
export function startStudioServer(filePath, port = 4175, { desktop = false } = {}) {
  const sitesDir = resolve(process.env.HTMA_SITES || join(ROOT, "my-sites"));
  const siteFile = (site) => join(sitesDir, site, "site.app.htma");
  const listSites = () => (existsSync(sitesDir) ? readdirSync(sitesDir) : []).filter((s) => existsSync(siteFile(s)))
    .sort((a, b) => statSync(siteFile(b)).mtimeMs - statSync(siteFile(a)).mtimeMs);

  let abs = null, fileName = "example", imagesDir = null;
  let savedSource = STARTER_TEMPLATES.novastore.source;
  let source = savedSource;
  let compiled = compileHtmaApp(source);
  let watcher = null;
  let watchTimer = null;
  const isSite = () => Boolean(abs?.startsWith(sitesDir + sep));
  const save = () => { writeFileSync(abs, source, "utf8"); savedSource = source; };
  // Sites save themselves after every change. Files opened by hand wait for the Save button.
  const autosave = () => { if (isSite() && source !== savedSource) save(); };

  const openFile = (file) => {
    const text = readFileSync(file, "utf8"), next = compileHtmaApp(text);
    clearTimeout(watchTimer);
    watcher?.close();
    watcher = null;
    abs = resolve(file);
    fileName = isSite() ? basename(dirname(abs)) : basename(abs);
    imagesDir = join(dirname(abs), "images");
    source = savedSource = text;
    compiled = next;
    try {
      watcher = watch(abs, () => { clearTimeout(watchTimer); watchTimer = setTimeout(syncFromDiskAndBroadcast, 120); });
    } catch {}
  };

  // Never overwrites: a second site with the same name gets a number.
  const createSite = (name, text, idea = "") => {
    compileHtmaApp(text); // throws if the source is broken, before anything is written
    const base = String(name ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "my-site";
    let site = base;
    for (let n = 2; existsSync(join(sitesDir, site)); n++) site = `${base}-${n}`;
    mkdirSync(join(sitesDir, site), { recursive: true });
    writeFileSync(siteFile(site), text, "utf8");
    if (idea) writeFileSync(join(sitesDir, site, "idea.txt"), idea, "utf8");
    return site;
  };
  // Saving, photos and AI edits need a real file. The example gets one the first time.
  const needFile = () => { if (!abs) openFile(siteFile(createSite(compiled.model.brand, source))); };
  const readIdeaText = () => { try { return readFileSync(join(dirname(abs), "idea.txt"), "utf8"); } catch { return ""; } };

  if (filePath) openFile(filePath);
  const catalog = getCatalogPayload();
  const sseClients = new Set();

  const jsonResp = (res, code, payload) => {
    res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(payload));
  };

  const makePayload = (extra = {}) => ({
    ok: true,
    source,
    appName: compiled.model.name,
    siteKind: compiled.model.kind,
    siteLabels: compiled.model.labels,
    look: compiled.model.look,
    lookOverrides: compiled.model.lookOverrides,
    lookByViewport: compiled.model.lookByViewport,
    theme: compiled.model.theme,
    stats: compiled.stats,
    proof: compiled.proof,
    activeVariants: compiled.activeVariants,
    hotSwapPayload: compiled.hotSwapPayload,
    fileName,
    autosave: isSite(),
    ...extra,
  });

  function syncFromDiskAndBroadcast() {
    try {
      const diskSrc = readFileSync(abs, "utf8");
      if (diskSrc === savedSource) return false;
      const nextCompiled = compileHtmaApp(diskSrc);
      savedSource = diskSrc;
      source = diskSrc;
      compiled = nextCompiled;
      const msg = `event: file-updated\ndata: ${JSON.stringify(makePayload())}\n\n`;
      for (const client of sseClients) client.write(msg);
      return true;
    } catch {
      return false;
    }
  }

  const server = createServer(async (req, res) => {
    const reqUrl = req.url || "/";
    const [urlPath, qs] = reqUrl.split("?");
    const params = new URLSearchParams(qs || "");

    try {
      if (urlPath.startsWith("/api/") && !isAllowedSameOriginLocal(req)) {
        jsonResp(res, 403, { ok: false, error: "Forbidden cross-origin request." });
        return;
      }
      if (req.method === "POST") res.on("finish", () => { try { autosave(); } catch (err) { console.error("Couldn't save: " + err.message); } });
      if (/^\/(taste|htma)\/[\w-]+\.(html|mjs)$/.test(urlPath)) {
        const file = join(ROOT, urlPath);
        if (!existsSync(file)) { res.writeHead(404); res.end("Not found"); return; }
        res.writeHead(200, { "content-type": (urlPath.endsWith(".html") ? "text/html" : "text/javascript") + "; charset=utf-8", "cache-control": "no-store" });
        res.end(readFileSync(file));
        return;
      }
      if (urlPath === "/api/sites" && req.method === "GET") { jsonResp(res, 200, { ok: true, sites: listSites() }); return; }
      if (urlPath === "/api/sites/open" && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        if (body.site && !listSites().includes(body.site)) throw new Error("That site's folder is gone.");
        if (source !== savedSource) {
          if (abs && !isSite()) throw new Error(`Save ${fileName} first. It has changes that aren't saved.`);
          needFile();
          autosave();
        }
        const site = body.site || createSite(body.name, String(body.source ?? ""), String(body.idea ?? "").slice(0, 2000));
        openFile(siteFile(site));
        // Every open window moves to the new site, so none of them edits the wrong one.
        for (const client of sseClients) client.write("event: site-opened\ndata: {}\n\n");
        jsonResp(res, 200, { ok: true, site });
        return;
      }
      if (urlPath === "/api/text" && req.method === "GET") { jsonResp(res, 200, { ok: true, groups: listHtmaText(compiled.model) }); return; }
      if (urlPath === "/api/text" && req.method === "POST") {
        const { path, value } = JSON.parse(await readBody(req));
        const next = setHtmaText(source, path, value);
        compiled = compileHtmaApp(next);
        source = next;
        jsonResp(res, 200, makePayload());
        return;
      }
      if (urlPath === "/") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(STUDIO_HTML);
        return;
      }
      if (urlPath === "/api/events") {
        res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache", connection: "keep-alive" });
        res.write(": connected\n\n");
        sseClients.add(res);
        req.on("close", () => sseClients.delete(res));
        return;
      }
      if (urlPath === "/api/catalog") { jsonResp(res, 200, catalog); return; }
      if (urlPath === "/api/templates") { jsonResp(res, 200, getStarterTemplateList()); return; }
      if (urlPath === "/api/connect-info") {
        jsonResp(res, 200, { ...buildMcpConfigs(ROOT, abs ?? undefined), antigravity: getAntigravityEnvStatus(), claudeCode: { available: isClaudeCodeInstalled() } });
        return;
      }
      if (urlPath === "/api/antigravity/prompt" && req.method === "POST") {
        needFile();
        const payload = JSON.parse((await readBody(req)) || "{}");
        const created = await submitToAntigravity({
          activeFile: abs,
          userPrompt: String(payload.prompt || ""),
          mode: String(payload.mode || "auto"),
          currentSource: source,
          model: String(payload.model || "flash"),
        });
        jsonResp(res, 200, { ok: true, ...created });
        return;
      }
      if (urlPath === "/api/antigravity/status" && req.method === "GET") {
        const st = await getAntigravityConversationStatus(params.get("id") || "");
        if (st.runState === "RUN_STATE_IDLE") syncFromDiskAndBroadcast();
        jsonResp(res, 200, { ok: true, ...st });
        return;
      }
      if (urlPath === "/api/source") {
        if (params.get("meta") === "1") jsonResp(res, 200, makePayload({ savedSource, dirty: source !== savedSource, isExample: !abs, idea: abs ? readIdeaText() : "" }));
        else { res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }); res.end(source); }
        return;
      }
      if (urlPath === "/api/media" && req.method === "GET") {
        const { hero, promo, products } = compiled.model;
        const slots = [
          hero && { id: "hero", label: "Main picture at the top", image: hero.image },
          promo && { id: "promo", label: "Feature: " + (promo.title || "highlight"), image: promo.image },
          ...products.map((p, i) => ({ id: "product:" + i, label: p.name, image: p.image })),
        ].filter(Boolean).map((s) => ({ ...s, image: s.image || "" }));
        jsonResp(res, 200, { ok: true, slots, files: imagesDir ? listImages(imagesDir) : [], source: stockSource() });
        return;
      }
      if (urlPath === "/api/media/upload" && req.method === "POST") {
        const bytes = await readBytes(req);
        needFile();
        jsonResp(res, 200, { ok: true, file: saveImage(imagesDir, bytes, params.get("name")) });
        return;
      }
      if (urlPath === "/api/media/search" && req.method === "POST") {
        jsonResp(res, 200, { ok: true, ...(await searchStock(JSON.parse(await readBody(req)).q)) });
        return;
      }
      if (urlPath === "/api/media/key" && req.method === "POST") {
        await setPixabayKey(JSON.parse(await readBody(req)).key);
        jsonResp(res, 200, { ok: true });
        return;
      }
      if (urlPath === "/api/media/place" && req.method === "POST") {
        const places = JSON.parse(await readBody(req)).places.slice(0, 40);
        needFile();
        const forFile = abs;
        const got = await Promise.allSettled(places.map(async (p) => {
          if (p.stock) { const d = await downloadStock(imagesDir, p.stock); return { target: p.target, path: "images/" + d.file, alt: d.title }; }
          if (p.file && !listImages(imagesDir).includes(p.file)) throw new Error("That photo isn't in the images folder any more.");
          return { target: p.target, path: p.file ? "images/" + p.file : "", alt: "" };
        }));
        const placed = got.filter((g) => g.status === "fulfilled").map((g) => g.value);
        if (!placed.length) throw got[0]?.reason ?? new Error("Nothing to place.");
        if (abs !== forFile) throw new Error("Another site was opened while the photos were downloading, so they weren't placed.");
        // Read `source` only after the downloads, so edits made meanwhile are kept.
        const next = placed.reduce((src, p) => setHtmaImage(src, p.target, p.path, p.alt), source);
        compiled = compileHtmaApp(next);
        source = next;
        jsonResp(res, 200, makePayload({ placed, failed: got.length - placed.length, reloadRequired: true }));
        return;
      }
      if (urlPath.startsWith("/app/images/")) {
        const name = urlPath.slice("/app/images/".length);
        if (!imagesDir || !listImages(imagesDir).includes(name)) { res.writeHead(404); res.end("Not found"); return; }
        res.writeHead(200, { "content-type": IMAGE_TYPES[extname(name)], "cache-control": "max-age=3600", "x-content-type-options": "nosniff" });
        res.end(readFileSync(join(imagesDir, name)));
        return;
      }
      if (urlPath === "/api/patch" && req.method === "POST") {
        const payload = JSON.parse((await readBody(req)) || "{}");
        const nextSource = updateHtmaSourceLookAndTheme(source, {
          lookPatch: payload.lookPatch || {},
          themePatch: payload.themePatch || {},
          viewport: ["all", "desktop", "tablet", "mobile"].includes(payload.viewport) ? payload.viewport : "all",
          resetKeys: Array.isArray(payload.resetKeys) ? payload.resetKeys : [],
        });
        compiled = compileHtmaApp(nextSource);
        source = nextSource;
        jsonResp(res, 200, makePayload());
        return;
      }
      if (urlPath === "/api/compile" && req.method === "POST") {
        const body = await readBody(req);
        compiled = compileHtmaApp(body);
        source = body;
        jsonResp(res, 200, makePayload());
        return;
      }
      if (urlPath === "/api/template" && req.method === "POST") {
        const payload = JSON.parse((await readBody(req)) || "{}");
        const tpl = STARTER_TEMPLATES[payload.id];
        if (!tpl) { jsonResp(res, 404, { ok: false, error: `Unknown template '${payload.id}'.` }); return; }
        compiled = compileHtmaApp(tpl.source);
        source = tpl.source;
        jsonResp(res, 200, makePayload({ templateName: tpl.name, reloadRequired: true }));
        return;
      }
      if (urlPath === "/api/ai/prompt-pack" && req.method === "POST") {
        const payload = JSON.parse((await readBody(req)) || "{}");
        const reqMode = String(payload.mode || "auto");
        const effMode = reqMode === "auto" ? classifyPromptMode(String(payload.prompt || ""), source) : reqMode;
        const promptPack = buildWebPromptPack({ source, userPrompt: String(payload.prompt || ""), mode: effMode });
        jsonResp(res, 200, { ok: true, promptPack, resolvedMode: effMode });
        return;
      }
      if (urlPath === "/api/ai/instant" && req.method === "POST") {
        const payload = JSON.parse((await readBody(req)) || "{}");
        const resMatch = applyLocalStyleIntent(payload.prompt || "", source);
        source = resMatch.source;
        compiled = resMatch.compiled;
        jsonResp(res, 200, makePayload({ summary: resMatch.summary, kind: resMatch.kind, reloadRequired: !!resMatch.reloadRequired, lookPatch: resMatch.lookPatch, themePatch: resMatch.themePatch }));
        return;
      }
      if (urlPath === "/api/ai/apply" && req.method === "POST") {
        const payload = JSON.parse((await readBody(req)) || "{}");
        const ext = extractHtmaResponse(payload.response || "", source);
        source = ext.source;
        compiled = ext.compiled;
        jsonResp(res, 200, makePayload({ kind: ext.kind, reloadRequired: ext.kind === "full" }));
        return;
      }
      if (urlPath === "/api/ai/generate" && req.method === "POST") {
        const payload = JSON.parse((await readBody(req)) || "{}");
        const provider = ["openai", "anthropic", "compatible", "claude-code"].includes(payload.provider) ? payload.provider : "openai";
        const baseUrl = String(payload.baseUrl || "").trim();
        if (!isAllowedBaseUrl(baseUrl)) {
          jsonResp(res, 400, { ok: false, error: "API Base URL must use https:// (or http://localhost / http://127.0.0.1 for local models)." });
          return;
        }
        const reqMode = String(payload.mode || "auto");
        const effMode = reqMode === "auto" ? classifyPromptMode(String(payload.prompt || ""), source) : reqMode;
        const gen = await generateWithProvider({
          provider, apiKey: String(payload.apiKey || "").trim(), baseUrl, model: String(payload.model || "").trim(),
          userPrompt: String(payload.prompt || ""), currentSource: source, mode: effMode,
        });
        source = gen.source;
        compiled = gen.compiled;
        jsonResp(res, 200, makePayload({ kind: gen.kind, reloadRequired: gen.kind === "full" }));
        return;
      }
      if (urlPath === "/api/save" && req.method === "POST") {
        needFile();
        save();
        jsonResp(res, 200, { ok: true, fileName, autosave: isSite(), savedBytes: Buffer.byteLength(source, "utf8") });
        return;
      }
      if (urlPath === "/api/export" && req.method === "POST") {
        const slug = compiled.model.name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-") || "app";
        const outDir = isSite() ? join(dirname(abs), "website") : resolve("out", slug);
        mkdirSync(outDir, { recursive: true });
        writeFileSync(join(outDir, "index.html"), compiled.html, "utf8");
        writeFileSync(join(outDir, "styles.css"), compiled.css, "utf8");
        writeFileSync(join(outDir, "app.js"), compiled.appJs, "utf8");
        writeFileSync(join(outDir, "proof.json"), JSON.stringify({ stats: compiled.stats, proof: compiled.proof, look: compiled.model.look }, null, 2), "utf8");
        if (imagesDir) copyUsedImages(source, imagesDir, outDir);
        if (desktop) openOnDesktop(outDir);
        jsonResp(res, 200, { ok: true, outDir: outDir.startsWith(ROOT + sep) ? relative(ROOT, outDir) : outDir, generatedBytes: compiled.stats.generatedBytes });
        return;
      }
      if (urlPath === "/app/styles.css") { res.writeHead(200, { "content-type": "text/css; charset=utf-8" }); res.end(compiled.css); return; }
      if (urlPath === "/app/app.js") { res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" }); res.end(compiled.appJs); return; }
      if (urlPath === "/app/index.html" || urlPath === "/app/" || urlPath === "/app") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(compiled.html); return; }
      res.writeHead(404); res.end("Not found");
    } catch (err) {
      jsonResp(res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  server.on("close", () => {
    clearTimeout(watchTimer);
    watcher?.close();
    for (const c of sseClients) { try { c.end(); } catch {} }
    sseClients.clear();
  });

  server.listen(port, "127.0.0.1", () => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    console.log(desktop ? `HTMA is running at ${url}\nKeep this window open while you work. Close it to stop.` : `HTMA studio: ${url}  (${abs ?? "no file open"})`);
    if (desktop) openOnDesktop(url);
  });
  let tries = 0;
  if (desktop) server.on("error", (err) => { if (err.code === "EADDRINUSE" && tries++ < 20) server.listen(port + tries, "127.0.0.1"); else throw err; });
  return server;
}
