import { parseFitAxis, parseFluid, parseGridCols, parseInsetsRaw, parseOverflowAxis, splitTopLevelComma } from "./ir.mjs";
import { PRIMITIVES } from "./spec.mjs";

function escapeHtml(s) {
    return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function unquote(raw) {
    if (raw === undefined || raw === null)
        return undefined;
    return String(raw).trim().replace(/^["']|["']$/g, "");
}

function fluidToCssClamp(raw) {
    const f = parseFluid(raw);
    if (!f)
        return raw;
    const slope = (f.maxPx - f.minPx) / (f.vpMaxPx - f.vpMinPx);
    const intercept = f.minPx - slope * f.vpMinPx;
    const slopeVw = (slope * 100).toFixed(4);
    return `clamp(${f.minPx}px, calc(${intercept.toFixed(2)}px + ${slopeVw}vw), ${f.maxPx}px)`;
}

const SHADOW_PRESETS = {
    none: "none",
    sm: "0 1px 2px rgba(2, 6, 23, 0.35)",
    md: "0 6px 18px rgba(2, 6, 23, 0.38)",
    lg: "0 16px 40px rgba(2, 6, 23, 0.52)",
};

// Crisp built-in Lucide-style stroke SVG icons (zero external CDN/font deps!)
const ICONS = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/>',
    chart: '<path d="M4 19h16"/><path d="M7 16V9"/><path d="M12 16V5"/><path d="M17 16v-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74-.02-1.25.4-1.51 1z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    sparkles: '<path d="m12 3-1.9 5.8L4.3 10.7l5.8 1.9L12 18.4l1.9-5.8 5.8-1.9-5.8-1.9z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    cart: '<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h3l2.4 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H6"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};

function renderIconSvg(name, size = 18) {
    const body = ICONS[name] ?? ICONS.sparkles;
    return `<svg class="htma-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function renderProductArtSvg(title) {
    const t = title.toLowerCase();
    const accent = t.includes("headphone") || t.includes("audio")
        ? "#818CF8"
        : t.includes("keyboard") || t.includes("key")
            ? "#34D399"
            : t.includes("mic")
                ? "#F472B6"
                : t.includes("lamp")
                    ? "#FBBF24"
                    : t.includes("camera")
                        ? "#FB923C"
                        : "#38BDF8";
    const glyph = t.includes("headphone") || t.includes("audio")
        ? '<path d="M120 140v-22a40 40 0 0 1 80 0v22" fill="none" stroke="' + accent + '" stroke-width="10" stroke-linecap="round"/><rect x="108" y="130" width="24" height="44" rx="10" fill="' + accent + '"/><rect x="188" y="130" width="24" height="44" rx="10" fill="' + accent + '"/>'
        : t.includes("keyboard")
            ? '<rect x="78" y="102" width="164" height="68" rx="12" fill="none" stroke="' + accent + '" stroke-width="6"/><g fill="' + accent + '" fill-opacity="0.85"><rect x="96" y="118" width="18" height="12" rx="3"/><rect x="122" y="118" width="18" height="12" rx="3"/><rect x="148" y="118" width="18" height="12" rx="3"/><rect x="174" y="118" width="18" height="12" rx="3"/><rect x="200" y="118" width="24" height="12" rx="3"/><rect x="96" y="138" width="28" height="12" rx="3"/><rect x="132" y="138" width="58" height="12" rx="3"/><rect x="198" y="138" width="26" height="12" rx="3"/></g>'
            : t.includes("mic")
                ? '<rect x="140" y="74" width="40" height="68" rx="20" fill="' + accent + '" fill-opacity="0.9"/><path d="M124 128a36 36 0 0 0 72 0M160 164v24M136 188h48" fill="none" stroke="' + accent + '" stroke-width="7" stroke-linecap="round"/>'
                : t.includes("lamp")
                    ? '<path d="M122 108h76l-18-32h-40z" fill="' + accent + '"/><path d="M160 108v74M128 182h64" fill="none" stroke="' + accent + '" stroke-width="8" stroke-linecap="round"/>'
                    : t.includes("camera")
                        ? '<rect x="94" y="96" width="132" height="82" rx="14" fill="none" stroke="' + accent + '" stroke-width="7"/><circle cx="160" cy="137" r="24" fill="none" stroke="' + accent + '" stroke-width="7"/><circle cx="160" cy="137" r="10" fill="' + accent + '"/><rect x="122" y="80" width="32" height="16" rx="4" fill="' + accent + '"/>'
                        : '<rect x="86" y="78" width="148" height="92" rx="10" fill="none" stroke="' + accent + '" stroke-width="7"/><path d="M160 170v22M128 192h64" fill="none" stroke="' + accent + '" stroke-width="7" stroke-linecap="round"/><rect x="100" y="92" width="120" height="64" rx="4" fill="' + accent + '" fill-opacity="0.18"/>';
    const uid = escapeHtml(title.replace(/[^a-z0-9]/gi, "").slice(0, 12) || "p");
    return `<svg class="htma-product-svg" viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${escapeHtml(title)}">
  <defs>
    <radialGradient id="hg_${uid}" cx="50%" cy="46%" r="62%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0B1120" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="320" height="220" fill="url(#hg_${uid})"/>
  <circle cx="160" cy="128" r="76" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="1.5"/>
  ${glyph}
</svg>`;
}

function renderChartSvg(title) {
    return `<svg class="htma-chart-svg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(title)}">
  <defs>
    <linearGradient id="htmaArea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.02"/>
    </linearGradient>
    <linearGradient id="htmaLine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#818CF8"/>
    </linearGradient>
  </defs>
  <g stroke="#334155" stroke-opacity="0.55" stroke-width="1">
    <line x1="64" y1="92" x2="754" y2="92"/>
    <line x1="64" y1="172" x2="754" y2="172"/>
    <line x1="64" y1="252" x2="754" y2="252"/>
    <line x1="64" y1="332" x2="754" y2="332"/>
    <line x1="64" y1="395" x2="754" y2="395"/>
  </g>
  <g fill="#94A3B8" font-size="13" font-family="Inter, system-ui, sans-serif">
    <text x="28" y="42" fill="#F8FAFC" font-size="20" font-weight="600">${escapeHtml(title)}</text>
    <text x="28" y="64" fill="#94A3B8" font-size="13.5">Last 12 months · +24.8% YoY</text>
    <text x="52" y="96" text-anchor="end">$160k</text>
    <text x="52" y="176" text-anchor="end">$120k</text>
    <text x="52" y="256" text-anchor="end">$80k</text>
    <text x="52" y="336" text-anchor="end">$40k</text>
    <text x="64" y="424" text-anchor="middle">Jan</text>
    <text x="202" y="424" text-anchor="middle">Mar</text>
    <text x="340" y="424" text-anchor="middle">May</text>
    <text x="478" y="424" text-anchor="middle">Jul</text>
    <text x="616" y="424" text-anchor="middle">Sep</text>
    <text x="754" y="424" text-anchor="middle">Nov</text>
  </g>
  <path d="M64 330 C120 310, 152 268, 202 278 C252 288, 286 220, 340 210 C395 198, 428 245, 478 186 C528 130, 566 164, 616 128 C666 94, 704 112, 754 92 L754 395 L64 395 Z" fill="url(#htmaArea)"/>
  <path d="M64 330 C120 310, 152 268, 202 278 C252 288, 286 220, 340 210 C395 198, 428 245, 478 186 C528 130, 566 164, 616 128 C666 94, 704 112, 754 92" fill="none" stroke="url(#htmaLine)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <g fill="#0F172A" stroke="#38BDF8" stroke-width="2.5">
    <circle cx="202" cy="278" r="5"/>
    <circle cx="340" cy="210" r="5"/>
    <circle cx="478" cy="186" r="5"/>
    <circle cx="616" cy="128" r="5"/>
    <circle cx="754" cy="92" r="6" fill="#38BDF8"/>
  </g>
</svg>`;
}

function rulesToCssDecls(node, parentKind, rules, ir, isMobileTier = false, edgeFlags = { top: true, bottom: true, left: true, right: true }, parentReflowStack = false) {
    const decls = [];
    const map = new Map();
    for (const r of rules)
        map.set(r.key, r.valueRaw);
    const parentIsRow = parentKind === "row" && !parentReflowStack;
    const parentIsStack = parentReflowStack ||
        parentKind === null ||
        parentKind === "stack" ||
        parentKind === "header" ||
        parentKind === "nav" ||
        parentKind === "main" ||
        parentKind === "aside" ||
        parentKind === "footer" ||
        parentKind === "section" ||
        parentKind === "scroll";
    if (map.has("bg"))
        decls.push(`background-color: ${map.get("bg")};`);
    if (map.has("color"))
        decls.push(`color: ${map.get("color")};`);
    if (map.has("radius"))
        decls.push(`border-radius: ${map.get("radius")};`);
    if (map.has("border"))
        decls.push(`border: ${map.get("border")};`);
    if (map.has("borderBottom"))
        decls.push(`border-bottom: ${map.get("borderBottom")};`);
    if (map.has("borderRight"))
        decls.push(`border-right: ${map.get("borderRight")};`);
    if (map.has("borderTop"))
        decls.push(`border-top: ${map.get("borderTop")};`);
    if (map.has("shadow")) {
        const s = map.get("shadow");
        decls.push(`box-shadow: ${SHADOW_PRESETS[s] ?? s};`);
    }
    if (map.has("opacity"))
        decls.push(`opacity: ${map.get("opacity")};`);
    if (map.has("tracking"))
        decls.push(`letter-spacing: ${map.get("tracking")};`);
    if (map.get("uppercase") === "true")
        decls.push("text-transform: uppercase;");
    if (map.has("alignText"))
        decls.push(`text-align: ${map.get("alignText")};`);
    if (map.has("transition"))
        decls.push(`transition: ${map.get("transition")};`);
    if (map.has("pad")) {
        const ins = parseInsetsRaw(map.get("pad"));
        const hasSafeArea = map.get("safeArea") === "pad" || node.rules.some((r) => r.key === "safeArea" && r.valueRaw === "pad");
        if (hasSafeArea) {
            decls.push(edgeFlags.top ? `padding-top: max(${ins.top}, var(--htma-safe-top, env(safe-area-inset-top)));` : `padding-top: ${ins.top};`);
            decls.push(edgeFlags.right ? `padding-right: max(${ins.right}, var(--htma-safe-right, env(safe-area-inset-right)));` : `padding-right: ${ins.right};`);
            decls.push(edgeFlags.bottom ? `padding-bottom: max(${ins.bottom}, var(--htma-safe-bottom, env(safe-area-inset-bottom)));` : `padding-bottom: ${ins.bottom};`);
            decls.push(edgeFlags.left ? `padding-left: max(${ins.left}, var(--htma-edge-safe-left, var(--htma-safe-left, env(safe-area-inset-left))));` : `padding-left: ${ins.left};`);
        }
        else {
            decls.push(`padding: ${map.get("pad")};`);
        }
    }
    else if (map.get("safeArea") === "pad") {
        if (edgeFlags.top)
            decls.push(`padding-top: var(--htma-safe-top, env(safe-area-inset-top));`);
        if (edgeFlags.bottom)
            decls.push(`padding-bottom: var(--htma-safe-bottom, env(safe-area-inset-bottom));`);
    }
    if (map.has("gap"))
        decls.push(`gap: ${map.get("gap")};`);
    if (map.has("min"))
        decls.push(`min-height: ${map.get("min")};`);
    if (map.has("max"))
        decls.push(`max-width: ${map.get("max")};`);
    if (map.has("layer")) {
        const idx = Math.max(0, ir.tokens.layers.indexOf(map.get("layer")));
        decls.push(`z-index: ${idx * 100};`);
    }
    if (map.has("visible")) {
        const vis = map.get("visible");
        if (vis === "false" || vis.startsWith("state.")) {
            decls.push("display: none;");
        }
        else if (vis === "true") {
            const displayVal = node.kind === "grid" || node.kind === "split" ? "grid" : "flex";
            decls.push(`display: ${displayVal};`);
        }
    }
    if (map.has("align")) {
        const a = map.get("align");
        const mapped = a === "start" ? "flex-start" : a === "end" ? "flex-end" : a;
        decls.push(`align-items: ${mapped};`);
    }
    if (map.has("distribute")) {
        const d = map.get("distribute");
        const mapped = d === "between"
            ? "space-between"
            : d === "around"
                ? "space-around"
                : d === "evenly"
                    ? "space-evenly"
                    : d === "start"
                        ? "flex-start"
                        : d === "end"
                            ? "flex-end"
                            : d;
        decls.push(`justify-content: ${mapped};`);
    }
    if (map.has("style")) {
        const s = map.get("style");
        if (s.startsWith("$type.")) {
            const tok = ir.tokens.typeStyles.get(s.slice(6));
            if (tok) {
                decls.push(`font-family: "${tok.font}", system-ui, sans-serif;`);
                decls.push(`font-size: ${fluidToCssClamp(tok.size)};`);
                decls.push(`font-weight: ${tok.weight};`);
                decls.push(`line-height: ${tok.line};`);
                if (tok.numeric === "tabular")
                    decls.push("font-variant-numeric: tabular-nums;");
            }
        }
    }
    if (map.has("cols")) {
        const g = parseGridCols(map.get("cols"));
        if (g.mode === "fixed-count") {
            decls.push(`grid-template-columns: repeat(${g.count}, minmax(0, 1fr));`);
        }
        else if (g.mode === "auto-fit") {
            decls.push(`grid-template-columns: repeat(auto-fit, minmax(${g.minRaw}, ${g.maxRaw ?? "1fr"}));`);
        }
        else if (g.tracks) {
            decls.push(`grid-template-columns: ${g.tracks.join(" ")};`);
        }
    }
    if (map.has("fit")) {
        const pair = splitTopLevelComma(map.get("fit"));
        const fx = parseFitAxis(pair[0] ?? "fill");
        const fy = parseFitAxis(pair[1] ?? "hug");
        if (fx.mode === "fixed" && fx.fixedRaw) {
            decls.push(`width: ${fx.fixedRaw};`);
            if (parentIsRow)
                decls.push(`flex: 0 0 ${fx.fixedRaw};`);
            else
                decls.push("flex-shrink: 0;");
        }
        else if (fx.mode === "fill") {
            if (parentIsRow) {
                decls.push(`flex: ${fx.weight || 1} 1 0%; min-width: 0;`);
            }
            else {
                decls.push("width: 100%; min-width: 0;");
            }
        }
        else if (fx.mode === "hug") {
            decls.push("width: fit-content;");
            if (parentIsRow)
                decls.push("flex: 0 0 auto;");
        }
        if (fy.mode === "fixed" && fy.fixedRaw) {
            decls.push(`height: ${fy.fixedRaw};`);
            if (parentIsStack)
                decls.push(`flex: 0 0 ${fy.fixedRaw};`);
        }
        else if (fy.mode === "viewport" && fy.fixedRaw) {
            decls.push(`height: ${fy.fixedRaw};`);
        }
        else if (fy.mode === "fill") {
            if (parentIsStack) {
                decls.push(`flex: ${fy.weight || 1} 1 0%; min-height: 0;`);
            }
            else {
                decls.push("height: 100%; min-height: 0;");
            }
        }
        else if (fy.mode === "ratio" && fy.ratioW && fy.ratioH) {
            decls.push(`aspect-ratio: ${fy.ratioW} / ${fy.ratioH}; height: auto;`);
            if (parentIsStack)
                decls.push("flex: 0 0 auto;");
        }
        else if (fy.mode === "hug") {
            decls.push("height: auto;");
            if (parentIsStack)
                decls.push("flex: 0 0 auto;");
        }
    }
    if (map.has("overflow")) {
        const pair = splitTopLevelComma(map.get("overflow"));
        const ox = parseOverflowAxis(pair[0] ?? "error");
        const oy = parseOverflowAxis(pair[1] ?? "error");
        if (ox.mode === "truncate" && ox.maxLines) {
            decls.push(`display: -webkit-box; -webkit-line-clamp: ${ox.maxLines}; -webkit-box-orient: vertical; overflow: hidden;`);
        }
        else if (ox.mode === "scroll") {
            decls.push("overflow-x: auto; overscroll-behavior: contain;");
        }
        else if (ox.mode === "clip") {
            decls.push("overflow: clip;");
        }
        if (oy.mode === "scroll") {
            decls.push("overflow-y: auto; overscroll-behavior: contain;");
        }
    }
    if (map.get("reflow") === "stack") {
        decls.push("flex-direction: column;");
    }
    if (node.kind === "split") {
        const mode = map.get("mode") ?? (isMobileTier ? "drawer" : undefined);
        if (mode === "drawer") {
            decls.push("grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); --htma-edge-safe-left: var(--htma-safe-left, env(safe-area-inset-left));");
        }
        else if (map.has("primarySize")) {
            decls.push(`grid-template-columns: ${map.get("primarySize")} minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); --htma-edge-safe-left: 0px;`);
        }
    }
    return decls;
}

const RUNTIME_JS = `// @htma/runtime v0.1.0 - zero-dependency signals, interactivity & probe bridge
(() => {
  const listeners = new Map();
  const root = document.querySelector("[data-htma-root]");
  const syncSignals = () => {
    document.querySelectorAll("[data-htma-share]").forEach((el) => {
      const id = el.getAttribute("data-htma-id");
      const r = el.getBoundingClientRect();
      const m = (el.getAttribute("data-htma-share") || "").split(",");
      if (m.includes("height")) document.documentElement.style.setProperty("--htma-sig-" + id + "-height", Math.round(r.height) + "px");
      if (m.includes("width")) document.documentElement.style.setProperty("--htma-sig-" + id + "-width", Math.round(r.width) + "px");
    });
  };
  if (typeof ResizeObserver !== "undefined" && root) {
    const ro = new ResizeObserver(() => requestAnimationFrame(syncSignals));
    document.querySelectorAll("[data-htma-share]").forEach((el) => ro.observe(el));
    syncSignals();
  }
  const setNavOpen = (open) => {
    if (!root) return;
    root.setAttribute("data-nav-open", open ? "true" : "false");
    document.querySelectorAll('[data-htma-action="toggle-nav"]').forEach((b) => b.setAttribute("aria-expanded", open ? "true" : "false"));
  };
  document.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-htma-action]");
    if (btn) {
      const act = btn.getAttribute("data-htma-action");
      if (act === "toggle-nav") { setNavOpen(root.getAttribute("data-nav-open") !== "true"); return; }
      if (act === "close-nav") { setNavOpen(false); return; }
      if (act === "refresh") {
        btn.classList.add("htma-spin");
        setTimeout(() => btn.classList.remove("htma-spin"), 520);
        window.__HTMA__.emit("refresh", {});
        return;
      }
      if (act === "toggle-switch") {
        const next = btn.getAttribute("aria-checked") !== "true";
        btn.setAttribute("aria-checked", next ? "true" : "false");
        window.__HTMA__.emit("toggle", { id: btn.getAttribute("data-htma-id"), value: next });
        return;
      }
    }
    const navLink = ev.target.closest('[data-htma-kind="link"]');
    if (navLink && navLink.closest("nav")) {
      navLink.closest("nav").querySelectorAll('[aria-current="page"]').forEach((n) => n.removeAttribute("aria-current"));
      navLink.setAttribute("aria-current", "page");
      if (window.innerWidth < 640) setNavOpen(false);
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") setNavOpen(false);
  });
  const countLines = (el) => {
    const kind = el.getAttribute("data-htma-kind");
    if (kind !== "text" && kind !== "heading") return undefined;
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const ys = [];
    for (const r of rects) {
      if (!ys.some((y) => Math.abs(y - r.top) < 3)) ys.push(r.top);
    }
    return Math.max(1, ys.length);
  };
  window.__HTMA__ = {
    emit(ev, p) { (listeners.get(ev) || []).forEach((fn) => fn(p)); },
    on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
  };
  window.__HTMA_PROBE__ = () => {
    const nodes = {};
    document.querySelectorAll("[data-htma-id]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const id = el.getAttribute("data-htma-id");
      const kind = el.getAttribute("data-htma-kind");
      nodes[id] = {
        kind,
        visible: cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0,
        x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
        scrollW: el.scrollWidth, scrollH: el.scrollHeight,
        clientW: el.clientWidth, clientH: el.clientHeight,
        fontSize: parseFloat(cs.fontSize),
        zIndex: cs.zIndex,
        lines: countLines(el),
        overflowX: cs.overflowX,
        overflowY: cs.overflowY,
      };
    });
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      docScrollW: document.documentElement.scrollWidth,
      docClientW: document.documentElement.clientWidth,
      nodes,
    };
  };
})();
`;

function needsContainerQueryContext(node) {
    return node.children.some((c) => c.rules.some((r) => r.kind === "parent"));
}

function resolveRepeatIndex(nodeId) {
    const m = nodeId.match(/\[(\d+)\]__/);
    return m ? Number(m[1]) : null;
}

export function emitWebTarget(ir, screenIndex = 0) {
    const screen = ir.screens[screenIndex];
    if (!screen)
        throw new Error("HTMA-E102: No screen declaration found to emit.");
    const baseRules = [];
    const hoverRules = [];
    const capRules = [];
    const vpTierRules = [];
    const vpQualRules = [];
    const containerRules = [];
    const stateRules = [];
    const tokenLines = [];
    for (const [k, v] of ir.tokens.flat) {
        tokenLines.push(`  --htma-tok-${k.replace(/\./g, "-")}: ${fluidToCssClamp(v)};`);
    }
    let hasDrawer = false;
    const renderNodeHtml = (node, parentKind, parentNode, depth, edgeFlags) => {
        const pad = "  ".repeat(depth);
        const prim = PRIMITIVES[node.kind];
        let tag = prim?.htmlTag ?? "div";
        if (node.kind === "heading") {
            const lvl = node.rules.find((r) => r.key === "level")?.valueRaw ?? "2";
            tag = `h${Math.min(6, Math.max(1, Number(lvl) || 2))}`;
        }
        const getBase = (k) => node.rules.find((r) => r.key === k && (r.kind === "base" || r.kind === "default"))?.valueRaw;
        const shareKeys = Object.keys(node.shares);
        const labelRule = unquote(getBase("label"));
        const iconRule = unquote(getBase("icon"));
        const onPressRule = getBase("onPress") ?? "";
        const hoverBg = getBase("hoverBg");
        const hoverColor = getBase("hoverColor");
        const hrefRule = unquote(getBase("href"));
        const placeholderRule = unquote(getBase("placeholder"));
        const inputTypeRule = unquote(getBase("inputType")) ?? "text";
        const textProp = unquote(getBase("text"));
        const isCurrent = getBase("active") === "true";

        const attrs = [
            `data-htma-id="${escapeHtml(node.nodeId)}"`,
            `data-htma-kind="${escapeHtml(node.kind)}"`,
        ];
        if (shareKeys.length > 0)
            attrs.push(`data-htma-share="${shareKeys.join(",")}"`);
        if (labelRule)
            attrs.push(`aria-label="${escapeHtml(labelRule)}"`);
        if (labelRule && iconRule)
            attrs.push(`title="${escapeHtml(labelRule)}"`);
        if (tag === "button")
            attrs.push(`type="button"`);
        if (tag === "a")
            attrs.push(`href="${escapeHtml(hrefRule ?? "#")}"`);
        if (isCurrent)
            attrs.push(`aria-current="page"`);
        if (node.kind === "input") {
            attrs.push(`type="${escapeHtml(inputTypeRule)}"`);
            if (placeholderRule)
                attrs.push(`placeholder="${escapeHtml(placeholderRule)}"`);
        }
        if (node.kind === "toggle") {
            attrs.push(`role="switch"`, `aria-checked="false"`, `data-htma-action="toggle-switch"`);
        }
        if (onPressRule.includes("toggleNav") || node.nodeId === "menu_btn") {
            attrs.push(`data-htma-action="toggle-nav"`, `aria-expanded="false"`);
        }
        else if (onPressRule.includes("closeDrawer") || node.nodeId === "close_drawer_btn") {
            attrs.push(`data-htma-action="close-nav"`);
        }
        else if (node.nodeId === "refresh_btn" || iconRule === "refresh") {
            attrs.push(`data-htma-action="refresh"`);
        }
        if (node.rules.some((r) => r.key === "mode" && r.valueRaw === "drawer")) {
            hasDrawer = true;
        }
        if (node.kind === "nav" && node.rules.some((r) => r.key === "layer" && r.valueRaw === "drawer")) {
            attrs.push(`data-htma-drawer="true"`);
        }

        const sel = `[data-htma-id="${node.nodeId}"]`;
        const effectiveParentForChildren = node.kind === "repeat" ? parentKind : node.kind;
        const layoutBase = ["box-sizing: border-box;"];
        if (node.kind === "repeat") {
            layoutBase.push("display: contents;");
        }
        else if (node.kind === "stack" ||
            node.kind === "header" ||
            node.kind === "nav" ||
            node.kind === "main" ||
            node.kind === "aside" ||
            node.kind === "footer" ||
            node.kind === "section") {
            layoutBase.push("display: flex; flex-direction: column;");
        }
        else if (node.kind === "row") {
            layoutBase.push("display: flex; flex-direction: row;");
        }
        else if (node.kind === "grid") {
            layoutBase.push("display: grid; align-items: start;");
        }
        else if (node.kind === "split") {
            layoutBase.push("display: grid; grid-template-rows: minmax(0, 1fr);");
        }
        else if (node.kind === "flow") {
            layoutBase.push("display: flex; flex-wrap: wrap;");
        }
        else if (node.kind === "scroll") {
            layoutBase.push("display: flex; flex-direction: column; overflow-y: auto; overscroll-behavior: contain;");
        }
        else if (node.kind === "overlay") {
            layoutBase.push("position: relative;");
        }
        else if (node.kind === "button") {
            layoutBase.push("display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid transparent; background: transparent; cursor: pointer; font: inherit; font-weight: 500; color: inherit; padding: 0; transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 120ms ease;");
        }
        else if (node.kind === "link") {
            layoutBase.push("display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; font: inherit; transition: background-color 140ms ease, color 140ms ease;");
        }
        else if (node.kind === "input") {
            layoutBase.push("font: inherit; color: var(--htma-tok-color-text, #F8FAFC); background: var(--htma-tok-color-surface, #1E293B); border: 1px solid var(--htma-tok-color-border, #334155); padding: 0 12px; outline: none; transition: border-color 140ms ease, box-shadow 140ms ease;");
        }
        else if (node.kind === "toggle") {
            layoutBase.push("position: relative; display: inline-flex; align-items: center; border: none; background: transparent; cursor: pointer; padding: 0;");
        }
        else if (node.kind === "surface") {
            layoutBase.push("overflow: hidden;");
        }
        if (needsContainerQueryContext(node)) {
            layoutBase.push("container-type: inline-size;");
        }
        const baseOnly = node.rules.filter((r) => r.kind === "default" || r.kind === "base");
        const baseParentReflow = Boolean(parentNode && parentNode.rules.some((r) => r.kind === "base" && r.key === "reflow" && r.valueRaw === "stack"));
        const decls = node.kind === "repeat" ? layoutBase : [...layoutBase, ...rulesToCssDecls(node, parentKind, baseOnly, ir, false, edgeFlags, baseParentReflow)];
        if (decls.length > 0)
            baseRules.push(`  ${sel} { ${decls.join(" ")} }`);
        if (hoverBg || hoverColor) {
            const hd = [];
            if (hoverBg)
                hd.push(`background-color: ${hoverBg};`);
            if (hoverColor)
                hd.push(`color: ${hoverColor};`);
            hoverRules.push(`  ${sel}:hover { ${hd.join(" ")} }`);
        }

        const grouped = new Map();
        for (const r of node.rules) {
            if (r.kind === "default" || r.kind === "base")
                continue;
            const gk = `${r.kind}|${r.selector}`;
            if (!grouped.has(gk))
                grouped.set(gk, []);
            grouped.get(gk).push(r);
        }
        for (const [gk, rs] of grouped) {
            const [kind, selector] = gk.split("|");
            const modParentReflow = Boolean(parentNode && parentNode.rules.some((r) => r.selector === selector && r.key === "reflow" && r.valueRaw === "stack"));
            const mDecls = rulesToCssDecls(node, parentKind, rs, ir, selector === "mobile", edgeFlags, modParentReflow);
            if (mDecls.length === 0)
                continue;
            const body = `${sel} { ${mDecls.join(" ")} }`;
            if (kind === "tier") {
                const q = selector === "mobile"
                    ? "(max-width: 639px)"
                    : selector === "tablet"
                        ? "(min-width: 640px) and (max-width: 1023px)"
                        : "(min-width: 1024px)";
                vpTierRules.push(`  @media ${q} { ${body} }`);
            }
            else if (kind === "qualified-tier") {
                const qMap = {
                    "mobile.min": "(max-width: 320px)",
                    "mobile.lg": "(min-width: 420px) and (max-width: 639px)",
                    "mobile.land": "(max-height: 500px) and (pointer: coarse) and (orientation: landscape)",
                    "compact-height": "(max-height: 500px) and (pointer: coarse)",
                    "tablet.lg": "(min-width: 800px) and (max-width: 1023px)",
                    "tablet.land": "(min-width: 1024px) and (pointer: coarse)",
                    "desktop.sm": "(min-width: 1024px) and (max-width: 1199px) and (pointer: fine)",
                    "desktop.laptop": "(min-width: 1200px) and (max-width: 1360px) and (pointer: fine)",
                    "desktop.wide": "(min-width: 1680px)",
                };
                const q = qMap[selector];
                if (q)
                    vpQualRules.push(`  @media ${q} { ${body} }`);
            }
            else if (kind === "capability") {
                const q = selector === "coarse"
                    ? "(pointer: coarse)"
                    : selector === "fine"
                        ? "(pointer: fine)"
                        : selector === "compact-height"
                            ? "(max-height: 500px) and (pointer: coarse)"
                            : selector === "wide"
                                ? "(min-width: 1680px)"
                                : `(${selector})`;
                capRules.push(`  @media ${q} { ${body} }`);
            }
            else if (kind === "parent") {
                const m = selector.match(/^<\s*(\d+(?:\.\d+)?)px$/);
                if (m) {
                    containerRules.push(`  @container (max-width: ${Number(m[1]) - 1}px) { ${body} }`);
                }
            }
            else if (kind === "state") {
                stateRules.push(`  [data-state="${selector}"] ${body}`);
            }
        }

        if (node.kind === "text" || node.kind === "heading") {
            let textContent = node.inlineArg ??
                unquote(getBase("sample")) ??
                "";
            const samplesRaw = unquote(getBase("samples"));
            const repIdx = resolveRepeatIndex(node.nodeId);
            if (samplesRaw && repIdx !== null) {
                const list = samplesRaw.split("|").map((s) => s.trim());
                if (list[repIdx] !== undefined)
                    textContent = list[repIdx];
            }
            return `${pad}<${tag} ${attrs.join(" ")}>${escapeHtml(textContent)}</${tag}>`;
        }
        if (node.kind === "input") {
            return `${pad}<input ${attrs.join(" ")} />`;
        }
        if (node.kind === "toggle") {
            return `${pad}<button ${attrs.join(" ")}><span class="htma-switch-track" aria-hidden="true"><span class="htma-switch-thumb"></span></span></button>`;
        }
        if (node.kind === "surface") {
            const title = labelRule ?? "Surface";
            if (/chart|trend|revenue|graph|analytics/i.test(title)) {
                return `${pad}<${tag} ${attrs.join(" ")}>${renderChartSvg(title)}</${tag}>`;
            }
            if (/product|hero|studio|display|monitor|headphone|audio|keyboard|mic|lamp|camera|speaker/i.test(title)) {
                return `${pad}<${tag} ${attrs.join(" ")}>${renderProductArtSvg(title)}</${tag}>`;
            }
            return `${pad}<${tag} ${attrs.join(" ")}><div class="htma-surface-placeholder">${escapeHtml(title)}</div></${tag}>`;
        }
        if (node.kind === "icon") {
            return `${pad}<span ${attrs.join(" ")}>${renderIconSvg(iconRule ?? node.inlineArg ?? "sparkles", 18)}</span>`;
        }
        if (node.children.length === 0) {
            if (node.kind === "button" || node.kind === "link") {
                const parts = [];
                if (iconRule)
                    parts.push(renderIconSvg(iconRule, 18));
                const visibleText = textProp ?? node.inlineArg ?? (!iconRule ? labelRule : undefined);
                if (visibleText)
                    parts.push(`<span>${escapeHtml(visibleText)}</span>`);
                return `${pad}<${tag} ${attrs.join(" ")}>${parts.join("")}</${tag}>`;
            }
            return `${pad}<${tag} ${attrs.join(" ")}></${tag}>`;
        }
        const splitHasDrawer = node.kind === "split" && node.rules.some((r) => r.key === "mode" && r.valueRaw === "drawer");
        const inner = node.children
            .map((c, idx) => {
            const childEdges = node.kind === "split"
                ? idx === 0
                    ? { top: edgeFlags.top, bottom: edgeFlags.bottom, left: true, right: false }
                    : { top: edgeFlags.top, bottom: edgeFlags.bottom, left: splitHasDrawer, right: true }
                : {
                    top: idx === 0 && edgeFlags.top,
                    bottom: idx === node.children.length - 1 && edgeFlags.bottom,
                    left: edgeFlags.left,
                    right: edgeFlags.right,
                };
            return renderNodeHtml(c, effectiveParentForChildren, node.kind === "repeat" ? parentNode : node, depth + 1, childEdges);
        })
            .join("\n");
        return `${pad}<${tag} ${attrs.join(" ")}>\n${inner}\n${pad}</${tag}>`;
    };
    const bodyHtml = screen.rootNodes
        .map((n, idx) => renderNodeHtml(n, null, null, 2, { top: idx === 0, bottom: idx === screen.rootNodes.length - 1, left: true, right: true }))
        .join("\n");

    const backdropHtml = hasDrawer ? `  <div class="htma-backdrop" data-htma-action="close-nav" aria-hidden="true"></div>\n` : "";

    const css = [
        "@layer htma.reset, htma.base, htma.cap, htma.vp, htma.container, htma.state;",
        "@layer htma.reset {",
        "  html, body { margin: 0; padding: 0; width: 100%; min-height: 100%; -webkit-font-smoothing: antialiased; color: var(--htma-tok-color-text, #F8FAFC); }",
        "  :where([data-htma-root]) { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }",
        "  :where([data-htma-root]) *, :where([data-htma-root]) *::before, :where([data-htma-root]) *::after { box-sizing: border-box; margin: 0; }",
        "  :where([data-htma-root]) :is(button, a, input, select):focus-visible { outline: 2px solid var(--htma-tok-color-accent, #38BDF8); outline-offset: 2px; }",
        "  :where([data-htma-root]) button:hover { filter: brightness(1.12); }",
        "  :where([data-htma-root]) button:active { transform: translateY(0.5px) scale(0.98); }",
        "  :where([data-htma-root]) input:focus { border-color: var(--htma-tok-color-accent, #38BDF8); box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2); }",
        "  :where([data-htma-root]) .htma-icon { flex-shrink: 0; display: block; }",
        "  :where([data-htma-root]) .htma-chart-svg, :where([data-htma-root]) .htma-product-svg { width: 100%; height: 100%; display: block; }",
        "  :where([data-htma-root]) .htma-surface-placeholder { width: 100%; height: 100%; display: grid; place-items: center; color: #94A3B8; font-size: 13px; border: 1px dashed #334155; border-radius: inherit; }",
        "  :where([data-htma-root]) .htma-switch-track { width: 38px; height: 22px; border-radius: 999px; background: #334155; display: inline-flex; align-items: center; padding: 3px; transition: background-color 160ms ease; }",
        "  :where([data-htma-root]) .htma-switch-thumb { width: 16px; height: 16px; border-radius: 999px; background: #F8FAFC; transition: transform 160ms ease; }",
        '  :where([data-htma-root]) [aria-checked="true"] .htma-switch-track { background: var(--htma-tok-color-accent, #38BDF8); }',
        '  :where([data-htma-root]) [aria-checked="true"] .htma-switch-thumb { transform: translateX(16px); }',
        '  :where([data-htma-root]) nav a[aria-current="page"] { background: rgba(56, 189, 248, 0.14); color: var(--htma-tok-color-accent, #38BDF8); box-shadow: inset 3px 0 0 var(--htma-tok-color-accent, #38BDF8); }',
        '  :where([data-htma-root]) nav a[aria-current="page"] > p { color: var(--htma-tok-color-text, #F8FAFC); font-weight: 500; }',
        '  :where([data-htma-root]) nav a:hover { background: rgba(148, 163, 184, 0.1); }',
        "  .htma-backdrop { display: none; position: fixed; inset: 0; background: rgba(2, 6, 23, 0.62); backdrop-filter: blur(4px); z-index: 250; }",
        "  @keyframes htmaSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }",
        "  .htma-spin .htma-icon { animation: htmaSpin 500ms ease; }",
        `  :where([data-htma-root]) {\n${tokenLines.join("\n")}\n  }`,
        "}",
        "@layer htma.base {",
        ...baseRules,
        ...hoverRules,
        "}",
        "@layer htma.cap {",
        ...capRules,
        "}",
        "@layer htma.vp {",
        ...vpTierRules,
        ...vpQualRules,
        "}",
        "@layer htma.container {",
        ...containerRules,
        "}",
        "@layer htma.state {",
        ...stateRules,
        '  @media (max-width: 639px) { [data-nav-open="true"] .htma-backdrop { display: block; } [data-nav-open="true"] [data-htma-drawer="true"] { display: flex; position: fixed; inset: 0 auto 0 0; width: 280px; height: 100dvh; z-index: 300; box-shadow: 0 24px 48px rgba(2, 6, 23, 0.65); } }',
        "}",
        "",
    ].join("\n");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapeHtml(screen.name)} — HTMA</title>
  <link rel="stylesheet" href="./styles.css">
</head>
<body data-htma-root data-nav-open="false" data-htma-module="${escapeHtml(ir.module)}">
${bodyHtml}
${backdropHtml}  <script src="./runtime.js"></script>
</body>
</html>
`;
    return { html, css, runtimeJs: RUNTIME_JS };
}
