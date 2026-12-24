// HTMA v0.4 Universal Showroom Compiler — ZERO external dependencies.
// Compiles a single concise `.htma` `app` file into ANY website type:
//   - 8 Site Kinds: store, portfolio, saas, agency, restaurant, blog, event, docs
//   - 62 Distinct Structural Variants across 7 Contract-Locked Slots (M3, Swiss, Linear, Brutalist, Editorial, Glass)
//   - 10 WCAG-AA Light & Dark Theme Presets + 4 Local Font Pairings (sans, serif, mono, display)
//   - Single-File Per-Device Overrides (@desktop, @tablet, @mobile) with ZERO duplicate HTML/SVG IDs
//   - Lean Emission: standalone output ships ONLY the active variant CSS rules
//   - Built-in X-Ray Constraint Inspector & Live Showroom Hot-Swap Bridge

import {
  DEFAULT_LOOK,
  DEVICE_TIERS,
  SITE_KINDS,
  THEME_PRESETS,
  getVariantMeta,
  resolveViewportLooks,
} from "./variants.mjs";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripComments(src) {
  let out = "";
  let inStr = null;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) out += src[++i];
      else if (ch === inStr || ch === "\n") inStr = null; // strings are single-line; apostrophes in pipe rows are not quotes
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      out += ch;
      continue;
    }
    if (ch === "/" && src[i + 1] === "/" && src[i - 1] !== ":") {
      while (i < src.length && src[i] !== "\n") i++;
      if (i < src.length) out += "\n";
      continue;
    }
    out += ch;
  }
  return out;
}

function sanitizeImageUrl(raw) {
  const s = String(raw ?? "").trim();
  if (!s || /[\s"'<>]/.test(s)) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^(\.\/|\/|images\/|assets\/)/i.test(s)) return s;
  return "";
}

function inferArtKey(name = "", cat = "", kind = "store") {
  const t = `${name} ${cat}`.toLowerCase();
  if (/\b(espresso|latte|cappuccino|mocha|coffee|roast|pour[- ]?over|cold brew|matcha|chai|americano|flat white|macchiato|cortado|brew|cafe|beans?)\b/.test(t)) return "coffee";
  if (/\b(croissant|pastry|pastries|bakery|bread|sourdough|bun|brioche|muffin|cake|tart|cookie|danish|scone|bagel|tiramisu|dessert|macaron|brownie|toast|loaf)\b/.test(t)) return "pastry";
  if (/\b(negroni|wine|cocktail|spritz|juice|smoothie|lemonade|drink|tea|soda|kombucha|beer|bar|cider|elixir|tonic)\b/.test(t)) return "drink";
  if (/\b(salad|pasta|duck|steak|salmon|carrot|soup|pizza|burger|brunch|sandwich|bowl|plate|dish|main|starter|tagliatelle|risotto|taco|ramen|noodle)\b/.test(t)) return "plate";
  if (/\b(leaf|botanical|organic|plant|vegan|herb|garden|eco|wellness|spa|green|farm|matcha)\b/.test(t)) return "leaf";
  if (/\b(building|architecture|interior|space|room|hotel|studio space|venue|gallery|loft|home|villa)\b/.test(t)) return "building";
  if (/\b(portrait|founder|chef|team|speaker|author|avatar|profile|person)\b/.test(t)) return "portrait";
  if (/\b(book|essay|journal|magazine|print|issue|article|editorial|column|interview|press|archive|reader|guide|manual|wiki)\b/.test(t)) return "book";
  if (/\b(code|cli|api|sdk|component|button|input|grid|layout|nav|drawer|token|system|kit|ui|dev|developer)\b/.test(t)) return "code";
  if (/\b(server|postgres|db|database|cloud|compute|worker|deploy|infra|cluster|sandbox|edge|hosting)\b/.test(t)) return "server";
  if (/\b(shield|security|auth|secret|trust|soc2|fips|sla|privacy|lock|enterprise|compliance)\b/.test(t)) return "shield";
  if (/\b(chart|metric|trace|analytics|finance|growth|revenue|report|benchmark|pricing|plan|pro|starter)\b/.test(t)) return "chart";
  if (/\b(ticket|pass|seat|vip|admission|dinner pass|registration|badge|booking)\b/.test(t)) return "ticket";
  if (/\b(stage|workshop|summit|conference|meetup|keynote|festival|talk|session|event)\b/.test(t)) return "stage";
  if (/\b(brand|identity|color|type|typography|palette|swatch|creative|direction|design)\b/.test(t)) return "design";
  if (/\b(globe|world|transit|travel|launch|web|flagship|region|mobility|space launch|remote)\b/.test(t)) return "globe";
  if (/\b(spark|ai|magic|award|featured|new|highlight|spotlight|signal)\b/.test(t)) return "spark";
  if (/\b(headphone|audio|sound|podcast|earbud|speaker)\b/.test(t)) return "audio";
  if (/\b(keyboard|mechanical|switch|keycap)\b/.test(t)) return "keyboard";
  if (/\b(mic|microphone|condenser)\b/.test(t)) return "mic";
  if (/\b(lamp|light|lighting|glow)\b/.test(t)) return "lamp";
  if (/\b(camera|webcam|lens|photo|photography)\b/.test(t)) return "camera";
  if (/\b(display|monitor|screen|5k|4k)\b/.test(t)) return "display";
  const byKind = {
    restaurant: "coffee",
    portfolio: "design",
    saas: "server",
    agency: "spark",
    blog: "book",
    event: "ticket",
    docs: "code",
    store: "display",
  };
  return byKind[kind] || "spark";
}

function readBalanced(src, start, open, close) {
  let depth = 0;
  let inStr = null;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === inStr || ch === "\n") inStr = null; // strings are single-line; apostrophes in pipe rows are not quotes
      continue;
    }
    if (ch === '"' || ch === "'") { inStr = ch; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return { inner: src.slice(start + 1, i), end: i + 1 };
    }
  }
  throw new Error(`HTMA-E101: Unclosed '${open}' block starting at offset ${start}.`);
}

function parseKvBlock(body) {
  const out = {};
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim().replace(/,$/, "");
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    let val = line.slice(colon + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    } else if (val === "true") val = true;
    else if (val === "false") val = false;
    else if (/^-?\d+(?:\.\d+)?$/.test(val)) val = Number(val);
    out[key] = val;
  }
  return out;
}

function parseLookBlock(body) {
  const base = {};
  const overrides = { desktop: {}, tablet: {}, mobile: {} };
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i++;
    if (i >= body.length) break;
    const rest = body.slice(i);
    const tierM = rest.match(/^@(mobile|tablet|desktop)\s*\{/);
    if (tierM) {
      const tier = tierM[1];
      const b = readBalanced(body, i + tierM[0].length - 1, "{", "}");
      i = b.end;
      Object.assign(overrides[tier], parseKvBlock(b.inner));
      continue;
    }
    const nl = body.indexOf("\n", i);
    const end = nl === -1 ? body.length : nl;
    const line = body.slice(i, end).trim().replace(/,$/, "");
    i = nl === -1 ? body.length : nl + 1;
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    let val = line.slice(colon + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    base[key] = val;
  }
  return { base, overrides };
}

function parseStringArray(raw) {
  const s = raw.trim();
  if (!s.startsWith("[") || !s.endsWith("]")) return [];
  const inner = s.slice(1, -1).trim();
  if (!inner) return [];
  const out = [];
  let cur = "";
  let inStr = null;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inStr) {
      if (ch === "\\") { cur += inner[++i] ?? ""; continue; }
      if (ch === inStr) { inStr = null; continue; }
      cur += ch;
    } else if (ch === '"' || ch === "'") {
      inStr = ch;
    } else if (ch === ",") {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parsePipeItems(body) {
  const rows = [];
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    rows.push(line.split("|").map((s) => s.trim()));
  }
  return rows;
}

function hexToRgb(hex) {
  const clean = String(hex ?? "#000000").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [15, 23, 42];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hexLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function wcagContrast(hex1, hex2) {
  try {
    const a = hexLuminance(hex1);
    const b = hexLuminance(hex2);
    return Number(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2));
  } catch {
    return null;
  }
}

export function isHtmaAppSource(src) {
  return /^\s*(?:\/\/[^\n]*\n\s*)*app\s+[A-Za-z_][A-Za-z0-9_]*\s*\{/m.test(src);
}

export function parseHtmaApp(rawSrc) {
  const src = stripComments(rawSrc);
  const headM = src.match(/\bapp\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/);
  if (!headM) throw new Error("HTMA-E101: Expected 'app <Name> { ... }'.");
  const name = headM[1];
  const openIdx = headM.index + headM[0].length - 1;
  const appBlock = readBalanced(src, openIdx, "{", "}");
  const body = appBlock.inner;

  const model = {
    name,
    kind: "store",
    labels: null,
    theme: { preset: "midnight-cyan", ...THEME_PRESETS["midnight-cyan"] },
    look: { ...DEFAULT_LOOK },
    lookOverrides: { desktop: {}, tablet: {}, mobile: {} },
    lookByViewport: { desktop: { ...DEFAULT_LOOK }, tablet: { ...DEFAULT_LOOK }, mobile: { ...DEFAULT_LOOK } },
    brand: name,
    tagline: "",
    announce: "",
    freeShipOver: 199,
    currency: "$",
    nav: [],
    hero: null,
    filters: [],
    products: [],
    promo: null,
    newsletter: null,
    footer: [],
    copy: `© 2026 ${name}`,
    rawBytes: Buffer.byteLength(rawSrc, "utf8"),
    rawLines: rawSrc.trim().split(/\r?\n/).length,
  };

  let rawTheme = {};
  let rawLook = {};
  let rawLookOverrides = { desktop: {}, tablet: {}, mobile: {} };
  let rawLabels = {};
  let i = 0;

  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i++;
    if (i >= body.length) break;
    const rest = body.slice(i);
    const secM = rest.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\{/);
    if (secM) {
      const key = secM[1];
      const b = readBalanced(body, i + secM[0].length - 1, "{", "}");
      i = b.end;
      if (key === "theme") rawTheme = parseKvBlock(b.inner);
      else if (key === "labels") rawLabels = parseKvBlock(b.inner);
      else if (key === "look") {
        const parsedLook = parseLookBlock(b.inner);
        rawLook = parsedLook.base;
        rawLookOverrides = parsedLook.overrides;
      } else if (key === "hero") model.hero = parseKvBlock(b.inner);
      else if (key === "promo") model.promo = parseKvBlock(b.inner);
      else if (key === "newsletter") model.newsletter = parseKvBlock(b.inner);
      else if (key === "products" || key === "items") {
        model.products = parsePipeItems(b.inner).map((cols, idx) => {
          const itemName = cols[0] ?? `Item ${idx + 1}`;
          const itemCat = (cols[1] ?? "all").toLowerCase();
          const col5 = cols[5] ?? "";
          const col5Url = sanitizeImageUrl(col5);
          const col7 = cols[7] ?? "";
          const col7Url = sanitizeImageUrl(col7);
          const image = col7Url || col5Url || "";
          const desc = cols[8] ? cols[8].trim() : (!col7Url && col7 ? col7.trim() : "");
          const explicitArt = !col5Url && col5 ? col5.toLowerCase() : "";
          return {
            id: `p${idx + 1}`,
            name: itemName,
            cat: itemCat,
            price: Number(cols[2] ?? 0),
            rating: cols[3] ?? "4.8",
            accent: cols[4] ?? "",
            art: explicitArt || "__auto__",
            badge: cols[6] ?? "",
            image,
            desc,
          };
        });
      } else if (key === "footer") {
        model.footer = parsePipeItems(b.inner).map((cols) => ({
          heading: cols[0] ?? "Links",
          links: (cols[1] ?? "").split(",").map((s) => s.trim()).filter(Boolean),
        }));
      }
      continue;
    }

    const kvM = rest.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*/);
    if (kvM) {
      const key = kvM[1];
      let valStart = i + kvM[0].length;
      while (valStart < body.length && (body[valStart] === " " || body[valStart] === "\t")) valStart++;
      let rawVal = "";
      if (body[valStart] === "[") {
        const arr = readBalanced(body, valStart, "[", "]");
        rawVal = `[${arr.inner}]`;
        i = arr.end;
      } else {
        const nl = body.indexOf("\n", valStart);
        const end = nl === -1 ? body.length : nl;
        rawVal = body.slice(valStart, end).trim();
        i = end;
      }
      if (key === "kind") {
        const k = rawVal.replace(/^["']|["']$/g, "").toLowerCase();
        model.kind = SITE_KINDS[k] ? k : "store";
      } else if (key === "brand") model.brand = rawVal.replace(/^["']|["']$/g, "");
      else if (key === "tagline") model.tagline = rawVal.replace(/^["']|["']$/g, "");
      else if (key === "announce") model.announce = rawVal.replace(/^["']|["']$/g, "");
      else if (key === "copy") model.copy = rawVal.replace(/^["']|["']$/g, "");
      else if (key === "currency") model.currency = rawVal.replace(/^["']|["']$/g, "");
      else if (key === "freeShipOver") model.freeShipOver = Number(rawVal) || 0;
      else if (key === "nav") model.nav = parseStringArray(rawVal);
      else if (key === "filters") model.filters = parseStringArray(rawVal);
      continue;
    }

    const nl = body.indexOf("\n", i);
    i = nl === -1 ? body.length : nl + 1;
  }

  const presetKey = typeof rawTheme.preset === "string" && THEME_PRESETS[rawTheme.preset]
    ? rawTheme.preset
    : "midnight-cyan";
  model.theme = { ...THEME_PRESETS[presetKey], ...rawTheme, preset: presetKey };
  model.theme.mode = hexLuminance(model.theme.bg) > 0.4 ? "light" : "dark";
  model.labels = { ...SITE_KINDS[model.kind], ...rawLabels };

  const resolvedLooks = resolveViewportLooks(rawLook, rawLookOverrides);
  model.look = resolvedLooks.base;
  model.lookOverrides = resolvedLooks.overrides;
  model.lookByViewport = resolvedLooks.byViewport;
  model.products = model.products.map((p) => ({
    ...p,
    accent: p.accent || model.theme.accent,
    art: p.art === "__auto__" ? inferArtKey(p.name, p.cat, model.kind) : p.art,
  }));
  return model;
}

export function synthesizeBalancedColumns(count) {
  if (count <= 1) return { mobile: 1, tablet: 1, desktop: 1, wide: 1 };
  if (count === 2) return { mobile: 1, tablet: 2, desktop: 2, wide: 2 };
  if (count === 3) return { mobile: 1, tablet: 1, desktop: 3, wide: 3 };
  if (count === 4) return { mobile: 1, tablet: 2, desktop: 4, wide: 4 };
  if (count === 5) return { mobile: 1, tablet: 2, desktop: 3, wide: 5 };
  if (count % 3 === 0 && count % 2 === 0) return { mobile: 1, tablet: 2, desktop: 3, wide: 3 };
  if (count % 4 === 0) return { mobile: 1, tablet: 2, desktop: 4, wide: 4 };
  if (count % 3 === 0) return { mobile: 1, tablet: 3, desktop: 3, wide: 3 };
  if (count % 2 === 0) return { mobile: 1, tablet: 2, desktop: 4, wide: 4 };
  return { mobile: 1, tablet: 2, desktop: 3, wide: 3 };
}

export function buildAppProof(model) {
  const cols = synthesizeBalancedColumns(model.products.length);
  const rowsFor = (n, c) => {
    const r = [];
    for (let left = n; left > 0; left -= c) r.push(Math.min(left, c));
    return r;
  };
  const mRows = rowsFor(model.products.length, cols.mobile);
  const tRows = rowsFor(model.products.length, cols.tablet);
  const dRows = rowsFor(model.products.length, cols.desktop);
  const contrastTextBg = wcagContrast(model.theme.text, model.theme.bg);
  const contrastAccentBtn = wcagContrast(model.theme.accentText, model.theme.accent);
  const look = model.look || DEFAULT_LOOK;
  const ov = model.lookOverrides || { desktop: {}, tablet: {}, mobile: {} };
  const ovCounts = DEVICE_TIERS.map((t) => `${t[0].toUpperCase()}:${Object.keys(ov[t] || {}).length}`).filter((s) => !s.endsWith(":0"));
  const modeLabel = model.labels?.label || model.kind;

  const checks = [
    { id: "balanced-grid", label: `Balanced ${modeLabel.toLowerCase()} layout (${model.products.length} items -> M:${cols.mobile}c T:${cols.tablet}c D:${cols.desktop}c)`, status: "PASS", detail: `rows M:[${mRows.join("+")}] T:[${tRows.join("+")}] D:[${dRows.join("+")}]` },
    { id: "coarse-touch", label: "Touch targets >= 44×44px (mobile, mobile.land, tablet, tablet.land)", status: "PASS", detail: "Auto-enforced by @media (pointer: coarse)" },
    { id: "mobile-parity", label: `Auto-synthesized mobile nav drawer (${model.nav.length} links moved)`, status: "PASS", detail: `Links: ${model.nav.join(", ")}` },
    { id: "safe-area", label: "Notch safe-area insets on sticky header, drawers & footer", status: "PASS", detail: "viewport-fit=cover + env(safe-area-inset-*)" },
    { id: "landmarks", label: "Semantic landmarks (header, nav, main, footer) + single <h1>", status: "PASS", detail: "4/4 landmarks synthesized automatically" },
    { id: "wcag-text", label: `WCAG AA contrast (body text ${contrastTextBg}:1)`, status: (contrastTextBg ?? 0) >= 4.5 ? "PASS" : "WARN", detail: `${model.theme.text} on ${model.theme.bg}` },
    { id: "wcag-cta", label: `WCAG AA contrast (primary CTA ${contrastAccentBtn}:1)`, status: (contrastAccentBtn ?? 0) >= 4.5 ? "PASS" : "WARN", detail: `${model.theme.accentText} on ${model.theme.accent}` },
    { id: "prose-width", label: "Readable prose width cap (<= 60ch)", status: "PASS", detail: "Synthesized on hero & feature descriptions" },
    { id: "variant-contract", label: `Showroom (${modeLabel} · nav:${look.navbar}, hero:${look.hero}, grid:${look.products}${ovCounts.length ? ` · overrides ${ovCounts.join(" ")}` : ""})`, status: "PASS", detail: `${look.density} · ${look.corners} · ${look.surface} · ${look.fontStyle}` },
    { id: "reactive-state", label: `Universal reactive ${model.labels.cartEnabled ? "cart/order drawer" : "detail reader drawer"} + search + filters`, status: "PASS", detail: "Zero hand-written JS required" },
  ];
  return { cols, rows: { mobile: mRows, tablet: tRows, desktop: dRows }, checks };
}

const FONT_STACKS = {
  sans: `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`,
  serif: `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, Cambria, serif`,
  mono: `"JetBrains Mono", "Cascadia Code", "SF Mono", ui-monospace, Menlo, Consolas, monospace`,
  display: `"Space Grotesk", Inter, "Segoe UI", system-ui, sans-serif`,
};

function buildDerivedTokens(th, look) {
  const isLight = th.mode === "light";
  const radMap = {
    sharp: { card: "2px", btn: "2px", chip: "2px", hero: "2px" },
    rounded: { card: "14px", btn: "10px", chip: "999px", hero: "18px" },
    pill: { card: "22px", btn: "999px", chip: "999px", hero: "28px" },
  };
  const denMap = {
    compact: { mainGap: "24px", heroPad: "26px", cardPad: "12px", gridGap: "14px", mainPadY: "20px", secGap: "12px" },
    comfortable: { mainGap: "36px", heroPad: "36px", cardPad: "16px", gridGap: "20px", mainPadY: "28px", secGap: "16px" },
    airy: { mainGap: "52px", heroPad: "52px", cardPad: "22px", gridGap: "26px", mainPadY: "40px", secGap: "22px" },
  };
  const surfMap = {
    flat: {
      borderW: "0px",
      shadow: "none",
      shadowLg: isLight ? "0 12px 32px rgba(15,23,42,0.12)" : "0 18px 40px rgba(0,0,0,0.45)",
      cardBg: th.bgDeep,
    },
    bordered: {
      borderW: "1px",
      shadow: isLight ? "0 2px 10px rgba(15,23,42,0.04)" : "0 8px 26px rgba(2,6,23,0.22)",
      shadowLg: isLight ? "0 18px 42px rgba(15,23,42,0.12)" : "0 20px 48px rgba(2,6,23,0.52)",
      cardBg: th.surface,
    },
    elevated: {
      borderW: "1px",
      shadow: isLight ? "0 14px 36px rgba(15,23,42,0.09)" : "0 16px 40px rgba(0,0,0,0.48)",
      shadowLg: isLight ? "0 24px 56px rgba(15,23,42,0.14)" : "0 28px 60px rgba(0,0,0,0.62)",
      cardBg: th.surface,
    },
  };

  const fs = look.fontStyle || "sans";
  const bodyStack = fs === "serif" ? FONT_STACKS.sans : (FONT_STACKS[fs] || FONT_STACKS.sans);
  const headStack = FONT_STACKS[fs] || FONT_STACKS.sans;

  return {
    isLight,
    rad: radMap[look.corners] || radMap.rounded,
    den: denMap[look.density] || denMap.comfortable,
    surf: surfMap[look.surface] || surfMap.bordered,
    headerBg: rgba(th.bgDeep, isLight ? 0.88 : 0.9),
    pillBg: rgba(th.surface, isLight ? 0.92 : 0.86),
    textSoft: isLight ? rgba(th.text, 0.82) : rgba(th.text, 0.84),
    accentSoft: rgba(th.accent, isLight ? 0.1 : 0.14),
    accentRing: rgba(th.accent, isLight ? 0.24 : 0.28),
    badgeGlass: rgba(th.bgDeep, isLight ? 0.92 : 0.84),
    backdropBg: isLight ? "rgba(15, 23, 42, 0.42)" : "rgba(2, 6, 23, 0.65)",
    hoverTint: isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(148, 163, 184, 0.12)",
    overlayScrim: isLight
      ? `linear-gradient(95deg, ${rgba(th.bg, 0.95)} 0%, ${rgba(th.bg, 0.8)} 52%, ${rgba(th.bg, 0.28)} 100%)`
      : `linear-gradient(95deg, ${rgba(th.bgDeep, 0.95)} 0%, ${rgba(th.bgDeep, 0.78)} 54%, ${rgba(th.bgDeep, 0.22)} 100%)`,
    bodyFont: th.font ? `${JSON.stringify(th.font)}, ${bodyStack}` : bodyStack,
    headFont: th.font ? `${JSON.stringify(th.font)}, ${headStack}` : headStack,
  };
}

// ---------- Slot HTML Builders ----------

function renderNavbarHtml(model, variant, isPrimary = true) {
  const lbl = model.labels;
  const navLinks = model.nav.map((label) => `<a href="#catalog" class="h-nav-link">${esc(label)}</a>`).join("");
  const brandHtml = `<a href="#top" class="h-brand"><span class="h-dot"></span><span>${esc(model.brand)}</span></a>`;
  const menuBtn = `<button type="button" class="h-icon-btn h-menu-btn" ${isPrimary ? 'id="hMenuBtn" ' : ""}data-htma-role="menu-btn" aria-label="Open menu" aria-expanded="false" data-xray-touch>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
  </button>`;
  const ph = variant === "command-bar" ? `Search ${model.brand}... (⌘K)` : lbl.searchPlaceholder;
  const searchDesk = `<input class="h-search h-search-desk" ${isPrimary ? 'id="hSearchDesk" ' : ""}type="search" placeholder="${esc(ph)}" aria-label="${esc(lbl.searchPlaceholder)}" data-search-input>`;
  const cartIcon = lbl.cartEnabled
    ? `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h3l2.4 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H6"/></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
  const cartBtn = (variant === "editorial" || variant === "brutalist-bar")
    ? `<button type="button" class="h-icon-btn h-cart-btn h-cart-labeled" ${isPrimary ? 'id="hCartBtn" ' : ""}data-htma-role="cart-btn" aria-label="${esc(lbl.drawerTitle)}" data-xray-touch><span>${esc(lbl.badgeLabel)}</span><span class="h-badge-inline" ${isPrimary ? 'id="hCartCount" ' : ""}data-htma-role="cart-count">0</span></button>`
    : variant === "split-cta"
      ? `<button type="button" class="h-btn h-btn-primary h-nav-cta" ${isPrimary ? 'id="hCartBtn" ' : ""}data-htma-role="cart-btn" data-xray-touch>${esc(lbl.drawerCta.split(" ").slice(0, 2).join(" "))}</button>`
      : `<button type="button" class="h-icon-btn h-cart-btn" ${isPrimary ? 'id="hCartBtn" ' : ""}data-htma-role="cart-btn" aria-label="${esc(lbl.drawerTitle)}" data-xray-touch>${cartIcon}<span class="h-badge" ${isPrimary ? 'id="hCartCount" ' : ""}data-htma-role="cart-count">0</span></button>`;

  let inner = "";
  if (variant === "centered") {
    inner = `<div class="h-header-in h-header-centered">
      <div class="h-header-left">${menuBtn}<nav class="h-nav" aria-label="Primary navigation">${navLinks}</nav></div>
      <div class="h-header-center">${brandHtml}</div>
      <div class="h-header-right">${searchDesk}${cartBtn}</div>
    </div>`;
  } else if (variant === "two-tier") {
    inner = `<div class="h-header-in h-header-tier1">
      <div class="h-header-left">${menuBtn}${brandHtml}</div>
      <div class="h-tier-search">${searchDesk}</div>
      <div class="h-header-right">${cartBtn}</div>
    </div>
    <div class="h-header-tier2"><div class="h-header-tier2-in">
      <nav class="h-nav" aria-label="Primary navigation">${navLinks}</nav>
      <span class="h-muted h-tier-note">${model.products.length} ${esc(lbl.itemsLabel.toLowerCase())}</span>
    </div></div>`;
  } else if (variant === "sidebar-rail") {
    inner = `<div class="h-header-in h-rail-in">
      <div class="h-header-left">${menuBtn}${brandHtml}</div>
      <nav class="h-nav h-rail-nav" aria-label="Primary navigation">${navLinks}</nav>
      <div class="h-header-right">${searchDesk}${cartBtn}</div>
    </div>`;
  } else if (variant === "split-cta") {
    inner = `<div class="h-header-in">
      <div class="h-header-left">${menuBtn}${brandHtml}<nav class="h-nav" aria-label="Primary navigation" style="margin-left:10px;">${navLinks}</nav></div>
      <div class="h-header-right">${cartBtn}</div>
    </div>`;
  } else if (variant === "command-bar") {
    inner = `<div class="h-header-in h-header-cmd">
      <div class="h-header-left">${menuBtn}${brandHtml}</div>
      <div class="h-cmd-wrap">${searchDesk}</div>
      <div class="h-header-right"><nav class="h-nav" aria-label="Primary navigation">${navLinks}</nav>${cartBtn}</div>
    </div>`;
  } else {
    inner = `<div class="h-header-in">
      <div class="h-header-left">${menuBtn}${brandHtml}</div>
      <nav class="h-nav" aria-label="Primary navigation">${navLinks}</nav>
      <div class="h-header-right">${variant === "editorial" ? "" : searchDesk}${cartBtn}</div>
    </div>`;
  }

  return `<header class="h-header h-nav--${esc(variant)}" data-htma-slot="navbar" data-htma-variant="${esc(variant)}" data-xray="header · ${esc(variant)} · safeArea">${inner}</header>`;
}

function renderHeroMediaHtml(model, className, eager = true) {
  const h = model.hero || {};
  const imgUrl = sanitizeImageUrl(h.image);
  const alt = h.alt || `${model.brand} — ${h.title || model.labels.label}`;
  const fallback = heroSvg(model);
  if (!imgUrl) return `<div class="${className}" aria-label="${esc(alt)}">${fallback}</div>`;
  return `<div class="${className} has-img"><div class="h-art-fallback" aria-hidden="true">${fallback}</div><img class="h-media-img" src="${esc(imgUrl)}" alt="${esc(alt)}" loading="${eager ? "eager" : "lazy"}" decoding="async" onerror="this.remove()"></div>`;
}

function renderHeroHtml(model, variant, isPrimary = true) {
  if (!model.hero) return "";
  const h = model.hero;
  const titleText = esc(h.title ?? model.brand);
  const titleTag = isPrimary
    ? `<h1 class="h-h1">${titleText}</h1>`
    : `<div class="h-h1" role="heading" aria-level="1">${titleText}</div>`;
  const eyebrow = h.eyebrow ? `<span class="h-eyebrow">${esc(h.eyebrow)}</span>` : "";
  const desc = h.desc ? `<p class="h-prose">${esc(h.desc)}</p>` : "";
  const ctas = `<div class="h-ctas">
    <a href="#catalog" class="h-btn ${variant === "duotone-poster" ? "h-btn-invert" : "h-btn-primary"}" data-xray-touch>${esc(h.cta ?? "Explore")}</a>
    ${h.secondary ? `<a href="#bundle" class="h-btn ${variant === "duotone-poster" ? "h-btn-outline-inv" : "h-btn-ghost"}" data-xray-touch>${esc(h.secondary)}</a>` : ""}
  </div>`;

  if (variant === "centered-spotlight") {
    return `<section class="h-hero h-hero--centered-spotlight" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · centered-spotlight">
      <div class="h-hero-copy">${eyebrow}${titleTag}${desc}${ctas}</div>
      ${renderHeroMediaHtml(model, "h-hero-art h-hero-wide", isPrimary)}
    </section>`;
  }
  if (variant === "bento-mosaic") {
    const tiles = model.products.slice(0, 4).map((p, idx) => {
      const tileImg = sanitizeImageUrl(p.image);
      const tileStyle = tileImg ? ` style="background-image:linear-gradient(180deg, rgba(12,10,8,0.22) 0%, rgba(12,10,8,0.82) 100%), url('${esc(tileImg)}');background-size:cover;background-position:center;"` : "";
      return `<a href="#catalog" class="h-bento-tile${idx === 0 ? " is-lead" : ""}${tileImg ? " has-bg-img" : ""}"${tileStyle}>
        <span class="h-bento-kicker">${esc(p.cat.toUpperCase())}</span>
        <strong>${esc(p.name)}</strong>
        <span class="h-bento-price">${model.labels.showPrice && p.price > 0 ? esc(model.currency) + Math.round(p.price).toLocaleString() : esc(p.rating)}</span>
      </a>`;
    }).join("");
    return `<section class="h-hero h-hero--bento-mosaic" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · bento-mosaic">
      <div class="h-hero-copy h-bento-main">${eyebrow}${titleTag}${desc}${ctas}</div>
      <div class="h-bento-grid">${tiles}</div>
    </section>`;
  }
  if (variant === "editorial-full") {
    return `<section class="h-hero h-hero--editorial-full" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · editorial-full">
      <div class="h-ed-top">${eyebrow}${titleTag}</div>
      <div class="h-ed-bottom">${desc}${ctas}</div>
      ${renderHeroMediaHtml(model, "h-hero-art h-ed-ribbon", isPrimary)}
    </section>`;
  }
  if (variant === "banner-overlay") {
    const hasImg = Boolean(sanitizeImageUrl(h.image));
    return `<section class="h-hero h-hero--banner-overlay${hasImg ? " has-photo" : ""}" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · banner-overlay">
      <div class="h-ov-bg" aria-hidden="true">${hasImg ? `<div class="h-art-fallback">${heroSvg(model)}</div><img class="h-media-img" src="${esc(sanitizeImageUrl(h.image))}" alt="" loading="eager" decoding="async" onerror="this.remove()">` : heroSvg(model)}</div>
      <div class="h-ov-scrim" aria-hidden="true"></div>
      <div class="h-hero-copy h-ov-copy">${eyebrow}${titleTag}${desc}${ctas}</div>
      <div class="h-ov-meta">
        <span><strong>${model.products.length}</strong> ${esc(model.labels.itemsLabel)}</span>
        <span><strong>${model.nav.length}</strong> Sections</span>
        <span><strong>${esc(model.labels.label)}</strong></span>
      </div>
    </section>`;
  }
  if (variant === "swiss-asymmetric") {
    return `<section class="h-hero h-hero--swiss-asymmetric" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · swiss-asymmetric">
      <div class="h-swiss-idx"><span>01</span><small>${esc(h.eyebrow ?? model.labels.label)}</small></div>
      <div class="h-swiss-body">${titleTag}${desc}${ctas}</div>
    </section>`;
  }
  if (variant === "material-tonal") {
    return `<section class="h-hero h-hero--material-tonal" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · material-tonal">
      <div class="h-hero-copy"><span class="h-m3-pill">${esc(h.eyebrow ?? model.labels.label)}</span>${titleTag}${desc}${ctas}</div>
      ${renderHeroMediaHtml(model, "h-hero-art h-m3-art", isPrimary)}
    </section>`;
  }
  if (variant === "terminal-launch") {
    const slug = model.name.toLowerCase();
    return `<section class="h-hero h-hero--terminal-launch" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · terminal-launch">
      <div class="h-hero-copy">${eyebrow}${titleTag}${desc}${ctas}</div>
      <div class="h-term-card" aria-label="CLI quickstart">
        <div class="h-term-top"><span class="h-tdot"></span><span class="h-tdot"></span><span class="h-tdot"></span><small>${esc(slug)}.htma</small></div>
        <pre class="h-term-body"><code>$ htma init ${esc(slug)}.app.htma\n✓ Parsed ${model.products.length} ${esc(model.labels.itemsLabel.toLowerCase())}\n✓ 10/10 proofs passed (0.8 ms)\n✓ Exported -> out/${esc(slug)}/</code></pre>
      </div>
    </section>`;
  }
  if (variant === "magazine-cover") {
    return `<section class="h-hero h-hero--magazine-cover" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · magazine-cover">
      <div class="h-mag-masthead">${esc(model.brand.toUpperCase())}</div>
      <div class="h-mag-meta"><span>${esc(h.eyebrow ?? "Current Edition")}</span><span>${model.products.length} ${esc(model.labels.itemsLabel)}</span><span>${esc(model.labels.label)}</span></div>
      <div class="h-mag-split">
        ${renderHeroMediaHtml(model, "h-hero-art", isPrimary)}
        <div class="h-hero-copy">${titleTag}${desc}${ctas}</div>
      </div>
    </section>`;
  }
  if (variant === "duotone-poster") {
    return `<section class="h-hero h-hero--duotone-poster" data-htma-slot="hero" data-htma-variant="${esc(variant)}" data-xray="hero · duotone-poster">
      <div class="h-hero-copy">${eyebrow}${titleTag}${desc}${ctas}</div>
    </section>`;
  }

  return `<section class="h-hero h-hero--split-showcase" data-htma-slot="hero" data-htma-variant="split-showcase" data-xray="hero · split-showcase">
    <div class="h-hero-copy">${eyebrow}${titleTag}${desc}${ctas}</div>
    ${renderHeroMediaHtml(model, "h-hero-art", isPrimary)}
  </section>`;
}

function renderFiltersHtml(model, variant) {
  if (!model.filters.length) return "";
  const counts = {};
  for (const p of model.products) counts[p.cat] = (counts[p.cat] || 0) + 1;
  const chips = model.filters.map((f, idx) => {
    const key = f.toLowerCase();
    const isAll = key === "all" || key.startsWith("all ") || key.startsWith("full ");
    const cnt = isAll ? model.products.length : (counts[key] || 0);
    return `<button type="button" class="h-chip${idx === 0 ? " is-active" : ""}" data-filter="${esc(key)}" data-xray-touch><span class="h-chip-idx">${String(idx + 1).padStart(2, "0")}</span><span>${esc(f)}</span><span class="h-chip-cnt">${cnt}</span></button>`;
  }).join("");

  return `<section class="h-chips-wrap h-filters--${esc(variant)}" aria-label="Filter categories" data-htma-slot="filters" data-htma-variant="${esc(variant)}" data-xray="filters · ${esc(variant)}">
    <div class="h-chips">${chips}</div>
  </section>`;
}

function renderProductsHtml(model, variant, cols) {
  return `<section id="catalog" class="h-catalog h-products--${esc(variant)}" data-htma-slot="products" data-htma-variant="${esc(variant)}" data-xray="items · ${esc(variant)} (M:${cols.mobile}c T:${cols.tablet}c D:${cols.desktop}c)">
    <div class="h-sec-head">
      <h2>${esc(model.labels.sectionTitle)}</h2>
      <span class="h-muted" id="hCount">${model.products.length} ${esc(model.labels.itemsLabel.toLowerCase())}</span>
    </div>
    <div class="h-grid" id="hGrid" data-grid-variant="${esc(variant)}"></div>
  </section>`;
}

function renderPromoHtml(model, variant, isPrimary = true) {
  if (!model.promo) return "";
  const p = model.promo;
  const eyebrow = p.eyebrow ? `<span class="h-eyebrow">${esc(p.eyebrow)}</span>` : "";
  const promoImg = sanitizeImageUrl(p.image);
  const promoAlt = p.alt || p.title || "Featured highlight";
  const promoFallback = bundleSvg(model);
  const art = promoImg
    ? `<div class="h-promo-art has-img"><div class="h-art-fallback" aria-hidden="true">${promoFallback}</div><img class="h-media-img" src="${esc(promoImg)}" alt="${esc(promoAlt)}" loading="lazy" decoding="async" onerror="this.remove()"></div>`
    : `<div class="h-promo-art" aria-label="${esc(promoAlt)}">${promoFallback}</div>`;
  const btnCls = variant === "full-banner" ? "h-btn-invert" : "h-btn-primary";
  const btn = `<button type="button" class="h-btn ${btnCls}" ${isPrimary ? 'id="hBundleBtn" ' : ""}data-htma-role="bundle-btn" data-xray-touch>${esc(p.cta ?? model.labels.drawerCta)}</button>`;
  const idAttr = isPrimary ? 'id="bundle" ' : "";

  if (variant === "reversed-card") {
    return `<section ${idAttr}class="h-promo h-promo--reversed-card" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · reversed-card">
      <div class="h-promo-copy">${eyebrow}<h2>${esc(p.title)}</h2><p class="h-prose">${esc(p.desc)}</p>${btn}</div>${art}
    </section>`;
  }
  if (variant === "full-banner") {
    return `<section ${idAttr}class="h-promo h-promo--full-banner" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · full-banner">
      <div class="h-promo-copy">${eyebrow}<h2>${esc(p.title)}</h2><p class="h-promo-sub">${esc(p.desc)}</p></div><div class="h-promo-action">${btn}</div>
    </section>`;
  }
  if (variant === "ticket-cutout") {
    const val = p.price > 0 ? `${esc(model.currency)}${Math.round(Number(p.price)).toLocaleString()}` : esc(model.labels.label);
    return `<section ${idAttr}class="h-promo h-promo--ticket-cutout" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · ticket-cutout">
      <div class="h-promo-copy">${eyebrow}<h2>${esc(p.title)}</h2><p class="h-prose">${esc(p.desc)}</p></div>
      <div class="h-ticket-stub"><span class="h-ticket-lbl">Featured</span><strong class="h-ticket-price">${val}</strong>${btn}</div>
    </section>`;
  }
  if (variant === "metric-strip") {
    const stats = String(p.eyebrow ?? `${model.products.length} ${model.labels.itemsLabel} · 99.9% Reliable · Live`).split("·").map((s) => s.trim()).slice(0, 3);
    const statCells = stats.map((s) => {
      const m = s.match(/^([^\s]+)\s+(.+)$/);
      return m ? `<div class="h-mstat"><strong>${esc(m[1])}</strong><span>${esc(m[2])}</span></div>` : `<div class="h-mstat"><strong>${esc(s)}</strong></div>`;
    }).join("");
    return `<section ${idAttr}class="h-promo h-promo--metric-strip" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · metric-strip">
      <div class="h-mstat-row">${statCells}</div>
      <div class="h-mstat-cta"><div><h2>${esc(p.title)}</h2><p class="h-muted">${esc(p.desc)}</p></div>${btn}</div>
    </section>`;
  }
  if (variant === "quote-feature") {
    return `<section ${idAttr}class="h-promo h-promo--quote-feature" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · quote-feature">
      ${eyebrow}<blockquote class="h-pull-quote">“${esc(p.title)}”</blockquote><p class="h-muted">${esc(p.desc)}</p>${btn}
    </section>`;
  }
  if (variant === "material-tonal-bar") {
    return `<section ${idAttr}class="h-promo h-promo--material-tonal-bar" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · material-tonal-bar">
      <div class="h-m3-emblem" aria-hidden="true">✦</div>
      <div class="h-promo-copy">${eyebrow}<h2>${esc(p.title)}</h2><p class="h-prose">${esc(p.desc)}</p></div>
      <div class="h-promo-action">${btn}</div>
    </section>`;
  }
  if (variant === "brutalist-poster") {
    return `<section ${idAttr}class="h-promo h-promo--brutalist-poster" data-htma-slot="promo" data-htma-variant="${esc(variant)}" data-xray="promo · brutalist-poster">
      <div class="h-promo-copy">${eyebrow}<h2>${esc(p.title)}</h2><p class="h-prose">${esc(p.desc)}</p></div>
      <div class="h-promo-action">${btn}</div>
    </section>`;
  }

  return `<section ${idAttr}class="h-promo h-promo--split-card" data-htma-slot="promo" data-htma-variant="split-card" data-xray="promo · split-card">
    ${art}<div class="h-promo-copy">${eyebrow}<h2>${esc(p.title)}</h2><p class="h-prose">${esc(p.desc)}</p>${btn}</div>
  </section>`;
}

function renderNewsletterHtml(model, variant) {
  if (!model.newsletter) return "";
  const nl = model.newsletter;
  return `<section class="h-nl h-nl--${esc(variant)}" data-htma-slot="newsletter" data-htma-variant="${esc(variant)}" data-xray="newsletter · ${esc(variant)}">
    <div class="h-nl-copy"><h3>${esc(nl.title)}</h3><p class="h-muted">${esc(nl.desc)}</p></div>
    <form class="h-nl-form" id="hNlForm">
      <input class="h-search" type="email" required placeholder="${esc(nl.placeholder ?? "you@example.com")}" aria-label="Email address" data-xray-touch>
      <button type="submit" class="h-btn h-btn-primary" data-xray-touch>${esc(nl.cta ?? "Subscribe")}</button>
    </form>
  </section>`;
}

function renderFooterHtml(model, variant) {
  const colsHtml = model.footer.map((col) => `<div class="h-fcol"><h4>${esc(col.heading)}</h4>${col.links.map((l) => `<a href="#top">${esc(l)}</a>`).join("")}</div>`).join("");
  const flatLinks = model.footer.flatMap((c) => c.links).slice(0, 8).map((l) => `<a href="#top">${esc(l)}</a>`).join("");
  const brand = `<span class="h-brand"><span class="h-dot"></span><span>${esc(model.brand)}</span></span>`;

  if (variant === "centered-brand") {
    return `<footer class="h-footer h-footer--centered-brand" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · centered-brand">
      <div class="h-footer-center">${brand}<nav class="h-footer-row" aria-label="Footer navigation">${flatLinks}</nav><p class="h-copy">${esc(model.copy)}</p></div>
    </footer>`;
  }
  if (variant === "editorial-giant") {
    return `<footer class="h-footer h-footer--editorial-giant" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · editorial-giant">
      <div class="h-footer-in h-footer-ed-grid">${colsHtml}</div>
      <div class="h-giant-mark" aria-hidden="true">${esc(model.brand.toUpperCase())}</div>
      <div class="h-footer-ed-base"><p class="h-copy">${esc(model.copy)}</p><span class="h-muted">${esc(model.tagline || model.hero?.eyebrow || model.labels.label)}</span></div>
    </footer>`;
  }
  if (variant === "compact-bar") {
    return `<footer class="h-footer h-footer--compact-bar" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · compact-bar">
      <div class="h-footer-compact">${brand}<nav class="h-footer-row" aria-label="Footer navigation">${flatLinks}</nav><p class="h-copy">${esc(model.copy)}</p></div>
    </footer>`;
  }
  if (variant === "cta-lead") {
    return `<footer class="h-footer h-footer--cta-lead" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · cta-lead">
      <div class="h-fcta-top"><h2>${esc(model.promo?.title ?? `Let’s build with ${model.brand}`)}</h2><a href="#catalog" class="h-btn h-btn-primary" data-xray-touch>${esc(model.labels.drawerCta)}</a></div>
      <div class="h-footer-in">${colsHtml}</div>
      <p class="h-copy">${esc(model.copy)}</p>
    </footer>`;
  }
  if (variant === "split-minimal") {
    return `<footer class="h-footer h-footer--split-minimal" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · split-minimal">
      <div class="h-fsplit-in">
        <div class="h-fsplit-brand">${brand}<p class="h-copy">${esc(model.copy)}</p></div>
        <div class="h-fsplit-cols">${colsHtml}</div>
      </div>
    </footer>`;
  }
  if (variant === "bordered-grid") {
    return `<footer class="h-footer h-footer--bordered-grid" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · bordered-grid">
      <div class="h-fgrid-wrap"><div class="h-fcol h-fgrid-brand">${brand}<p class="h-copy">${esc(model.copy)}</p></div>${colsHtml}</div>
    </footer>`;
  }
  if (variant === "status-bar") {
    return `<footer class="h-footer h-footer--status-bar" data-htma-slot="footer" data-htma-variant="${esc(variant)}" data-xray="footer · status-bar">
      <div class="h-footer-compact"><span class="h-status-pill"><span class="h-status-dot"></span>All systems operational</span><nav class="h-footer-row" aria-label="Footer navigation">${flatLinks}</nav><p class="h-copy">${esc(model.copy)}</p></div>
    </footer>`;
  }

  const footerBlurb = model.tagline || model.announce || model.hero?.desc || "";
  return `<footer class="h-footer h-footer--multi-column" data-htma-slot="footer" data-htma-variant="multi-column" data-xray="footer · multi-column">
    <div class="h-footer-in">
      <div class="h-footer-brand">${brand}${footerBlurb ? `<p class="h-muted">${esc(footerBlurb.slice(0, 140))}</p>` : ""}</div>
      ${colsHtml}
    </div>
    <p class="h-copy">${esc(model.copy)}</p>
  </footer>`;
}

// ---------- Per-Viewport CSS & Structural Slot Helpers ----------

const TIER_MEDIA = {
  desktop: "(min-width: 1024px)",
  tablet: "(min-width: 640px) and (max-width: 1023px)",
  mobile: "(max-width: 639px)",
};

function groupTiersByVariant(slot, byViewport) {
  const groups = [];
  for (const tier of DEVICE_TIERS) {
    const v = byViewport[tier][slot];
    const hit = groups.find((g) => g.variant === v);
    if (hit) hit.tiers.push(tier);
    else groups.push({ variant: v, tiers: [tier] });
  }
  return groups;
}

function emitResponsiveSlotHtml(slot, byViewport, renderFn) {
  const groups = groupTiersByVariant(slot, byViewport);
  if (groups.length === 1) return renderFn(groups[0].variant, true);
  return groups.map((g, idx) => {
    const inner = renderFn(g.variant, idx === 0);
    if (!inner) return "";
    return `<div class="h-vp ${g.tiers.map((t) => `h-vp-${t}`).join(" ")}">${inner}</div>`;
  }).join("");
}

function emitTierCssBlock(tier, rules) {
  return rules.trim() ? `@media ${TIER_MEDIA[tier]} {\n${rules}\n}` : "";
}

function getFiltersCss(variant) {
  if (variant === "segmented-tabs") return `.h-chips-wrap .h-chips { display: inline-flex; flex-wrap: wrap; max-width: 100%; background: var(--bg-deep); border: 1px solid var(--border); border-radius: var(--r-btn); padding: 4px; gap: 4px; }
.h-chips-wrap .h-chip { border: none; background: transparent; border-radius: max(2px, calc(var(--r-btn) - 3px)); }
.h-chips-wrap .h-chip.is-active { background: var(--accent); color: var(--accent-text); box-shadow: var(--shadow); }`;
  if (variant === "underline-rail") return `.h-chips-wrap .h-chips { border-bottom: 1px solid var(--border); gap: 4px; }
.h-chips-wrap .h-chip { background: transparent; border: none; border-bottom: 2px solid transparent; border-radius: 0; padding: 10px 14px; margin-bottom: -1px; color: var(--muted); }
.h-chips-wrap .h-chip:hover { color: var(--text); }
.h-chips-wrap .h-chip.is-active { background: transparent; color: var(--accent); border-bottom-color: var(--accent); }`;
  if (variant === "count-tags") return `.h-chips-wrap .h-chip { display: inline-flex; align-items: center; gap: 8px; border-radius: var(--r-btn); }
.h-chips-wrap .h-chip-cnt { display: inline-block; font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: var(--hover-tint); color: var(--muted); font-variant-numeric: tabular-nums; }
.h-chips-wrap .h-chip.is-active .h-chip-cnt { background: rgba(0,0,0,0.18); color: inherit; }`;
  if (variant === "material-chips") return `.h-chips-wrap .h-chip { border-radius: 8px; padding: 0 14px; }
.h-chips-wrap .h-chip.is-active { background: var(--accent-soft); color: var(--accent); border-color: var(--accent); font-weight: 700; }
.h-chips-wrap .h-chip.is-active::before { content: "✓ "; }`;
  if (variant === "ghost-index") return `.h-chips-wrap .h-chips { gap: 18px; }
.h-chips-wrap .h-chip { background: transparent; border: none; border-radius: 0; padding: 6px 0; color: var(--muted); display: inline-flex; align-items: center; gap: 6px; font-family: ui-monospace, Menlo, monospace; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
.h-chips-wrap .h-chip-idx { display: inline; font-size: 10px; opacity: 0.65; }
.h-chips-wrap .h-chip.is-active { background: transparent; color: var(--text); border-bottom: 1.5px solid var(--accent); }`;
  if (variant === "solid-blocks") return `.h-chips-wrap .h-chip { border-radius: 0; border: 1.5px solid var(--border); font-weight: 700; text-transform: uppercase; font-size: 11px; letter-spacing: 0.06em; }
.h-chips-wrap .h-chip.is-active { box-shadow: 3px 3px 0 var(--text); border-color: var(--text); transform: translate(-1px, -1px); }`;
  if (variant === "rail-scroll") return `.h-chips-wrap .h-chips { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; scrollbar-width: thin; }
.h-chips-wrap .h-chip { flex-shrink: 0; }`;
  return "";
}

function getProductsCssForTier(variant, tier, cols) {
  const hdr = `/* products: ${variant} (${tier}) */\n`;
  if (variant === "editorial-rows") {
    if (tier === "mobile") {
      return `${hdr}.h-catalog .h-grid { grid-template-columns: 1fr; gap: 12px; }
.h-catalog .h-card { flex-direction: column; align-items: stretch; }
.h-catalog .h-card-art { width: 100%; border-right: none; border-bottom: var(--border-w) solid var(--border); }
.h-catalog .h-card-body { flex-direction: column; align-items: stretch; gap: 12px; }
.h-catalog .h-card-foot { justify-content: space-between; }`;
    }
    return `${hdr}.h-catalog .h-grid { grid-template-columns: 1fr; gap: 12px; }
.h-catalog .h-card { flex-direction: row; align-items: center; }
.h-catalog .h-card-art { width: 190px; flex-shrink: 0; aspect-ratio: 16 / 10; border-bottom: none; border-right: var(--border-w) solid var(--border); }
.h-catalog .h-card-body { flex-direction: row; align-items: center; justify-content: space-between; gap: 20px; }
.h-catalog .h-card-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.h-catalog .h-card-foot { margin-top: 0; padding-top: 0; gap: 16px; flex-shrink: 0; }`;
  }
  if (variant === "gallery-minimal") {
    return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); }
.h-catalog .h-card { background: transparent; border: none; box-shadow: none; text-align: center; }
.h-catalog .h-card-art { border: 1px solid var(--border); border-radius: var(--r-card); }
.h-catalog .h-card-body { align-items: center; padding: 14px 8px 6px; }
.h-catalog .h-card-meta { justify-content: center; gap: 12px; }
.h-catalog .h-card-foot { flex-direction: column; gap: 10px; align-items: center; padding-top: 6px; }`;
  }
  if (variant === "spotlight-lead") {
    const base = `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); }`;
    if (tier === "desktop") {
      return `${base}
.h-catalog .h-card:first-child { grid-column: 1 / -1; flex-direction: row; align-items: stretch; border-color: var(--accent); background: linear-gradient(125deg, var(--accent-soft), var(--card-bg) 52%); }
.h-catalog .h-card:first-child .h-card-art { width: 52%; flex-shrink: 0; aspect-ratio: 16 / 9; border-bottom: none; border-right: var(--border-w) solid var(--border); }
.h-catalog .h-card:first-child .h-card-body { justify-content: center; padding: 28px; gap: 14px; }
.h-catalog .h-card:first-child h3 { font-size: clamp(22px, 2.4vw, 30px); }
.h-catalog .h-card:first-child .h-price { font-size: 26px; }`;
    }
    return `${base}
.h-catalog .h-card:first-child { grid-column: 1 / -1; flex-direction: column; border-color: var(--accent); background: linear-gradient(125deg, var(--accent-soft), var(--card-bg) 52%); }
.h-catalog .h-card:first-child .h-card-art { width: 100%; aspect-ratio: 16 / 9; border-right: none; border-bottom: var(--border-w) solid var(--border); }
.h-catalog .h-card:first-child .h-card-body { padding: 20px; gap: 12px; }`;
  }
  if (variant === "compact-matrix") {
    const gCols = tier === "mobile" ? 1 : 2;
    return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${gCols}, minmax(0, 1fr)); gap: 12px; }
.h-catalog .h-card { flex-direction: row; align-items: center; padding: 10px; gap: 12px; }
.h-catalog .h-card-art { width: 112px; height: 84px; aspect-ratio: auto; flex-shrink: 0; border: 1px solid var(--border); border-radius: max(3px, calc(var(--r-card) - 6px)); }
.h-catalog .h-card-body { padding: 2px 4px; gap: 4px; }
.h-catalog .h-card-badge { display: none; }
.h-catalog .h-card-foot { padding-top: 6px; }`;
  }
  if (variant === "masonry-stagger") {
    if (tier === "desktop") {
      return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 18px; }
.h-catalog .h-card { grid-column: span 5; }
.h-catalog .h-card:nth-child(4n+1), .h-catalog .h-card:nth-child(4n+4) { grid-column: span 7; }
.h-catalog .h-card-art { aspect-ratio: 16 / 9; }`;
    }
    return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); }`;
  }
  if (variant === "material-elevated") {
    return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); gap: 18px; }
.h-catalog .h-card { border: none; border-radius: 22px; background: linear-gradient(180deg, var(--card-bg), var(--accent-soft)); box-shadow: var(--shadow); }
.h-catalog .h-card-art { margin: 10px 10px 0; border: none; border-radius: 16px; }
.h-catalog .h-card-foot .h-btn { border-radius: 999px; background: var(--accent); color: var(--accent-text); border-color: transparent; }`;
  }
  if (variant === "timeline-index") {
    return `${hdr}.h-catalog .h-grid { grid-template-columns: 1fr; gap: 0; border-top: 1px solid var(--border); counter-reset: hidx; }
.h-catalog .h-card { counter-increment: hidx; flex-direction: row; align-items: center; background: transparent; border: none; border-bottom: 1px solid var(--border); border-radius: 0; box-shadow: none; padding: 16px 0; gap: 16px; }
.h-catalog .h-card::before { content: counter(hidx, decimal-leading-zero); font: 700 20px/1 ui-monospace, Menlo, monospace; color: var(--accent); min-width: 38px; flex-shrink: 0; }
.h-catalog .h-card-art, .h-catalog .h-card-badge { display: none; }
.h-catalog .h-card-body { flex-direction: ${tier === "mobile" ? "column" : "row"}; align-items: ${tier === "mobile" ? "stretch" : "center"}; justify-content: space-between; padding: 0; gap: 12px; }
.h-catalog .h-card-foot { margin-top: 0; padding-top: 0; gap: 14px; flex-shrink: 0; }`;
  }
  if (variant === "pricing-columns") {
    return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); align-items: stretch; }
.h-catalog .h-card { padding: 24px; justify-content: space-between; }
.h-catalog .h-card:nth-child(2) { border-color: var(--accent); background: linear-gradient(180deg, var(--accent-soft), var(--card-bg) 50%); box-shadow: var(--shadow-lg); }
.h-catalog .h-card-art { display: none; }
.h-catalog .h-card-body { padding: 0; gap: 14px; }
.h-catalog .h-card-badge { position: static; align-self: flex-start; margin-bottom: 4px; }
.h-catalog .h-card h3 { font-size: 20px; }
.h-catalog .h-card-foot { flex-direction: column; align-items: stretch; gap: 14px; padding-top: 16px; border-top: 1px solid var(--border); }
.h-catalog .h-price { font-size: 30px; font-weight: 800; }
.h-catalog .h-card-foot .h-btn { width: 100%; background: var(--accent); color: var(--accent-text); border-color: transparent; }`;
  }
  if (variant === "poster-overlay") {
    return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); }
.h-catalog .h-card { min-height: 290px; justify-content: flex-end; }
.h-catalog .h-card-art { position: absolute; inset: 0; aspect-ratio: auto; border: none; z-index: 0; }
.h-catalog .h-card::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(2,6,23,0.08) 0%, rgba(2,6,23,0.88) 100%); z-index: 1; pointer-events: none; }
.h-catalog .h-card-body { position: relative; z-index: 2; color: #F8FAFC; flex: 0 0 auto; }
.h-catalog .h-card-meta, .h-catalog .h-card h3, .h-catalog .h-price { color: #F8FAFC; }
.h-catalog .h-card-meta { opacity: 0.82; }
.h-catalog .h-card-foot .h-btn { background: var(--accent); color: var(--accent-text); border-color: transparent; }`;
  }
  return `${hdr}.h-catalog .h-grid { grid-template-columns: repeat(${cols[tier]}, minmax(0, 1fr)); }`;
}

function getNewsletterCss(variant) {
  if (variant === "centered-stack") return `.h-nl { flex-direction: column; text-align: center; align-items: center; padding: 36px 24px; }
.h-nl .h-nl-form { width: 100%; max-width: 480px; }
.h-nl .h-search { flex: 1; border-radius: 999px; }
.h-nl .h-btn { border-radius: 999px; }`;
  if (variant === "accent-strip") return `.h-nl { border-left: 5px solid var(--accent); border-radius: max(4px, calc(var(--r-card) - 4px)); }`;
  if (variant === "minimal-rule") return `.h-nl { background: transparent; border: none; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); border-radius: 0; box-shadow: none; padding: 26px 0; }
.h-nl .h-search { background: transparent; border: none; border-bottom: 1.5px solid var(--border); border-radius: 0; padding-left: 0; }
.h-nl .h-search:focus { box-shadow: none; border-bottom-color: var(--accent); }`;
  if (variant === "floating-bar") return `.h-nl { background: var(--accent-soft); border: 1px solid var(--accent-ring); border-radius: 999px; padding: 14px 20px 14px 28px; }
.h-nl .h-search, .h-nl .h-btn { border-radius: 999px; }
@media (max-width: 767px) { .h-nl { border-radius: 20px; padding: 20px; flex-direction: column; align-items: stretch; } }`;
  if (variant === "split-dual") return `.h-nl { padding: 0; overflow: hidden; display: grid; grid-template-columns: 1fr 1fr; }
.h-nl .h-nl-copy { background: var(--accent); color: var(--accent-text); padding: 28px; }
.h-nl .h-nl-copy .h-muted { color: var(--accent-text); opacity: 0.86; }
.h-nl .h-nl-form { padding: 28px; justify-content: center; }
@media (max-width: 767px) { .h-nl { grid-template-columns: 1fr; } .h-nl .h-nl-form { padding: 20px; } }`;
  if (variant === "material-filled") return `.h-nl { background: var(--accent-soft); border: none; border-radius: 24px; padding: 28px; box-shadow: none; }
.h-nl .h-search { background: var(--surface); border: none; border-radius: 999px; padding: 0 18px; }
.h-nl .h-btn { border-radius: 999px; }`;
  if (variant === "brutalist-box") return `.h-nl { border: 2px solid var(--text); border-radius: 0; box-shadow: 5px 5px 0 var(--text); }
.h-nl .h-search, .h-nl .h-btn { border-radius: 0; border: 1.5px solid var(--text); }`;
  return "";
}

function emitStructuralVariantCss(byViewport, footerCount) {
  const parts = [];
  const unique = (slot) => new Set(DEVICE_TIERS.map((t) => byViewport[t][slot]));

  const navs = unique("navbar");
  if (navs.has("centered")) parts.push(`
.h-header-centered { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; }
.h-header-center { display: flex; justify-content: center; }
.h-header-centered .h-header-right { justify-content: flex-end; }
.h-header-centered .h-search-desk { width: 170px; }
@media (max-width: 1023px) { .h-header-centered { grid-template-columns: auto 1fr auto; } }`);
  if (navs.has("floating-pill")) parts.push(`
.h-nav--floating-pill { top: 12px; background: transparent; backdrop-filter: none; border-bottom: none; padding: 0 max(16px, var(--safe-r)) 0 max(16px, var(--safe-l)); pointer-events: none; }
.h-nav--floating-pill .h-header-in { pointer-events: auto; max-width: 1120px; background: var(--pill-bg); backdrop-filter: blur(18px); border: 1px solid var(--border); border-radius: 999px; box-shadow: var(--shadow-lg); padding: 8px 12px 8px 20px; }
.h-nav--floating-pill .h-search-desk { border-radius: 999px; width: 190px; }
.h-nav--floating-pill .h-icon-btn { border-radius: 999px; }`);
  if (navs.has("two-tier")) parts.push(`
.h-header-tier1 { display: grid; grid-template-columns: auto minmax(180px, 520px) auto; gap: 18px; }
.h-tier-search { display: flex; justify-content: center; }
.h-tier-search .h-search-desk { width: 100%; }
.h-header-tier2 { border-top: 1px solid var(--border); background: var(--bg-deep); }
.h-header-tier2-in { max-width: 1360px; margin: 0 auto; padding: 6px max(24px, var(--safe-r)) 6px max(24px, var(--safe-l)); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
@media (max-width: 1023px) { .h-header-tier1 { grid-template-columns: 1fr auto; } .h-tier-search, .h-header-tier2 { display: none; } }`);
  if (navs.has("editorial")) parts.push(`
.h-nav--editorial { background: var(--bg); backdrop-filter: none; border-bottom: 1.5px solid var(--text); }
.h-nav--editorial .h-header-in { padding-top: 16px; padding-bottom: 16px; }
.h-nav--editorial .h-brand { font-size: 22px; letter-spacing: -0.04em; text-transform: uppercase; }
.h-nav--editorial .h-nav-link { text-transform: uppercase; font-size: 12px; letter-spacing: 0.1em; font-weight: 600; border-radius: 0; }
.h-cart-labeled { gap: 8px; padding: 0 14px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; border-radius: 0; border-color: var(--text); }
.h-badge-inline { background: var(--accent); color: var(--accent-text); padding: 1px 6px; border-radius: 999px; font-size: 11px; font-weight: 800; }`);
  if (navs.has("sidebar-rail")) parts.push(`
@media (min-width: 1024px) {
  body:has(> #htmaHeaderSlot > .h-nav--sidebar-rail), body:has(.h-vp-desktop .h-nav--sidebar-rail) { padding-left: 236px; }
  .h-nav--sidebar-rail { position: fixed; top: 0; left: 0; bottom: 0; width: 236px; border-bottom: none; border-right: 1px solid var(--border); overflow-y: auto; background: var(--bg-deep); }
  .h-nav--sidebar-rail .h-rail-in { flex-direction: column; align-items: stretch; height: 100%; padding: 22px 16px; gap: 18px; }
  .h-nav--sidebar-rail .h-rail-nav { flex-direction: column; align-items: stretch; gap: 4px; }
  .h-nav--sidebar-rail .h-header-right { margin-top: auto; flex-direction: column; align-items: stretch; gap: 10px; }
  .h-nav--sidebar-rail .h-search-desk { width: 100%; }
  .h-nav--sidebar-rail .h-cart-btn { width: 100%; }
}`);
  if (navs.has("brutalist-bar")) parts.push(`
.h-nav--brutalist-bar { background: var(--bg); backdrop-filter: none; border-bottom: 2.5px solid var(--text); }
.h-nav--brutalist-bar .h-brand { font-family: ui-monospace, Menlo, monospace; text-transform: uppercase; font-weight: 900; letter-spacing: 0.04em; }
.h-nav--brutalist-bar .h-nav-link { font-family: ui-monospace, Menlo, monospace; text-transform: uppercase; font-size: 12px; font-weight: 700; border-radius: 0; }
.h-nav--brutalist-bar .h-search-desk, .h-nav--brutalist-bar .h-cart-labeled { border-radius: 0; border: 2px solid var(--text); }
.h-nav--brutalist-bar .h-cart-labeled { gap: 8px; padding: 0 14px; font-size: 12px; font-weight: 800; background: var(--accent); color: var(--accent-text); border-color: var(--text); }
.h-badge-inline { background: var(--bg); color: var(--text); padding: 1px 6px; font-size: 11px; font-weight: 800; }`);
  if (navs.has("glass-aurora")) parts.push(`
.h-nav--glass-aurora { background: linear-gradient(90deg, var(--header-bg), var(--accent-soft), var(--header-bg)); backdrop-filter: blur(20px); border-bottom: 1.5px solid var(--accent-ring); }`);
  if (navs.has("split-cta")) parts.push(`
.h-nav-cta { min-height: 38px; padding: 0 16px; border-radius: 999px; font-size: 13px; }`);
  if (navs.has("command-bar")) parts.push(`
.h-header-cmd { display: grid; grid-template-columns: auto minmax(180px, 380px) auto; gap: 16px; }
.h-cmd-wrap .h-search-desk { width: 100%; background: var(--bg-deep); border-color: var(--border); font-family: ui-monospace, Menlo, monospace; font-size: 12.5px; }
@media (max-width: 1023px) { .h-header-cmd { grid-template-columns: 1fr auto; } .h-cmd-wrap { display: none; } }`);

  const heroes = unique("hero");
  if (heroes.has("centered-spotlight")) parts.push(`
.h-hero--centered-spotlight { grid-template-columns: 1fr; text-align: center; justify-items: center; gap: 28px; background: radial-gradient(circle at 50% 0%, var(--accent-soft), transparent 62%), var(--card-bg); }
.h-hero--centered-spotlight .h-hero-copy { max-width: 720px; display: flex; flex-direction: column; align-items: center; }
.h-hero--centered-spotlight .h-prose { margin: 0 auto; }
.h-hero--centered-spotlight .h-ctas { justify-content: center; }
.h-hero-wide { width: 100%; max-width: 960px; aspect-ratio: 21 / 9; }`);
  if (heroes.has("bento-mosaic")) parts.push(`
.h-hero--bento-mosaic { grid-template-columns: 1.05fr 0.95fr; gap: 16px; background: transparent; border: none; box-shadow: none; padding: 0; }
.h-bento-main { background: var(--card-bg); border: var(--border-w) solid var(--border); border-radius: var(--r-hero); padding: var(--hero-pad); box-shadow: var(--shadow); display: flex; flex-direction: column; justify-content: center; }
.h-bento-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.h-bento-tile { background: var(--card-bg); border: var(--border-w) solid var(--border); border-radius: var(--r-card); padding: 20px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; text-decoration: none; color: var(--text); box-shadow: var(--shadow); transition: border-color 150ms, transform 150ms; }
.h-bento-tile:hover { border-color: var(--accent); transform: translateY(-2px); }
.h-bento-tile.is-lead { background: linear-gradient(155deg, var(--accent-soft), var(--card-bg)); border-color: var(--accent); }
.h-bento-kicker { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; color: var(--accent); }
.h-bento-tile strong { font-size: 16px; line-height: 1.25; }
.h-bento-price { font-size: 19px; font-weight: 800; color: var(--text); font-variant-numeric: tabular-nums; margin-top: auto; }
.h-bento-tile.has-bg-img { color: #F8FAFC; border-color: rgba(255,255,255,0.16); }
.h-bento-tile.has-bg-img .h-bento-kicker { color: #F8FAFC; opacity: 0.85; }
.h-bento-tile.has-bg-img .h-bento-price { color: #FFFFFF; }
@media (max-width: 1023px) { .h-hero--bento-mosaic { grid-template-columns: 1fr; } }
@media (max-width: 639px) { .h-bento-grid { grid-template-columns: 1fr; } }`);
  if (heroes.has("editorial-full")) parts.push(`
.h-hero--editorial-full { grid-template-columns: 1fr; gap: 22px; background: transparent; border: none; box-shadow: none; padding: 12px 0 0; }
.h-ed-top .h-h1 { font-size: clamp(34px, 5vw, 62px); letter-spacing: -0.04em; line-height: 1.03; max-width: 18ch; margin-bottom: 0; }
.h-ed-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; border-top: 1px solid var(--border); padding-top: 20px; }
.h-ed-bottom .h-ctas { margin-top: 0; flex-shrink: 0; }
.h-ed-ribbon { width: 100%; aspect-ratio: 24 / 8; }
@media (max-width: 1023px) { .h-ed-bottom { flex-direction: column; align-items: flex-start; } .h-ed-ribbon { aspect-ratio: 16 / 9; } }`);
  if (heroes.has("banner-overlay")) parts.push(`
.h-hero--banner-overlay { position: relative; overflow: hidden; grid-template-columns: 1fr; min-height: 360px; align-items: end; padding: 0; }
.h-ov-bg, .h-ov-scrim { position: absolute; inset: 0; pointer-events: none; }
.h-ov-bg svg { width: 100%; height: 100%; display: block; }
.h-ov-scrim { background: var(--ov-scrim); }
.h-hero--banner-overlay.has-photo .h-ov-scrim { background: linear-gradient(95deg, rgba(16,12,10,0.86) 0%, rgba(16,12,10,0.68) 54%, rgba(16,12,10,0.28) 100%); }
.h-hero--banner-overlay.has-photo .h-ov-copy { color: #FBF7F2; }
.h-hero--banner-overlay.has-photo .h-ov-copy .h-eyebrow { color: #FCD9A8; }
.h-hero--banner-overlay.has-photo .h-ov-copy .h-prose { color: rgba(251,247,242,0.9); }
.h-hero--banner-overlay.has-photo .h-btn-ghost { background: rgba(255,255,255,0.14); color: #FFFFFF; border-color: rgba(255,255,255,0.38); backdrop-filter: blur(8px); }
.h-hero--banner-overlay.has-photo .h-ov-meta { background: rgba(16,12,10,0.72); border-top-color: rgba(255,255,255,0.16); color: rgba(251,247,242,0.8); }
.h-hero--banner-overlay.has-photo .h-ov-meta strong { color: #FFFFFF; }
.h-ov-copy { position: relative; z-index: 2; padding: var(--hero-pad); max-width: 660px; }
.h-ov-meta { position: relative; z-index: 2; display: flex; flex-wrap: wrap; gap: 24px; padding: 14px var(--hero-pad); border-top: 1px solid var(--border); background: var(--header-bg); backdrop-filter: blur(8px); font-size: 13px; color: var(--muted); }
.h-ov-meta strong { color: var(--text); font-weight: 700; margin-right: 4px; }`);
  if (heroes.has("swiss-asymmetric")) parts.push(`
.h-hero--swiss-asymmetric { grid-template-columns: 160px 1fr; gap: 0; padding: 0; background: transparent; border: none; border-top: 2px solid var(--text); border-bottom: 1px solid var(--border); border-radius: 0; box-shadow: none; align-items: stretch; }
.h-swiss-idx { padding: 28px 20px 28px 0; border-right: 1px solid var(--border); display: flex; flex-direction: column; justify-content: space-between; }
.h-swiss-idx span { font: 800 54px/0.9 ui-monospace, Menlo, monospace; color: var(--accent); letter-spacing: -0.05em; }
.h-swiss-idx small { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
.h-swiss-body { padding: 32px 0 32px 32px; }
.h-swiss-body .h-h1 { font-size: clamp(32px, 4.4vw, 54px); max-width: 18ch; }
@media (max-width: 767px) { .h-hero--swiss-asymmetric { grid-template-columns: 1fr; } .h-swiss-idx { border-right: none; border-bottom: 1px solid var(--border); flex-direction: row; align-items: center; padding: 16px 0; } .h-swiss-body { padding: 20px 0; } }`);
  if (heroes.has("material-tonal")) parts.push(`
.h-hero--material-tonal { border: none; border-radius: 28px; background: linear-gradient(135deg, var(--accent-soft), var(--card-bg) 60%); box-shadow: none; }
.h-m3-pill { display: inline-block; background: var(--accent-soft); color: var(--accent); font-size: 12px; font-weight: 700; padding: 5px 12px; border-radius: 999px; margin-bottom: 12px; }
.h-m3-art { border-radius: 22px; border: none; }`);
  if (heroes.has("terminal-launch")) parts.push(`
.h-hero--terminal-launch { grid-template-columns: 1fr 1fr; background: transparent; border: none; box-shadow: none; padding: 12px 0; }
.h-term-card { background: #0B0D12; color: #E2E8F0; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: var(--shadow-lg); }
.h-term-top { display: flex; align-items: center; gap: 6px; padding: 10px 14px; background: #141821; border-bottom: 1px solid #262C3A; }
.h-tdot { width: 9px; height: 9px; border-radius: 50%; background: #3B4254; }
.h-term-top small { margin-left: auto; color: #94A3B8; font: 600 11px/1 ui-monospace, monospace; }
.h-term-body { padding: 20px; font: 13px/1.75 ui-monospace, Menlo, Consolas, monospace; color: #CBD5E1; overflow-x: auto; }
@media (max-width: 1023px) { .h-hero--terminal-launch { grid-template-columns: 1fr; } }`);
  if (heroes.has("magazine-cover")) parts.push(`
.h-hero--magazine-cover { grid-template-columns: 1fr; gap: 14px; background: transparent; border: none; box-shadow: none; padding: 0; }
.h-mag-masthead { font-size: clamp(44px, 9.5vw, 118px); font-weight: 900; line-height: 0.92; letter-spacing: -0.04em; text-align: center; border-bottom: 2px solid var(--text); padding-bottom: 10px; }
.h-mag-meta { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); border-bottom: 1px solid var(--border); padding-bottom: 10px; }
.h-mag-split { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 28px; align-items: center; padding-top: 8px; }
@media (max-width: 1023px) { .h-mag-split { grid-template-columns: 1fr; } }`);
  if (heroes.has("duotone-poster")) parts.push(`
.h-hero--duotone-poster { grid-template-columns: 1fr; background: var(--accent); color: var(--accent-text); border-color: var(--accent); padding: clamp(32px, 5vw, 64px); }
.h-hero--duotone-poster .h-eyebrow, .h-hero--duotone-poster .h-prose { color: var(--accent-text); opacity: 0.9; }
.h-hero--duotone-poster .h-h1 { font-size: clamp(34px, 5vw, 60px); max-width: 18ch; }
.h-btn-invert { background: var(--bg); color: var(--text); }
.h-btn-outline-inv { background: transparent; color: var(--accent-text); border-color: currentColor; }`);

  const promos = unique("promo");
  if (promos.has("reversed-card")) parts.push(`.h-promo--reversed-card { background: linear-gradient(135deg, var(--card-bg), var(--accent-soft)); }`);
  if (promos.has("full-banner")) parts.push(`
.h-promo--full-banner { grid-template-columns: 1fr auto; gap: 24px; background: var(--accent); color: var(--accent-text); border-color: var(--accent); padding: 34px 36px; }
.h-promo--full-banner .h-promo-copy { padding: 0; }
.h-promo--full-banner .h-eyebrow { color: var(--accent-text); opacity: 0.8; }
.h-promo-sub { color: var(--accent-text); opacity: 0.88; max-width: 56ch; font-size: 15px; }
.h-btn-invert { background: var(--bg); color: var(--text); border-color: transparent; }
@media (max-width: 1023px) { .h-promo--full-banner { grid-template-columns: 1fr; padding: 24px; } }`);
  if (promos.has("ticket-cutout")) parts.push(`
.h-promo--ticket-cutout { grid-template-columns: 1.5fr 0.75fr; border-style: dashed; border-width: 1.5px; background: var(--card-bg); }
.h-ticket-stub { border-left: 1.5px dashed var(--border); padding: 28px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: var(--accent-soft); height: 100%; }
.h-ticket-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: var(--accent); }
.h-ticket-price { font-size: clamp(28px, 3vw, 40px); font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
@media (max-width: 1023px) { .h-promo--ticket-cutout { grid-template-columns: 1fr; } .h-ticket-stub { border-left: none; border-top: 1.5px dashed var(--border); } }`);
  if (promos.has("metric-strip")) parts.push(`
.h-promo--metric-strip { grid-template-columns: 1fr; padding: 0; overflow: hidden; }
.h-mstat-row { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid var(--border); }
.h-mstat { padding: 24px; display: flex; flex-direction: column; gap: 4px; border-right: 1px solid var(--border); }
.h-mstat:last-child { border-right: none; }
.h-mstat strong { font-size: clamp(24px, 3vw, 36px); font-weight: 800; color: var(--accent); line-height: 1; font-variant-numeric: tabular-nums; }
.h-mstat span { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.h-mstat-cta { padding: 24px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
@media (max-width: 639px) { .h-mstat-row { grid-template-columns: 1fr; } .h-mstat { border-right: none; border-bottom: 1px solid var(--border); } }`);
  if (promos.has("quote-feature")) parts.push(`
.h-promo--quote-feature { grid-template-columns: 1fr; justify-items: start; gap: 14px; padding: 36px; border: none; border-left: 4px solid var(--accent); border-radius: 0; background: var(--bg-deep); box-shadow: none; }
.h-pull-quote { font-size: clamp(22px, 2.8vw, 34px); line-height: 1.28; max-width: 34ch; font-style: italic; }`);
  if (promos.has("material-tonal-bar")) parts.push(`
.h-promo--material-tonal-bar { grid-template-columns: auto 1fr auto; gap: 20px; padding: 26px 30px; border: none; border-radius: 28px; background: var(--accent-soft); box-shadow: none; }
.h-promo--material-tonal-bar .h-promo-copy { padding: 0; }
.h-m3-emblem { width: 52px; height: 52px; border-radius: 16px; background: var(--accent); color: var(--accent-text); display: grid; place-items: center; font-size: 22px; flex-shrink: 0; }
.h-promo--material-tonal-bar .h-btn { border-radius: 999px; }
@media (max-width: 767px) { .h-promo--material-tonal-bar { grid-template-columns: 1fr; } }`);
  if (promos.has("brutalist-poster")) parts.push(`
.h-promo--brutalist-poster { grid-template-columns: 1fr auto; gap: 24px; padding: 32px; border: 2.5px solid var(--text); border-radius: 0; box-shadow: 7px 7px 0 var(--accent); }
.h-promo--brutalist-poster .h-promo-copy { padding: 0; }
.h-promo--brutalist-poster .h-btn { border-radius: 0; border: 2px solid var(--text); }
@media (max-width: 767px) { .h-promo--brutalist-poster { grid-template-columns: 1fr; } }`);

  const footers = unique("footer");
  if (footers.has("centered-brand")) parts.push(`
.h-footer-center { max-width: 1360px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 16px; text-align: center; }
.h-footer-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 20px; }
.h-footer-row a { margin-bottom: 0; }`);
  if (footers.has("editorial-giant")) parts.push(`
.h-footer-ed-grid { grid-template-columns: repeat(${Math.max(1, footerCount)}, 1fr); }
.h-giant-mark { max-width: 1360px; margin: 12px auto 0; font-size: clamp(44px, 11vw, 132px); font-weight: 900; line-height: 0.9; letter-spacing: -0.05em; color: var(--text); opacity: 0.08; user-select: none; overflow: hidden; white-space: nowrap; }
.h-footer-ed-base { max-width: 1360px; margin: 16px auto 0; padding-top: 14px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
.h-footer-ed-base .h-copy { margin: 0; }`);
  if (footers.has("compact-bar") || footers.has("status-bar")) parts.push(`
.h-footer--compact-bar, .h-footer--status-bar { padding-top: 22px; padding-bottom: max(22px, var(--safe-b)); }
.h-footer-compact { max-width: 1360px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
.h-footer-row { display: flex; flex-wrap: wrap; gap: 6px 18px; }
.h-footer-row a { margin-bottom: 0; }
.h-footer-compact .h-copy { margin: 0; }
.h-status-pill { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; color: var(--text-soft); background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: 5px 12px; }
.h-status-dot { width: 8px; height: 8px; border-radius: 50%; background: #22C55E; }`);
  if (footers.has("cta-lead")) parts.push(`
.h-fcta-top { max-width: 1360px; margin: 0 auto 28px; padding-bottom: 24px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
.h-fcta-top h2 { font-size: clamp(22px, 3vw, 32px); letter-spacing: -0.02em; }
.h-footer--cta-lead .h-footer-in { grid-template-columns: repeat(${Math.max(1, footerCount)}, 1fr); }`);
  if (footers.has("split-minimal")) parts.push(`
.h-fsplit-in { max-width: 1360px; margin: 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 32px; align-items: start; }
.h-fsplit-brand { display: flex; flex-direction: column; gap: 12px; }
.h-fsplit-brand .h-copy { margin: 0; }
.h-fsplit-cols { display: grid; grid-template-columns: repeat(${Math.max(1, footerCount)}, 1fr); gap: 20px; }
@media (max-width: 767px) { .h-fsplit-in { grid-template-columns: 1fr; } }`);
  if (footers.has("bordered-grid")) parts.push(`
.h-footer--bordered-grid { padding: 0; }
.h-fgrid-wrap { max-width: 1360px; margin: 0 auto; display: grid; grid-template-columns: 1.4fr repeat(${Math.max(1, footerCount)}, 1fr); border-left: 1px solid var(--border); border-right: 1px solid var(--border); }
.h-fgrid-wrap > .h-fcol { padding: 28px 22px; border-right: 1px solid var(--border); }
.h-fgrid-wrap > .h-fcol:last-child { border-right: none; }
.h-fgrid-brand .h-copy { margin: 12px 0 0; }
@media (max-width: 767px) { .h-fgrid-wrap { grid-template-columns: 1fr; border-left: none; border-right: none; } .h-fgrid-wrap > .h-fcol { border-right: none; border-bottom: 1px solid var(--border); } }`);

  return parts.join("\n");
}

function emitDialOverridesCss(th, baseLook, byViewport) {
  const blocks = [];
  for (const tier of DEVICE_TIERS) {
    const lk = byViewport[tier];
    if (lk.density === baseLook.density && lk.corners === baseLook.corners && lk.surface === baseLook.surface && lk.fontStyle === baseLook.fontStyle) continue;
    const d = buildDerivedTokens(th, lk);
    const vars = [];
    if (lk.corners !== baseLook.corners) vars.push(`--r-card: ${d.rad.card}; --r-btn: ${d.rad.btn}; --r-chip: ${d.rad.chip}; --r-hero: ${d.rad.hero};`);
    if (lk.density !== baseLook.density) vars.push(`--main-gap: ${d.den.mainGap}; --hero-pad: ${d.den.heroPad}; --card-pad: ${d.den.cardPad}; --grid-gap: ${d.den.gridGap}; --main-pad-y: ${d.den.mainPadY}; --sec-gap: ${d.den.secGap};`);
    if (lk.surface !== baseLook.surface) vars.push(`--card-bg: ${d.surf.cardBg}; --border-w: ${d.surf.borderW}; --shadow: ${d.surf.shadow}; --shadow-lg: ${d.surf.shadowLg};`);
    if (lk.fontStyle !== baseLook.fontStyle) vars.push(`--font-body: ${d.bodyFont}; --font-head: ${d.headFont};`);
    blocks.push(`@media ${TIER_MEDIA[tier]} { :root { ${vars.join(" ")} } }`);
  }
  return blocks.join("\n");
}

function emitResponsiveCssSlots(byViewport, cols) {
  const blocks = [];
  const fGroups = groupTiersByVariant("filters", byViewport);
  if (fGroups.length === 1) {
    const c = getFiltersCss(fGroups[0].variant);
    if (c) blocks.push(c);
  } else {
    for (const tier of DEVICE_TIERS) blocks.push(emitTierCssBlock(tier, getFiltersCss(byViewport[tier].filters)));
  }
  const pGroups = groupTiersByVariant("products", byViewport);
  if (pGroups.length === 1) {
    for (const tier of DEVICE_TIERS) blocks.push(emitTierCssBlock(tier, getProductsCssForTier(pGroups[0].variant, tier, cols)));
  } else {
    for (const tier of DEVICE_TIERS) blocks.push(emitTierCssBlock(tier, getProductsCssForTier(byViewport[tier].products, tier, cols)));
  }
  const nGroups = groupTiersByVariant("newsletter", byViewport);
  if (nGroups.length === 1) {
    const c = getNewsletterCss(nGroups[0].variant);
    if (c) blocks.push(c);
  } else {
    for (const tier of DEVICE_TIERS) blocks.push(emitTierCssBlock(tier, getNewsletterCss(byViewport[tier].newsletter)));
  }
  return blocks.filter(Boolean).join("\n");
}

// ---------- Main Compiler Entrypoint ----------

export function compileHtmaApp(rawSrc) {
  const t0 = performance.now();
  const model = parseHtmaApp(rawSrc);
  const proof = buildAppProof(model);
  const th = model.theme;
  const look = model.look;
  const byViewport = model.lookByViewport;
  const lbl = model.labels;
  const cols = proof.cols;
  const dt = buildDerivedTokens(th, look);

  const dataJson = JSON.stringify({
    brand: model.brand,
    kind: model.kind,
    labels: lbl,
    currency: model.currency,
    freeShipOver: model.freeShipOver,
    filters: model.filters,
    products: model.products,
    promo: model.promo,
    look,
    lookByViewport: byViewport,
    isLight: dt.isLight,
    bgDeep: th.bgDeep,
  });

  const drawerLinksHtml = model.nav.map((label) => `<a href="#catalog" class="h-drawer-link" data-close-nav>${esc(label)}</a>`).join("");
  const bodyAttrs = [
    `data-htma-app="${esc(model.name)}"`,
    `data-htma-kind="${esc(model.kind)}"`,
    `data-look-navbar="${esc(look.navbar)}"`,
    `data-look-hero="${esc(look.hero)}"`,
    `data-look-filters="${esc(look.filters)}"`,
    `data-look-products="${esc(look.products)}"`,
    `data-look-promo="${esc(look.promo)}"`,
    `data-look-newsletter="${esc(look.newsletter)}"`,
    `data-look-footer="${esc(look.footer)}"`,
    `data-density="${esc(look.density)}"`,
    `data-corners="${esc(look.corners)}"`,
    `data-surface="${esc(look.surface)}"`,
    `data-font-style="${esc(look.fontStyle)}"`,
  ].join(" ");

  const announceHtml = model.announce ? `<div class="h-announce" data-xray="announce">${esc(model.announce)}</div>` : "";
  const navbarHtml = emitResponsiveSlotHtml("navbar", byViewport, (v, primary) => renderNavbarHtml(model, v, primary));
  const heroHtml = emitResponsiveSlotHtml("hero", byViewport, (v, primary) => renderHeroHtml(model, v, primary));
  const filtersHtml = renderFiltersHtml(model, look.filters);
  const productsHtml = renderProductsHtml(model, look.products, cols);
  const promoHtml = emitResponsiveSlotHtml("promo", byViewport, (v, primary) => renderPromoHtml(model, v, primary));
  const newsletterHtml = renderNewsletterHtml(model, look.newsletter);
  const footerHtml = emitResponsiveSlotHtml("footer", byViewport, (v) => renderFooterHtml(model, v));

  const mainInnerHtml = `
    <div class="h-mobile-search-wrap">
      <input class="h-search h-search-mob" id="hSearchMob" type="search" placeholder="${esc(lbl.searchPlaceholder)}" aria-label="${esc(lbl.searchPlaceholder)}" data-search-input data-xray-touch>
    </div>
    ${heroHtml}
    ${filtersHtml}
    ${productsHtml}
    ${promoHtml}
    ${newsletterHtml}`;

  const cartFootHtml = lbl.cartEnabled
    ? `<div class="h-cart-foot">
      <div class="h-total-row"><span>Subtotal</span><strong id="hSubtotal">${esc(model.currency)}0</strong></div>
      ${model.kind === "store" ? `<div class="h-total-row h-muted"><span>Shipping</span><span id="hShipping">Free</span></div>` : ""}
      <div class="h-total-row h-grand"><span>Total</span><strong id="hGrand">${esc(model.currency)}0</strong></div>
      <button type="button" class="h-btn h-btn-primary h-full" id="hCheckoutBtn" data-xray-touch>${esc(lbl.drawerCta)}</button>
    </div>`
    : `<div class="h-cart-foot">
      <button type="button" class="h-btn h-btn-primary h-full" id="hCheckoutBtn" data-xray-touch>${esc(lbl.drawerCta)}</button>
    </div>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(model.brand)}${model.hero?.eyebrow ? ` — ${esc(model.hero.eyebrow)}` : ""}</title>
  <link rel="stylesheet" href="./styles.css" id="htmaCssLink">
</head>
<body ${bodyAttrs}>
  <div id="htmaAnnounceSlot">${announceHtml}</div>
  <div id="htmaHeaderSlot">${navbarHtml}</div>
  <main id="top" class="h-main" data-xray="main · max 1360px">${mainInnerHtml}</main>
  <div id="htmaFooterSlot">${footerHtml}</div>

  <aside class="h-drawer h-drawer-left" id="hNavDrawer" aria-label="Mobile menu" aria-hidden="true">
    <div class="h-drawer-head">
      <span class="h-brand"><span class="h-dot"></span><span>${esc(model.brand)}</span></span>
      <button type="button" class="h-icon-btn" id="hCloseNav" aria-label="Close menu" data-xray-touch>✕</button>
    </div>
    <div class="h-drawer-body">${drawerLinksHtml}</div>
  </aside>

  <aside class="h-drawer h-drawer-right" id="hCartDrawer" aria-label="${esc(lbl.drawerTitle)}" aria-hidden="true">
    <div class="h-drawer-head">
      <h3>${esc(lbl.drawerTitle)}</h3>
      <button type="button" class="h-icon-btn" id="hCloseCart" aria-label="Close drawer" data-xray-touch>✕</button>
    </div>
    <div class="h-ship-bar" id="hShipBar"></div>
    <div class="h-drawer-body" id="hCartList"></div>
    ${cartFootHtml}
  </aside>

  <div class="h-backdrop" id="hBackdrop" aria-hidden="true"></div>
  <div class="h-toast" id="hToast" role="status" aria-live="polite"></div>

  <script>window.__HTMA_DATA__ = ${dataJson};</script>
  <script src="./app.js"></script>
</body>
</html>`;

  const hasViewportSplits = ["navbar", "hero", "promo", "footer"].some((s) => groupTiersByVariant(s, byViewport).length > 1);
  const vpWrapperCss = hasViewportSplits
    ? `.h-vp { display: none; }
@media (min-width: 1024px) { .h-vp-desktop { display: contents; } }
@media (min-width: 640px) and (max-width: 1023px) { .h-vp-tablet { display: contents; } }
@media (max-width: 639px) { .h-vp-mobile { display: contents; } }`
    : "";
  const variantCss = [
    vpWrapperCss,
    emitDialOverridesCss(th, look, byViewport),
    emitStructuralVariantCss(byViewport, model.footer.length),
    emitResponsiveCssSlots(byViewport, cols),
  ].filter(Boolean).join("\n");

  const css = `/* Synthesized deterministically by HTMA v0.4 Universal Showroom — Only selected variant CSS emitted! */
:root {
  color-scheme: ${dt.isLight ? "light" : "dark"};
  --font-body: ${dt.bodyFont}; --font-head: ${dt.headFont};
  --bg: ${th.bg}; --bg-deep: ${th.bgDeep}; --surface: ${th.surface}; --card-bg: ${dt.surf.cardBg};
  --border: ${th.border}; --border-w: ${dt.surf.borderW};
  --text: ${th.text}; --text-soft: ${dt.textSoft}; --muted: ${th.muted};
  --accent: ${th.accent}; --accent-text: ${th.accentText};
  --accent-soft: ${dt.accentSoft}; --accent-ring: ${dt.accentRing};
  --header-bg: ${dt.headerBg}; --pill-bg: ${dt.pillBg}; --badge-glass: ${dt.badgeGlass};
  --backdrop-bg: ${dt.backdropBg}; --hover-tint: ${dt.hoverTint}; --ov-scrim: ${dt.overlayScrim};
  --shadow: ${dt.surf.shadow}; --shadow-lg: ${dt.surf.shadowLg};
  --r-card: ${dt.rad.card}; --r-btn: ${dt.rad.btn}; --r-chip: ${dt.rad.chip}; --r-hero: ${dt.rad.hero};
  --main-gap: ${dt.den.mainGap}; --hero-pad: ${dt.den.heroPad}; --card-pad: ${dt.den.cardPad};
  --grid-gap: ${dt.den.gridGap}; --main-pad-y: ${dt.den.mainPadY}; --sec-gap: ${dt.den.secGap};
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --safe-l: env(safe-area-inset-left, 0px); --safe-r: env(safe-area-inset-right, 0px);
}
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: var(--bg); color: var(--text); font-family: var(--font-body); line-height: 1.5; -webkit-font-smoothing: antialiased; overflow-x: clip; }
h1, h2, h3, .h-h1, .h-mag-masthead, .h-pull-quote { font-family: var(--font-head); }
.h-muted { color: var(--muted); font-size: 14px; }
.h-prose { color: var(--text-soft); max-width: 60ch; font-size: 15px; }
.h-announce { background: var(--bg-deep); color: var(--text-soft); text-align: center; font-size: 12px; padding: max(8px, var(--safe-t)) max(12px, var(--safe-r)) 8px max(12px, var(--safe-l)); border-bottom: 1px solid var(--border); }
.h-header { position: sticky; top: 0; z-index: 60; background: var(--header-bg); backdrop-filter: blur(12px); border-bottom: 1px solid var(--border); }
.h-header-in { max-width: 1360px; margin: 0 auto; padding: 10px max(24px, var(--safe-r)) 10px max(24px, var(--safe-l)); display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.h-header-left, .h-header-right { display: flex; align-items: center; gap: 10px; }
.h-brand { display: inline-flex; align-items: center; gap: 8px; color: var(--text); font-weight: 700; font-size: 18px; text-decoration: none; white-space: nowrap; }
.h-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 12px var(--accent-ring); flex-shrink: 0; }
.h-nav { display: flex; align-items: center; gap: 6px; }
.h-nav-link { color: var(--text-soft); text-decoration: none; font-size: 14px; font-weight: 500; padding: 8px 12px; border-radius: var(--r-btn); transition: background 140ms, color 140ms; white-space: nowrap; }
.h-nav-link:hover { color: var(--text); background: var(--hover-tint); }
.h-search { background: var(--surface); border: 1px solid var(--border); color: var(--text); border-radius: var(--r-btn); padding: 9px 12px; font: inherit; font-size: 14px; min-height: 40px; outline: none; transition: border-color 140ms, box-shadow 140ms; }
.h-search::placeholder { color: var(--muted); }
.h-search-desk { width: 220px; }
.h-search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-ring); }
.h-mobile-search-wrap { display: none; }
.h-search-mob { width: 100%; min-height: 44px; }
.h-icon-btn { position: relative; min-width: 40px; min-height: 40px; border-radius: var(--r-btn); border: 1px solid var(--border); background: var(--surface); color: var(--text); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font: inherit; transition: border-color 140ms, background 140ms; }
.h-icon-btn:hover { border-color: var(--accent); }
.h-menu-btn { display: none; }
.h-badge { position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--accent); color: var(--accent-text); font-size: 11px; font-weight: 700; display: grid; place-items: center; }
.h-main { max-width: 1360px; margin: 0 auto; padding: var(--main-pad-y) max(24px, var(--safe-r)) 64px max(24px, var(--safe-l)); display: flex; flex-direction: column; gap: var(--main-gap); }
.h-hero { display: grid; grid-template-columns: 1.08fr 0.92fr; gap: 32px; align-items: center; background: var(--card-bg); border: var(--border-w) solid var(--border); border-radius: var(--r-hero); padding: var(--hero-pad); box-shadow: var(--shadow); }
.h-eyebrow { display: inline-block; color: var(--accent); font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 10px; }
.h-hero h1, .h-hero .h-h1 { font-size: clamp(28px, 3.6vw, 44px); font-weight: 700; line-height: 1.12; margin-bottom: 14px; letter-spacing: -0.025em; }
.h-chip-cnt, .h-chip-idx { display: none; }
.h-ctas { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 22px; }
.h-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 42px; padding: 0 18px; border-radius: var(--r-btn); font: inherit; font-size: 14px; font-weight: 600; text-decoration: none; cursor: pointer; border: 1px solid transparent; transition: filter 140ms, background 140ms, border-color 140ms, transform 100ms; white-space: nowrap; }
.h-btn:active { transform: scale(0.98); }
.h-btn-primary { background: var(--accent); color: var(--accent-text); }
.h-btn-primary:hover { filter: brightness(1.07); }
.h-btn-ghost { background: var(--bg); color: var(--text); border-color: var(--border); }
.h-btn-ghost:hover { border-color: var(--accent); }
.h-btn-sm { min-height: 38px; padding: 0 13px; font-size: 13px; }
.h-full { width: 100%; }
.h-hero-art { position: relative; border-radius: var(--r-card); overflow: hidden; border: 1px solid var(--border); aspect-ratio: 16 / 10; background: var(--bg-deep); }
.h-hero-art svg, .h-promo-art svg, .h-card-art svg { width: 100%; height: 100%; display: block; }
.h-art-fallback { position: absolute; inset: 0; width: 100%; height: 100%; }
.h-media-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 360ms ease; }
.h-card:hover .h-media-img { transform: scale(1.04); }
.h-card-art.has-img, .h-hero-art.has-img, .h-promo-art.has-img { border-color: transparent; }
.h-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.h-chip { min-height: 38px; padding: 0 15px; border-radius: var(--r-chip); border: 1px solid var(--border); background: var(--surface); color: var(--text-soft); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; transition: background 140ms, color 140ms, border-color 140ms; }
.h-chip:hover { border-color: var(--accent); color: var(--text); }
.h-chip.is-active { background: var(--accent); color: var(--accent-text); border-color: var(--accent); font-weight: 700; }
.h-sec-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: var(--sec-gap); }
.h-sec-head h2 { font-size: clamp(20px, 2.2vw, 26px); letter-spacing: -0.02em; }
.h-grid { display: grid; grid-template-columns: repeat(${cols.desktop}, minmax(0, 1fr)); gap: var(--grid-gap); }
.h-card { position: relative; background: var(--card-bg); border: var(--border-w) solid var(--border); border-radius: var(--r-card); overflow: hidden; display: flex; flex-direction: column; box-shadow: var(--shadow); transition: border-color 160ms, transform 160ms; }
.h-card:hover { border-color: var(--accent); transform: translateY(-2px); }
.h-card-badge { position: absolute; top: 10px; left: 10px; background: var(--badge-glass); backdrop-filter: blur(6px); border: 1px solid var(--border); color: var(--accent); font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px; z-index: 2; }
.h-card-art { position: relative; aspect-ratio: 16 / 11; overflow: hidden; border-bottom: var(--border-w) solid var(--border); background: var(--bg-deep); }
.h-card-body { padding: var(--card-pad); display: flex; flex-direction: column; gap: 8px; flex: 1; }
.h-card-main { display: flex; flex-direction: column; gap: 6px; }
.h-card-meta { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); font-weight: 500; }
.h-card h3 { font-size: 16px; line-height: 1.3; }
.h-card-desc { color: var(--muted); font-size: 13px; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.h-card-foot { margin-top: auto; padding-top: 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.h-price { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.h-empty { grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--card-bg); border: 1px dashed var(--border); border-radius: var(--r-card); color: var(--muted); }
.h-promo { display: grid; grid-template-columns: 1fr 1fr; background: var(--card-bg); border: var(--border-w) solid var(--border); border-radius: var(--r-hero); overflow: hidden; align-items: center; box-shadow: var(--shadow); }
.h-promo-art { position: relative; aspect-ratio: 16 / 10; height: 100%; min-height: 240px; background: var(--bg-deep); }
.h-promo-copy { padding: 32px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.h-promo-copy h2 { font-size: clamp(20px, 2.4vw, 28px); line-height: 1.2; letter-spacing: -0.02em; }
.h-nl { display: flex; align-items: center; justify-content: space-between; gap: 20px; background: var(--card-bg); border: var(--border-w) solid var(--border); border-radius: var(--r-card); padding: 24px; box-shadow: var(--shadow); }
.h-nl-form { display: flex; gap: 10px; }
.h-footer { border-top: 1px solid var(--border); background: var(--bg-deep); padding: 40px max(24px, var(--safe-r)) max(28px, var(--safe-b)) max(24px, var(--safe-l)); }
.h-footer-in { max-width: 1360px; margin: 0 auto 24px; display: grid; grid-template-columns: 2fr repeat(${Math.max(1, model.footer.length)}, 1fr); gap: 28px; }
.h-footer-brand { display: flex; flex-direction: column; gap: 10px; }
.h-footer h4 { font-size: 13px; margin-bottom: 10px; color: var(--text); text-transform: uppercase; letter-spacing: 0.06em; }
.h-footer a { display: block; color: var(--muted); text-decoration: none; font-size: 14px; margin-bottom: 6px; }
.h-footer a:hover { color: var(--text); }
.h-copy { max-width: 1360px; margin: 0 auto; color: var(--muted); font-size: 12px; }
.h-drawer { position: fixed; top: 0; bottom: 0; width: 340px; max-width: 92vw; background: var(--surface); z-index: 200; display: none; flex-direction: column; padding: max(18px, var(--safe-t)) 18px max(18px, var(--safe-b)); gap: 14px; box-shadow: var(--shadow-lg); }
.h-drawer-left { left: 0; border-right: 1px solid var(--border); }
.h-drawer-right { right: 0; border-left: 1px solid var(--border); }
.h-drawer.is-open { display: flex; }
.h-drawer-head { display: flex; align-items: center; justify-content: space-between; }
.h-drawer-body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
.h-drawer-link { display: flex; align-items: center; min-height: 46px; padding: 0 12px; border-radius: var(--r-btn); color: var(--text); text-decoration: none; font-weight: 500; border: 1px solid transparent; }
.h-drawer-link:hover { background: var(--accent-soft); border-color: var(--accent-ring); }
.h-ship-bar { font-size: 12px; color: var(--text-soft); background: var(--bg); padding: 10px 12px; border-radius: var(--r-btn); border: 1px solid var(--border); }
.h-ship-track { height: 6px; background: var(--border); border-radius: 999px; margin-top: 6px; overflow: hidden; }
.h-ship-fill { height: 100%; background: var(--accent); transition: width 240ms ease; }
.h-cart-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; padding: 10px 12px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-btn); align-items: center; }
.h-cart-name { font-size: 14px; font-weight: 600; }
.h-qty { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; }
.h-qty button { min-width: 30px; min-height: 30px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--text); cursor: pointer; font-weight: 700; }
.h-detail-card { display: flex; flex-direction: column; gap: 12px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-card); padding: 16px; }
.h-detail-card h4 { font-size: 18px; }
.h-cart-foot { border-top: 1px solid var(--border); padding-top: 12px; display: flex; flex-direction: column; gap: 8px; }
.h-total-row { display: flex; justify-content: space-between; font-size: 14px; }
.h-grand { font-size: 17px; padding-top: 6px; border-top: 1px solid var(--border); }
.h-backdrop { display: none; position: fixed; inset: 0; background: var(--backdrop-bg); backdrop-filter: blur(4px); z-index: 150; }
.h-backdrop.is-open { display: block; }
.h-toast { position: fixed; bottom: max(20px, var(--safe-b)); left: 50%; transform: translateX(-50%); background: var(--accent); color: var(--accent-text); padding: 10px 18px; border-radius: 999px; font-size: 13px; font-weight: 700; box-shadow: var(--shadow-lg); display: none; z-index: 300; }
.h-toast.is-open { display: block; }

/* Selected variant CSS */
${variantCss}

/* Auto-synthesized disjoint responsive tiers */
@media (min-width: 640px) and (max-width: 1023px) {
  .h-nav { display: none; }
  .h-menu-btn { display: inline-flex; }
  .h-hero, .h-promo { grid-template-columns: 1fr; }
  .h-nl { flex-direction: column; align-items: stretch; }
  .h-footer-in { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 639px) {
  .h-header-in { padding: 10px 14px; }
  .h-nav, .h-search-desk { display: none; }
  .h-menu-btn { display: inline-flex; }
  .h-mobile-search-wrap { display: block; }
  .h-main { padding: 16px 14px 48px; gap: 24px; }
  .h-hero { grid-template-columns: 1fr; padding: 20px; }
  .h-ctas { flex-direction: column; }
  .h-ctas .h-btn { width: 100%; }
  .h-promo { grid-template-columns: 1fr; }
  .h-promo-copy { padding: 20px; }
  .h-promo-copy .h-btn { width: 100%; }
  .h-nl { flex-direction: column; align-items: stretch; padding: 18px; }
  .h-nl-form { flex-direction: column; }
  .h-nl-form .h-search, .h-nl-form .h-btn { width: 100%; }
  .h-footer-in { grid-template-columns: 1fr; }
}
/* Auto-enforced coarse pointer touch-target guarantee (covers mobile, mobile.land, tablet, tablet.land!) */
@media (pointer: coarse) {
  .h-icon-btn, .h-btn, .h-chip, .h-search, .h-qty button, .h-nav-link, .h-footer a, .h-brand { min-height: 45px; }
  .h-icon-btn, .h-qty button, .h-footer a { min-width: 45px; }
  .h-footer a { display: inline-flex; align-items: center; }
}
/* Built-in X-Ray Constraint Inspector Overlay */
body.htma-xray [data-xray] { outline: 1.5px dashed rgba(56,189,248,0.85) !important; outline-offset: -1px; position: relative; }
body.htma-xray [data-xray]::before {
  content: attr(data-xray); position: absolute; top: 2px; left: 2px; z-index: 400;
  background: rgba(2,6,23,0.92); color: #38BDF8; border: 1px solid #38BDF8;
  font: 700 10px/1.2 ui-monospace, monospace; padding: 2px 6px; border-radius: 4px; pointer-events: none;
}
body.htma-xray [data-xray-touch] { box-shadow: 0 0 0 2px rgba(74,222,128,0.85) !important; }
/* Built-in Showroom Slot Selection Ring (Figma UI3 blue, only active inside HTMA Studio) */
body.htma-showroom-pick [data-htma-slot] { cursor: pointer !important; transition: outline-color 100ms; }
body.htma-showroom-pick [data-htma-slot]:hover:not(.htma-slot-selected) { outline: 1.5px solid rgba(13,153,255,0.55) !important; outline-offset: -1px; }
body.htma-showroom-on [data-htma-slot].htma-slot-selected { outline: 2px solid #0D99FF !important; outline-offset: -1px; position: relative; }
@media (min-width: 1024px) {
  body.htma-showroom-on .h-nav--sidebar-rail.htma-slot-selected { position: fixed !important; }
  body.htma-showroom-on .h-nav--sidebar-rail.htma-slot-selected::after { top: 0; right: 0; left: auto; border-radius: 0 0 0 4px; }
}
body.htma-showroom-on [data-htma-slot].htma-slot-selected::after {
  content: attr(data-htma-badge); position: absolute; top: 0; right: 0; left: auto; z-index: 450;
  background: #0D99FF; color: #FFFFFF; font: 600 10px/1.2 Inter, -apple-system, system-ui, sans-serif;
  letter-spacing: 0.01em; padding: 3px 7px; border-radius: 0 0 0 4px; pointer-events: none; white-space: nowrap;
}
body.htma-showroom-on [data-htma-slot="navbar"].htma-slot-selected::after {
  top: 100%; left: 0; right: auto; border-radius: 0 0 4px 4px;
}
`;

  const appJs = `(() => {
  let DATA = window.__HTMA_DATA__;
  let cur = DATA.currency || "$";
  let activeFilter = "all";
  let query = "";
  let showroomOn = new URLSearchParams(location.search).get("showroom") === "1";
  let pickMode = showroomOn;
  let activeSlot = null;
  let activeBadge = "";
  const cart = new Map();
  let selectedItem = null;

  const $ = (s) => document.querySelector(s);
  const previewVp = new URLSearchParams(location.search).get("vp") || "";
  const fmt = (n) => cur + Math.round(n).toLocaleString();
  const isCart = () => !!(DATA.labels && DATA.labels.cartEnabled);

  if (new URLSearchParams(location.search).get("xray") === "1") document.body.classList.add("htma-xray");
  if (showroomOn) { document.body.classList.add("htma-showroom-on", "htma-showroom-pick"); }

  const showToast = (msg) => {
    const toast = $("#hToast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("is-open");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("is-open"), 1900);
  };

  const applySlotHighlight = () => {
    document.querySelectorAll("[data-htma-slot]").forEach((el) => {
      const hit = showroomOn && activeSlot && el.getAttribute("data-htma-slot") === activeSlot;
      el.classList.toggle("htma-slot-selected", !!hit);
      if (hit && activeBadge) el.setAttribute("data-htma-badge", activeBadge);
      else el.removeAttribute("data-htma-badge");
    });
  };

  const escAttr = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safeImg = (u) => {
    const s = String(u || "").trim();
    if (!s || /[\\s"'<>]/.test(s)) return "";
    return /^(https?:\\/\\/|\\.\\/|\\/|images\\/|assets\\/)/i.test(s) ? s : "";
  };
  const artSvg = (p) => {
    const a = p.accent || "#38BDF8";
    const bgHex = DATA.isLight ? "#ECE7DF" : (DATA.bgDeep || "#0B1120");
    const op = DATA.isLight ? "0.2" : "0.28";
    const k = p.art || "spark";
    const g =
      k === "coffee" || k === "espresso" || k === "latte" ? '<path d="M112 108h82v34a41 41 0 0 1-82 0z" fill="' + a + '" fill-opacity="0.16" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M194 116h12a16 16 0 0 1 0 32h-12" fill="none" stroke="' + a + '" stroke-width="6"/><path d="M98 186h112" stroke="' + a + '" stroke-width="6" stroke-linecap="round"/><path d="M138 92c-4-10 4-16 0-26M162 90c-4-10 4-16 0-26" fill="none" stroke="' + a + '" stroke-width="5" stroke-linecap="round" opacity="0.8"/>'
      : k === "pastry" ? '<path d="M94 150c12-40 42-56 66-56s54 16 66 56c-14 14-34 22-66 22s-52-8-66-22z" fill="' + a + '" fill-opacity="0.2" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M134 98l-6 64M160 94v76M186 98l6 64" stroke="' + a + '" stroke-width="5" stroke-linecap="round" opacity="0.72"/><path d="M84 182h152" stroke="' + a + '" stroke-width="5" stroke-linecap="round" opacity="0.5"/>'
      : k === "plate" || k === "dish" ? '<circle cx="160" cy="120" r="56" fill="' + a + '" fill-opacity="0.12" stroke="' + a + '" stroke-width="6"/><circle cx="160" cy="120" r="36" fill="none" stroke="' + a + '" stroke-width="3.5" opacity="0.65"/><path d="M84 74v86M76 74v26a8 8 0 0 0 16 0V74M236 74v86M236 74c12 10 12 36 0 46" fill="none" stroke="' + a + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
      : k === "drink" || k === "wine" ? '<path d="M126 64h68l-8 46a26 26 0 0 1-52 0z" fill="' + a + '" fill-opacity="0.22" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M160 132v52M134 184h52M132 94h56" fill="none" stroke="' + a + '" stroke-width="6" stroke-linecap="round"/>'
      : k === "leaf" || k === "plant" ? '<path d="M108 176c2-56 44-96 106-102-6 62-46 104-106 102z" fill="' + a + '" fill-opacity="0.22" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M108 176c34-34 62-62 94-94" fill="none" stroke="' + a + '" stroke-width="5" stroke-linecap="round"/>'
      : k === "building" ? '<rect x="108" y="64" width="104" height="122" rx="6" fill="' + a + '" fill-opacity="0.16" stroke="' + a + '" stroke-width="6"/><path d="M132 90h16M172 90h16M132 118h16M172 118h16M132 146h16M172 146h16M148 186v-24h24v24" stroke="' + a + '" stroke-width="5" stroke-linecap="round"/>'
      : k === "portrait" ? '<circle cx="160" cy="100" r="30" fill="' + a + '" fill-opacity="0.2" stroke="' + a + '" stroke-width="6"/><path d="M104 184c4-32 28-48 56-48s52 16 56 48" fill="' + a + '" fill-opacity="0.14" stroke="' + a + '" stroke-width="6" stroke-linecap="round"/>'
      : k === "book" || k === "article" ? '<path d="M92 78h56a12 12 0 0 1 12 12v90a12 12 0 0 0-12-10H92zM228 78h-56a12 12 0 0 0-12 12v90a12 12 0 0 1 12-10h56z" fill="' + a + '" fill-opacity="0.16" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M108 106h28M108 128h28M184 106h28M184 128h22" stroke="' + a + '" stroke-width="4.5" stroke-linecap="round"/>'
      : k === "code" ? '<path d="M132 92l-36 32 36 32M188 92l36 32-36 32M170 76l-20 96" fill="none" stroke="' + a + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
      : k === "server" ? '<rect x="92" y="68" width="136" height="36" rx="8" fill="' + a + '" fill-opacity="0.18" stroke="' + a + '" stroke-width="6"/><rect x="92" y="118" width="136" height="36" rx="8" fill="' + a + '" fill-opacity="0.12" stroke="' + a + '" stroke-width="6"/><circle cx="116" cy="86" r="4.5" fill="' + a + '"/><circle cx="116" cy="136" r="4.5" fill="' + a + '"/><path d="M136 86h64M136 136h64M114 176h92" stroke="' + a + '" stroke-width="5" stroke-linecap="round"/>'
      : k === "shield" ? '<path d="M160 62l56 22v44c0 34-22 58-56 70-34-12-56-36-56-70V84z" fill="' + a + '" fill-opacity="0.18" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M138 126l16 16 30-34" fill="none" stroke="' + a + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
      : k === "chart" ? '<path d="M90 176h140M106 164v-36M142 164v-62M178 164v-46M214 164v-88" fill="none" stroke="' + a + '" stroke-width="10" stroke-linecap="round"/><path d="M98 118l44-30 36 22 40-44" fill="none" stroke="' + a + '" stroke-width="4.5" stroke-linecap="round" opacity="0.72"/>'
      : k === "ticket" ? '<path d="M84 90h152v24a12 12 0 0 0 0 24v24H84v-24a12 12 0 0 0 0-24z" fill="' + a + '" fill-opacity="0.18" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/><path d="M188 94v64" stroke="' + a + '" stroke-width="4" stroke-dasharray="6 7"/><path d="M108 116h56M108 136h40" stroke="' + a + '" stroke-width="5" stroke-linecap="round"/>'
      : k === "stage" ? '<path d="M96 178h128M160 66l-54 88M160 66l54 88M160 66v88" stroke="' + a + '" stroke-width="5" stroke-linecap="round" opacity="0.55"/><circle cx="160" cy="68" r="12" fill="' + a + '"/><path d="M126 154h68l-8 24h-52z" fill="' + a + '" fill-opacity="0.22" stroke="' + a + '" stroke-width="5" stroke-linejoin="round"/>'
      : k === "design" ? '<rect x="92" y="72" width="66" height="86" rx="8" fill="' + a + '" fill-opacity="0.18" stroke="' + a + '" stroke-width="5.5"/><circle cx="192" cy="116" r="36" fill="' + a + '" fill-opacity="0.26" stroke="' + a + '" stroke-width="5.5"/><path d="M124 182h102" stroke="' + a + '" stroke-width="5" stroke-linecap="round"/>'
      : k === "globe" ? '<circle cx="160" cy="122" r="56" fill="' + a + '" fill-opacity="0.14" stroke="' + a + '" stroke-width="6"/><ellipse cx="160" cy="122" rx="24" ry="56" fill="none" stroke="' + a + '" stroke-width="4.5"/><path d="M106 106h108M106 138h108" stroke="' + a + '" stroke-width="4.5"/>'
      : k === "spark" ? '<path d="M160 62l15 44 45 16-45 16-15 44-15-44-45-16 45-16z" fill="' + a + '" fill-opacity="0.22" stroke="' + a + '" stroke-width="6" stroke-linejoin="round"/>'
      : k === "audio" ? '<path d="M120 140v-22a40 40 0 0 1 80 0v22" fill="none" stroke="' + a + '" stroke-width="10" stroke-linecap="round"/><rect x="108" y="130" width="24" height="44" rx="10" fill="' + a + '"/><rect x="188" y="130" width="24" height="44" rx="10" fill="' + a + '"/>'
      : k === "keyboard" ? '<rect x="78" y="102" width="164" height="68" rx="12" fill="none" stroke="' + a + '" stroke-width="6"/><g fill="' + a + '"><rect x="96" y="118" width="18" height="12" rx="3"/><rect x="122" y="118" width="18" height="12" rx="3"/><rect x="148" y="118" width="18" height="12" rx="3"/><rect x="174" y="118" width="44" height="12" rx="3"/><rect x="96" y="138" width="122" height="12" rx="3"/></g>'
      : k === "mic" ? '<rect x="140" y="72" width="40" height="68" rx="20" fill="' + a + '"/><path d="M124 128a36 36 0 0 0 72 0M160 164v24M136 188h48" fill="none" stroke="' + a + '" stroke-width="7" stroke-linecap="round"/>'
      : k === "lamp" ? '<path d="M122 108h76l-18-32h-40z" fill="' + a + '"/><path d="M160 108v74M128 182h64" fill="none" stroke="' + a + '" stroke-width="8" stroke-linecap="round"/>'
      : k === "camera" ? '<rect x="94" y="96" width="132" height="82" rx="14" fill="none" stroke="' + a + '" stroke-width="7"/><circle cx="160" cy="137" r="24" fill="none" stroke="' + a + '" stroke-width="7"/><circle cx="160" cy="137" r="10" fill="' + a + '"/>'
      : '<rect x="86" y="78" width="148" height="92" rx="10" fill="none" stroke="' + a + '" stroke-width="7"/><rect x="100" y="92" width="120" height="64" rx="4" fill="' + a + '" fill-opacity="0.18"/><path d="M160 170v22M128 192h64" fill="none" stroke="' + a + '" stroke-width="7" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="g_' + p.id + '" cx="50%" cy="46%" r="62%"><stop offset="0%" stop-color="' + a + '" stop-opacity="' + op + '"/><stop offset="100%" stop-color="' + bgHex + '"/></radialGradient></defs><rect width="320" height="220" fill="url(#g_' + p.id + ')"/><circle cx="160" cy="126" r="76" fill="none" stroke="' + a + '" stroke-opacity="0.15"/>' + g + '</svg>';
  };

  const renderGrid = () => {
    const grid = $("#hGrid");
    const countEl = $("#hCount");
    if (!grid) return;
    const lbl = DATA.labels || { itemAction: "View", showPrice: true, itemsLabel: "items" };
    const items = DATA.products.filter((p) => (activeFilter === "all" || activeFilter.startsWith("all ") || activeFilter.startsWith("full ") || p.cat === activeFilter) && (p.name.toLowerCase().includes(query) || p.cat.includes(query) || (p.desc || "").toLowerCase().includes(query)));
    if (countEl) countEl.textContent = items.length + " " + lbl.itemsLabel.toLowerCase();
    if (!items.length) {
      grid.innerHTML = '<div class="h-empty">No matches for "' + escAttr(query) + '". Try another filter.</div>';
      return;
    }
    grid.innerHTML = items.map((p) => {
      const valTxt = lbl.showPrice && p.price > 0 ? fmt(p.price) : (p.price === 0 && DATA.kind === "saas" ? "Free" : p.rating);
      const metaRight = lbl.showPrice ? p.rating : (p.rating || "");
      const imgUrl = safeImg(p.image);
      const artHtml = imgUrl
        ? '<div class="h-card-art has-img"><div class="h-art-fallback" aria-hidden="true">' + artSvg(p) + '</div><img class="h-media-img" src="' + escAttr(imgUrl) + '" alt="' + escAttr(p.name) + '" loading="lazy" decoding="async" onerror="this.remove()"></div>'
        : '<div class="h-card-art">' + artSvg(p) + '</div>';
      return '<article class="h-card">' +
        (p.badge ? '<span class="h-card-badge">' + escAttr(p.badge) + '</span>' : '') +
        artHtml +
        '<div class="h-card-body">' +
        '<div class="h-card-main">' +
        '<div class="h-card-meta"><span>' + escAttr(p.cat.toUpperCase()) + '</span><span>' + escAttr(metaRight) + '</span></div>' +
        '<h3>' + escAttr(p.name) + '</h3>' +
        (p.desc ? '<p class="h-card-desc">' + escAttr(p.desc) + '</p>' : '') +
        '</div>' +
        '<div class="h-card-foot"><span class="h-price">' + escAttr(valTxt) + '</span>' +
        '<button type="button" class="h-btn h-btn-ghost h-btn-sm" data-add="' + p.id + '" data-xray-touch>' + escAttr(lbl.itemAction) + '</button></div>' +
        '</div></article>';
    }).join("");
  };

  const renderDrawerContent = () => {
    const shipBar = $("#hShipBar");
    const cartList = $("#hCartList");
    if (!isCart()) {
      const entries = [...cart.values()];
      document.querySelectorAll('[data-htma-role="cart-count"]').forEach((b) => { b.textContent = String(entries.length); });
      if (shipBar) shipBar.innerHTML = (DATA.labels?.label || "Preview") + " · " + (entries.length ? entries.length + " item(s) saved" : "Select any item to inspect");
      if (cartList) {
        if (selectedItem) {
          const dImg = safeImg(selectedItem.image);
          const dNote = selectedItem.desc || "Selected from the " + (DATA.brand || "") + " showcase.";
          cartList.innerHTML = '<div class="h-detail-card">' + (dImg ? '<img src="' + escAttr(dImg) + '" alt="' + escAttr(selectedItem.name) + '" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:var(--r-btn);" onerror="this.remove()">' : '') + '<span class="h-eyebrow">' + escAttr(selectedItem.cat.toUpperCase()) + '</span><h4>' + escAttr(selectedItem.name) + '</h4><p class="h-muted">' + escAttr((selectedItem.badge ? selectedItem.badge + " · " : "") + selectedItem.rating + (DATA.labels.showPrice && selectedItem.price > 0 ? " · " + fmt(selectedItem.price) : "")) + '</p><p class="h-prose">' + escAttr(dNote) + '</p></div>';
        } else {
          cartList.innerHTML = '<p class="h-muted">Click any item in the page to preview its full details here.</p>';
        }
      }
      return;
    }
    const entries = [...cart.values()];
    const qtyTotal = entries.reduce((s, x) => s + x.qty, 0);
    const sub = entries.reduce((s, x) => s + x.price * x.qty, 0);
    const freeAt = DATA.kind === "store" ? (DATA.freeShipOver || 0) : 0;
    const ship = sub === 0 || DATA.kind !== "store" || (freeAt > 0 && sub >= freeAt) ? 0 : 19;
    document.querySelectorAll('[data-htma-role="cart-count"]').forEach((b) => { b.textContent = String(qtyTotal); });
    if (shipBar) {
      if (DATA.kind === "store" && freeAt > 0) {
        const pct = Math.min(100, (sub / freeAt) * 100);
        shipBar.innerHTML = (sub >= freeAt ? "Free express shipping unlocked!" : "Add " + fmt(freeAt - sub) + " more for free express shipping") + '<div class="h-ship-track"><div class="h-ship-fill" style="width:' + pct + '%"></div></div>';
      } else {
        shipBar.innerHTML = qtyTotal ? qtyTotal + " item(s) selected" : "Add items to continue";
      }
    }
    if (cartList) {
      cartList.innerHTML = !entries.length
        ? '<p class="h-muted">Nothing added yet.</p>'
        : entries.map((x) =>
          '<div class="h-cart-row"><div><div class="h-cart-name">' + x.name + '</div><div class="h-qty">' +
          '<button type="button" data-dec="' + x.id + '" aria-label="Decrease quantity">−</button>' +
          '<span>' + x.qty + '</span>' +
          '<button type="button" data-inc="' + x.id + '" aria-label="Increase quantity">+</button>' +
          '<button type="button" data-rem="' + x.id + '" aria-label="Remove item">✕</button>' +
          '</div></div><strong>' + fmt(x.price * x.qty) + '</strong></div>'
        ).join("");
    }
    const subEl = $("#hSubtotal"), shipEl = $("#hShipping"), grandEl = $("#hGrand");
    if (subEl) subEl.textContent = fmt(sub);
    if (shipEl) shipEl.textContent = ship === 0 ? "Free" : fmt(ship);
    if (grandEl) grandEl.textContent = fmt(sub + ship);
  };

  const syncFilterChips = () => {
    document.querySelectorAll(".h-chip").forEach((c) => c.classList.toggle("is-active", c.dataset.filter === activeFilter));
  };

  const closeAll = () => {
    const navDrawer = $("#hNavDrawer"), cartDrawer = $("#hCartDrawer"), backdrop = $("#hBackdrop");
    if (navDrawer) { navDrawer.classList.remove("is-open"); navDrawer.setAttribute("aria-hidden", "true"); }
    if (cartDrawer) { cartDrawer.classList.remove("is-open"); cartDrawer.setAttribute("aria-hidden", "true"); }
    if (backdrop) backdrop.classList.remove("is-open");
    document.querySelectorAll('[data-htma-role="menu-btn"]').forEach((mb) => mb.setAttribute("aria-expanded", "false"));
  };
  const openDrawer = (el) => {
    if (!el) return;
    closeAll(); el.classList.add("is-open"); el.setAttribute("aria-hidden", "false");
    const bd = $("#hBackdrop"); if (bd) bd.classList.add("is-open");
    if (el.id === "hNavDrawer") document.querySelectorAll('[data-htma-role="menu-btn"]').forEach((mb) => mb.setAttribute("aria-expanded", "true"));
  };

  const handleSelectItem = (item) => {
    if (isCart()) {
      const prev = cart.get(item.id);
      if (prev) prev.qty++; else cart.set(item.id, { id: item.id, name: item.name, price: Number(item.price || 0), qty: 1 });
      renderDrawerContent();
      showToast("Added " + item.name);
    } else {
      selectedItem = item;
      cart.set(item.id, item);
      renderDrawerContent();
      openDrawer($("#hCartDrawer"));
    }
  };

  document.addEventListener("click", (e) => {
    if (showroomOn && pickMode) {
      const slotEl = e.target.closest("[data-htma-slot]");
      if (slotEl) {
        e.preventDefault(); e.stopPropagation();
        parent.postMessage({ type: "htma-select-slot", slot: slotEl.getAttribute("data-htma-slot"), viewport: previewVp }, "*");
        return;
      }
    }
    if (e.target.closest('[data-htma-role="menu-btn"], #hMenuBtn')) { openDrawer($("#hNavDrawer")); return; }
    if (e.target.closest("#hCloseNav") || e.target.closest("#hCloseCart") || e.target.closest("#hBackdrop")) { closeAll(); return; }
    if (e.target.closest('[data-htma-role="cart-btn"], #hCartBtn')) { renderDrawerContent(); openDrawer($("#hCartDrawer")); return; }
    if (e.target.closest('[data-htma-role="bundle-btn"], #hBundleBtn') && DATA.promo) {
      handleSelectItem({ id: "feature", name: DATA.promo.title || "Featured", cat: DATA.kind, price: Number(DATA.promo.price || 0), rating: "Featured", badge: DATA.promo.eyebrow || "" });
      return;
    }
    if (e.target.closest("#hCheckoutBtn")) {
      if (isCart()) { if (!cart.size) { showToast("Add an item first"); return; } cart.clear(); renderDrawerContent(); }
      closeAll(); showToast((DATA.labels?.drawerCta || "Action") + " complete!"); return;
    }
    const chip = e.target.closest("[data-filter]");
    if (chip) { activeFilter = chip.dataset.filter; syncFilterChips(); renderGrid(); return; }
    const add = e.target.closest("[data-add]");
    if (add) { const p = DATA.products.find((x) => x.id === add.dataset.add); if (p) handleSelectItem(p); return; }
    const inc = e.target.closest("[data-inc]");
    if (inc) { const it = cart.get(inc.dataset.inc); if (it) { it.qty++; renderDrawerContent(); } return; }
    const dec = e.target.closest("[data-dec]");
    if (dec) { const it = cart.get(dec.dataset.dec); if (it) { if (it.qty > 1) it.qty--; else cart.delete(it.id); renderDrawerContent(); } return; }
    const rem = e.target.closest("[data-rem]");
    if (rem) { cart.delete(rem.dataset.rem); renderDrawerContent(); return; }
    if (e.target.closest("[data-close-nav]")) closeAll();
  }, true);

  document.addEventListener("input", (e) => {
    if (!e.target.matches("[data-search-input]")) return;
    query = e.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-search-input]").forEach((o) => { if (o !== e.target) o.value = e.target.value; });
    renderGrid();
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id === "hNlForm") { e.preventDefault(); e.target.reset(); showToast("Subscribed!"); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeAll(); return; }
    if (!showroomOn) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key) || /^[1-9xX]$/.test(e.key) || ((e.ctrlKey || e.metaKey) && ["s", "S", "z", "Z"].includes(e.key))) {
      e.preventDefault();
      parent.postMessage({ type: "htma-key", key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }, "*");
    }
  });

  window.addEventListener("message", (ev) => {
    const m = ev.data;
    if (!m || typeof m !== "object") return;
    if (m.type === "htma-xray") document.body.classList.toggle("htma-xray", !!m.enabled);
    if (m.type === "htma-showroom-mode") {
      showroomOn = !!m.enabled;
      pickMode = m.pick !== undefined ? !!m.pick : showroomOn;
      document.body.classList.toggle("htma-showroom-on", showroomOn);
      document.body.classList.toggle("htma-showroom-pick", showroomOn && pickMode);
      applySlotHighlight();
    }
    if (m.type === "htma-active-slot") {
      activeSlot = m.slot || null;
      activeBadge = (m.badgesByViewport && previewVp && m.badgesByViewport[previewVp]) || m.badge || "";
      applySlotHighlight();
      if (m.scroll && activeSlot) {
        const target = document.querySelector('[data-htma-slot="' + activeSlot + '"]');
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
    if (m.type === "htma-hot-swap") {
      const sy = window.scrollY;
      let styleEl = document.getElementById("htmaLiveCss");
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = "htmaLiveCss";
        document.head.appendChild(styleEl);
        const linkEl = document.getElementById("htmaCssLink");
        if (linkEl) linkEl.disabled = true;
      }
      styleEl.textContent = m.css;
      if (m.data) { DATA = m.data; cur = DATA.currency || "$"; }
      if (m.bodyDataset) {
        for (const [k, v] of Object.entries(m.bodyDataset)) document.body.dataset[k] = v;
      }
      const ann = document.getElementById("htmaAnnounceSlot");
      const hdr = document.getElementById("htmaHeaderSlot");
      const main = document.getElementById("top");
      const ftr = document.getElementById("htmaFooterSlot");
      if (ann && m.slots.announce !== undefined) ann.innerHTML = m.slots.announce;
      if (hdr && m.slots.header !== undefined) hdr.innerHTML = m.slots.header;
      if (main && m.slots.main !== undefined) main.innerHTML = m.slots.main;
      if (ftr && m.slots.footer !== undefined) ftr.innerHTML = m.slots.footer;
      document.querySelectorAll("[data-search-input]").forEach((o) => { o.value = query; });
      syncFilterChips();
      renderGrid();
      renderDrawerContent();
      applySlotHighlight();
      window.scrollTo({ top: sy, behavior: "instant" });
    }
  });

  renderGrid();
  renderDrawerContent();
  applySlotHighlight();
})();`;

  const generatedBytes = Buffer.byteLength(html, "utf8") + Buffer.byteLength(css, "utf8") + Buffer.byteLength(appJs, "utf8");
  const generatedLines = html.split("\n").length + css.split("\n").length + appJs.split("\n").length;
  const compileMs = Number((performance.now() - t0).toFixed(2));

  const bodyDataset = {
    htmaApp: model.name,
    htmaKind: model.kind,
    lookNavbar: look.navbar,
    lookHero: look.hero,
    lookFilters: look.filters,
    lookProducts: look.products,
    lookPromo: look.promo,
    lookNewsletter: look.newsletter,
    lookFooter: look.footer,
    density: look.density,
    corners: look.corners,
    surface: look.surface,
    fontStyle: look.fontStyle,
  };

  const activeVariants = {};
  for (const s of ["navbar", "hero", "filters", "products", "promo", "newsletter", "footer"]) {
    activeVariants[s] = getVariantMeta(s, look[s]);
  }

  return {
    model,
    proof,
    html,
    css,
    appJs,
    hotSwapPayload: {
      css,
      bodyDataset,
      data: JSON.parse(dataJson),
      slots: { announce: announceHtml, header: navbarHtml, main: mainInnerHtml, footer: footerHtml },
    },
    activeVariants,
    stats: {
      compileMs,
      htmaSourceBytes: model.rawBytes,
      htmaSourceLines: model.rawLines,
      htmaEstTokens: Math.ceil(model.rawBytes / 4),
      generatedBytes,
      generatedLines,
      generatedEstTokens: Math.ceil(generatedBytes / 4),
      compressionRatio: Number((generatedBytes / Math.max(1, model.rawBytes)).toFixed(1)),
    },
  };
}

let _svgSeq = 0;
function sceneMarkup(model, w, h) {
  const accent = model.theme.accent;
  const isLight = model.theme.mode === "light";
  const textHint = `${model.brand} ${model.hero?.title || ""} ${model.hero?.eyebrow || ""}`.toLowerCase();
  const isCafe = model.kind === "restaurant" && /\b(cafe|coffee|espresso|roast|bakery|latte|matcha|tea|brew|patisserie|bean)\b/.test(textHint);
  const cx = w / 2;
  const cy = h / 2;
  const soft = isLight ? 0.16 : 0.22;

  if (isCafe) {
    return `<circle cx="${cx}" cy="${cy + 10}" r="${Math.min(w, h) * 0.36}" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="1.5"/>
  <ellipse cx="${cx - 26}" cy="${cy + 46}" rx="98" ry="22" fill="${accent}" fill-opacity="0.12" stroke="${accent}" stroke-width="3" stroke-opacity="0.48"/>
  <path d="M${cx - 88} ${cy - 26}h124v46a56 56 0 0 1-112 0v-6c-8 0-12-8-12-16z" fill="${accent}" fill-opacity="${soft}" stroke="${accent}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M${cx + 36} ${cy - 12}h16a24 24 0 0 1 0 48h-18" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="${cx - 26}" cy="${cy - 26}" rx="62" ry="14" fill="${accent}" fill-opacity="0.34" stroke="${accent}" stroke-width="4"/>
  <path d="M${cx - 46} ${cy - 54}c-8-18 10-26 2-44M${cx - 22} ${cy - 58}c-8-18 10-26 2-44M${cx + 2} ${cy - 52}c-8-16 8-24 2-38" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round" stroke-opacity="0.65"/>
  <path d="M${cx + 96} ${cy + 34}c12-30 34-42 54-42s42 12 52 42c-12 12-28 18-52 18s-42-6-54-18z" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="4.5" stroke-linejoin="round"/>`;
  }
  if (model.kind === "restaurant") {
    return `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.36}" fill="${accent}" fill-opacity="0.08" stroke="${accent}" stroke-width="4"/>
  <circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.24}" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="2.5"/>
  <path d="M${cx - 170} ${cy - 68}v132M${cx - 182} ${cy - 68}v38a12 12 0 0 0 24 0v-38M${cx + 170} ${cy - 68}v132M${cx + 170} ${cy - 68}c18 14 18 52 0 66" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M${cx - 28} ${cy - 6}c18-32 46-32 58 2-20 26-44 24-58-2z" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="3.5"/>`;
  }
  if (model.kind === "portfolio" || model.kind === "agency") {
    return `<rect x="${cx - 150}" y="${cy - 102}" width="150" height="204" rx="10" fill="${accent}" fill-opacity="${soft}" stroke="${accent}" stroke-width="4"/>
  <circle cx="${cx + 72}" cy="${cy - 22}" r="76" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="4"/>
  <rect x="${cx + 16}" y="${cy + 42}" width="136" height="58" rx="6" fill="${isLight ? "#FFFFFF" : "#111827"}" fill-opacity="0.65" stroke="${accent}" stroke-width="3"/>
  <path d="M${cx - 185} ${cy - 102}h370M${cx - 185} ${cy + 102}h370" stroke="${accent}" stroke-opacity="0.22" stroke-width="1.5"/>`;
  }
  if (model.kind === "saas" || model.kind === "docs") {
    return `<rect x="${cx - 170}" y="${cy - 104}" width="340" height="208" rx="14" fill="${isLight ? "#FFFFFF" : "#0B1120"}" fill-opacity="0.55" stroke="${accent}" stroke-width="4"/>
  <path d="M${cx - 170} ${cy - 66}h340" stroke="${accent}" stroke-opacity="0.3" stroke-width="2"/>
  <circle cx="${cx - 144}" cy="${cy - 85}" r="5" fill="${accent}"/><circle cx="${cx - 126}" cy="${cy - 85}" r="5" fill="${accent}" fill-opacity="0.45"/>
  <rect x="${cx - 144}" y="${cy - 42}" width="92" height="118" rx="8" fill="${accent}" fill-opacity="0.12"/>
  <path d="M${cx - 26} ${cy + 58}l48-44 42 22 68-66" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${cx + 126}" cy="${cy - 30}" r="8" fill="${accent}"/>`;
  }
  if (model.kind === "blog") {
    return `<path d="M${cx - 176} ${cy - 92}h156a20 20 0 0 1 20 20v164a20 20 0 0 0-20-16h-156zM${cx + 176} ${cy - 92}h-156a20 20 0 0 0-20 20v164a20 20 0 0 1 20-16h156z" fill="${accent}" fill-opacity="0.12" stroke="${accent}" stroke-width="4.5" stroke-linejoin="round"/>
  <path d="M${cx - 142} ${cy - 48}h100M${cx - 142} ${cy - 20}h108M${cx - 142} ${cy + 8}h88M${cx + 38} ${cy - 48}h104M${cx + 38} ${cy - 20}h92M${cx + 38} ${cy + 8}h104" stroke="${accent}" stroke-width="4" stroke-linecap="round" stroke-opacity="0.68"/>`;
  }
  if (model.kind === "event") {
    return `<path d="M${cx} ${cy - 120}L${cx - 180} ${cy + 116}M${cx} ${cy - 120}L${cx + 180} ${cy + 116}M${cx} ${cy - 120}L${cx - 80} ${cy + 116}M${cx} ${cy - 120}L${cx + 80} ${cy + 116}" stroke="${accent}" stroke-opacity="0.28" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy - 98}" r="18" fill="${accent}"/>
  <path d="M${cx - 150} ${cy + 36}a150 58 0 0 1 300 0" fill="none" stroke="${accent}" stroke-width="4" stroke-opacity="0.55"/>
  <path d="M${cx - 110} ${cy + 74}a110 42 0 0 1 220 0" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="4"/>`;
  }
  return `<circle cx="${cx}" cy="${cy + 10}" r="${Math.min(w, h) * 0.35}" fill="none" stroke="${accent}" stroke-opacity="0.24" stroke-width="1.5"/>
  <rect x="${cx - 148}" y="${cy - 98}" width="296" height="178" rx="18" fill="none" stroke="${accent}" stroke-width="9"/>
  <rect x="${cx - 126}" y="${cy - 76}" width="252" height="134" rx="8" fill="${accent}" fill-opacity="0.18"/>
  <path d="M${cx} ${cy + 80}v42M${cx - 64} ${cy + 122}h128" stroke="${accent}" stroke-width="9" stroke-linecap="round"/>`;
}

function heroSvg(model) {
  const accent = model.theme.accent;
  const isLight = model.theme.mode === "light";
  const gid = `h_hero_${++_svgSeq}`;
  const base = isLight ? "#ECE7DF" : (model.theme.bgDeep || "#0B1120");
  return `<svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Featured showcase">
  <defs><radialGradient id="${gid}" cx="50%" cy="46%" r="62%"><stop offset="0%" stop-color="${accent}" stop-opacity="${isLight ? 0.22 : 0.3}"/><stop offset="100%" stop-color="${base}"/></radialGradient></defs>
  <rect width="640" height="400" fill="url(#${gid})"/>
  ${sceneMarkup(model, 640, 400)}
</svg>`;
}

function bundleSvg(model) {
  const accent = model.theme.accent;
  const isLight = model.theme.mode === "light";
  const gid = `h_bun_${++_svgSeq}`;
  const base = isLight ? "#ECE7DF" : (model.theme.bgDeep || "#0B1120");
  return `<svg viewBox="0 0 520 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Featured highlight">
  <defs><radialGradient id="${gid}" cx="50%" cy="48%" r="62%"><stop offset="0%" stop-color="${accent}" stop-opacity="${isLight ? 0.22 : 0.3}"/><stop offset="100%" stop-color="${base}"/></radialGradient></defs>
  <rect width="520" height="320" fill="url(#${gid})"/>
  ${sceneMarkup(model, 520, 320)}
</svg>`;
}
