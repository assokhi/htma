// HTMA Universal AI Bridge — Zero-dependency connector for ChatGPT, Claude, OpenAI-compatible APIs, & MCP.
// Teaches external AIs & our offline instant matcher all 8 website kinds, 62 variants, 10 WCAG-AA presets,
// 4 font pairings, and per-device (@desktop / @tablet / @mobile) single-file overrides.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { STARTER_TEMPLATES, getStarterTemplateList } from "./templates.mjs";
import { compileHtmaApp, isHtmaAppSource, parseHtmaApp } from "./v2-compiler.mjs";
import {
  SITE_KINDS,
  SLOT_ORDER,
  STYLE_DIALS,
  THEME_PRESETS,
  VARIANT_CATALOG,
  updateHtmaSourceLookAndTheme,
} from "./variants.mjs";

export { STARTER_TEMPLATES, getStarterTemplateList };

export function buildCatalogSummaryText() {
  const lines = [];
  lines.push(`- kind: ${Object.keys(SITE_KINDS).map((k) => `"${k}"`).join(" | ")}`);
  for (const slot of SLOT_ORDER) {
    lines.push(`- ${slot}: ${VARIANT_CATALOG[slot].map((v) => `"${v.id}"`).join(" | ")}`);
  }
  for (const [dial, opts] of Object.entries(STYLE_DIALS)) {
    lines.push(`- ${dial}: ${opts.map((d) => `"${d.id}"`).join(" | ")}`);
  }
  lines.push(`- theme.preset: ${Object.keys(THEME_PRESETS).map((k) => `"${k}"`).join(" | ")}`);
  return lines.join("\n");
}

export function buildAiSystemPrompt(mode = "full") {
  const catalog = buildCatalogSummaryText();
  if (mode === "restyle") {
    return `You are HTMA Universal Showroom Designer. Return ONLY a valid JSON object (no prose) matching:
{
  "viewport": "all", // optional: "all" | "desktop" | "tablet" | "mobile"
  "lookPatch": { /* optional keys from catalog below */ },
  "themePatch": { /* optional: preset + matching hex bg, bgDeep, surface, border, text, muted, accent, accentText */ }
}
Allowed values:
${catalog}
WCAG AA rule: body text on bg >= 4.5:1, accentText on accent >= 4.5:1.
Preset palettes:
${JSON.stringify(Object.fromEntries(Object.values(THEME_PRESETS).map((p) => [p.id, { bg: p.bg, bgDeep: p.bgDeep, surface: p.surface, border: p.border, text: p.text, muted: p.muted, accent: p.accent, accentText: p.accentText }])), null, 2)}`;
  }

  return `You are HTMA Architect. Generate ONLY a single valid \`.htma\` \`app\` file (no prose outside one code block).
Supports ANY website type via \`kind\`: store, portfolio, saas, agency, restaurant, blog, event, docs.

\`\`\`htma
app BrandName {
  kind: "portfolio" // store | portfolio | saas | agency | restaurant | blog | event | docs
  brand: "Brand Name"
  announce: "Short top announcement text"
  currency: "$"
  nav: ["Link1", "Link2", "Link3", "Link4"]
  filters: ["All", "Cat1", "Cat2", "Cat3"]

  theme {
    preset: "paper-ink"
    bg: #FAF9F5
    bgDeep: #EFEDE6
    surface: #FFFFFF
    border: #262626
    text: #111111
    muted: #525252
    accent: #111111
    accentText: #FAF9F5
  }

  look {
    navbar: "editorial"
    hero: "swiss-asymmetric"
    filters: "ghost-index"
    products: "masonry-stagger"
    promo: "quote-feature"
    newsletter: "minimal-rule"
    footer: "split-minimal"
    density: "airy"
    corners: "sharp"
    surface: "flat"
    fontStyle: "serif"
    @mobile {
      products: "timeline-index"
      density: "comfortable"
    }
  }

  hero {
    eyebrow: "Short kicker"
    title: "Punchy single headline (7-12 words)"
    desc: "Clear 1-2 sentence value proposition under 160 chars."
    cta: "Primary Action"
    secondary: "Secondary Action"
    image: "https://images.unsplash.com/..." // optional verified direct HTTPS photo
  }

  // Note: for non-store sites col 3 can be 0 (hides price) and col 4 is year/read-time/metric
  // Optional col 8 = direct HTTPS image URL (with col 6 icon as offline fallback), col 9 = short item description
  products {
    Item Title | category | 0 | 2026 | #111111 | design | Featured | https://images.unsplash.com/... | Short 1-line description.
  }

  promo {
    eyebrow: "Highlight or 3 · · -separated stats for metric-strip"
    title: "Feature headline or pull-quote"
    desc: "Concise supporting note or attribution."
    cta: "Action Label"
    image: "https://images.unsplash.com/..." // optional verified direct HTTPS photo
  }

  newsletter {
    title: "Short newsletter heading"
    desc: "One line description."
    placeholder: "you@example.com"
    cta: "Subscribe"
  }

  footer {
    Column1 | Link A, Link B, Link C
    Column2 | Link D, Link E, Link F
  }
  copy: "© 2026 Brand Name"
}
\`\`\`

Rules:
- Art icons allowed in col 6 of \`products\`: coffee, pastry, plate, drink, leaf, building, portrait, book, code, server, chart, shield, ticket, stage, design, globe, spark, display, audio, keyboard, mic, lamp, camera.
- Match col 6 art icons and col 5 accent hexes harmoniously to the requested industry and theme palette (no neon hardware icons on cafes/portfolios!).
- Optional real photography: put verified direct HTTPS photo URLs in \`hero.image\`, \`promo.image\`, and col 8 of \`products\`. Never invent fake URLs.
- Keep 4-6 realistic items with lowercase categories matching \`filters\`.
- Ensure WCAG AA contrast (>= 4.5:1) for text/bg and accentText/accent.
- Allowed \`kind\`, \`look\`, dial & \`theme.preset\` IDs:
${catalog}
- Combine variants cohesively to match the exact requested industry (Material 3, Swiss, Brutalist, Editorial, Linear/CLI, Glass, Bento).`;
}

export function buildWebPromptPack({ source, userPrompt, mode = "full" }) {
  const sys = buildAiSystemPrompt(mode);
  const taskLine = mode === "restyle"
    ? `Restyle this existing HTMA site according to: "${userPrompt}"\nReturn ONLY the JSON { "viewport"?, "lookPatch": ..., "themePatch": ... }.`
    : mode === "refine"
      ? `Refine this existing HTMA site according to: "${userPrompt}"\nKeep existing brand/data where unchanged. Return ONLY the full updated \`app ... { ... }\` block.`
      : `Create a complete beautiful website for: "${userPrompt}"\nPick the right \`kind\`, cohesive theme, fontStyle, and variants. Return ONLY a single \`app ... { ... }\` HTMA block.`;
  const includeCurrent = mode === "restyle" || mode === "refine";
  return `${sys}\n\n${taskLine}${includeCurrent && source ? `\n\nCurrent HTMA source:\n\`\`\`htma\n${source.trim()}\n\`\`\`` : ""}`;
}

function tryExtractCodeBlock(text) {
  return [...String(text ?? "").matchAll(/```(?:htma|json|txt)?\s*\r?\n([\s\S]*?)```/gi)].map((m) => m[1].trim());
}

export function extractHtmaResponse(rawText, currentSource) {
  const raw = String(rawText ?? "").trim();
  if (!raw) throw new Error("Empty AI response. Paste a `.htma` block or JSON `{ lookPatch, themePatch }` response.");

  const candidates = [...tryExtractCodeBlock(raw), raw];
  for (const c of candidates) {
    if (isHtmaAppSource(c)) {
      const startIdx = c.search(/\bapp\s+[A-Za-z_][A-Za-z0-9_]*\s*\{/);
      const slice = startIdx > 0 ? c.slice(startIdx) : c;
      const compiled = compileHtmaApp(slice);
      return { kind: "full", source: slice.trim(), compiled };
    }
  }
  for (const c of candidates) {
    const trimmed = c.trim();
    if (!trimmed.startsWith("{")) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        const lookPatch = obj.lookPatch && typeof obj.lookPatch === "object" ? obj.lookPatch : (obj.look && typeof obj.look === "object" ? obj.look : {});
        const themePatch = obj.themePatch && typeof obj.themePatch === "object" ? obj.themePatch : (obj.theme && typeof obj.theme === "object" ? obj.theme : {});
        const viewport = ["mobile", "tablet", "desktop", "all"].includes(obj.viewport) ? obj.viewport : "all";
        const resetKeys = Array.isArray(obj.resetKeys) ? obj.resetKeys : [];
        if (Object.keys(lookPatch).length || Object.keys(themePatch).length || resetKeys.length) {
          if (!currentSource) throw new Error("JSON patch requires an active HTMA source.");
          const nextTheme = { ...themePatch };
          if (nextTheme.preset && THEME_PRESETS[nextTheme.preset] && !nextTheme.bg) {
            const p = THEME_PRESETS[nextTheme.preset];
            Object.assign(nextTheme, { bg: p.bg, bgDeep: p.bgDeep, surface: p.surface, border: p.border, text: p.text, muted: p.muted, accent: p.accent, accentText: p.accentText });
          }
          const nextSource = updateHtmaSourceLookAndTheme(currentSource, { lookPatch, themePatch: nextTheme, viewport, resetKeys });
          const compiled = compileHtmaApp(nextSource);
          return { kind: "patch", viewport, source: nextSource, lookPatch, themePatch: nextTheme, compiled };
        }
      }
    } catch { /* continue */ }
  }
  throw new Error("Could not find a valid HTMA `app { ... }` block or JSON `{ lookPatch, themePatch }` in the pasted response.");
}

// Honest offline 1-to-2 prompt matcher:
//   - Prompt #1 mentioning a site archetype ("build a portfolio", "restaurant menu", "docs with sidebar") switches cleanly!
//   - Prompt #2 tweaking style or device ("on mobile use editorial rows", "make it brutalist", "switch to Material 3") patches surgically!
export function applyLocalStyleIntent(prompt, currentSource) {
  const q = String(prompt ?? "").toLowerCase();
  const isMobileOrScoped = /\b(on mobile|for mobile|mobile only|phone|on tablet|for tablet|tablet only|ipad|on desktop|for desktop|desktop only|widescreen)\b/.test(q);
  const isRestyleOnly = /\b(restyle|only style|keep content|tweak|change theme|change color|switch to)\b/.test(q);

  // Check if user wants a fresh website archetype (skip if explicitly scoped to mobile/tablet or restyle-only)
  let baseSrc = currentSource;
  let switchedTemplate = null;
  if (!isMobileOrScoped && !isRestyleOnly) {
    const archetypeMap = [
      { re: /\b(portfolio|designer|photographer|architect|resume|cv|personal site|freelancer)\b/, id: "portfolio" },
      { re: /\b(restaurant|bistro|cafe|coffee|bakery|dining|menu|food|kitchen)\b/, id: "restaurant" },
      { re: /\b(agency|creative studio|consultancy|branding studio)\b/, id: "agency" },
      { re: /\b(blog|journal|magazine|publication|newsletter site|essays|press)\b/, id: "blog" },
      { re: /\b(event|conference|summit|meetup|workshop|festival)\b/, id: "event" },
      { re: /\b(docs|documentation|ui kit|component library|guide|wiki|manual)\b/, id: "docs" },
      { re: /\b(saas|pricing|api|cloud|developer tool|software platform)\b/, id: "kinetix" },
    ];
    for (const a of archetypeMap) {
      if (a.re.test(q) && parseHtmaApp(currentSource).kind !== STARTER_TEMPLATES[a.id].kind) {
        baseSrc = STARTER_TEMPLATES[a.id].source;
        switchedTemplate = STARTER_TEMPLATES[a.id];
        break;
      }
    }
  }

  const model = parseHtmaApp(baseSrc);
  const lookPatch = {};
  let presetKey = null;
  const reasons = [];
  if (switchedTemplate) reasons.push(`switched to ${switchedTemplate.badge} blueprint (${switchedTemplate.name})`);

  let viewport = "all";
  if (/\b(on mobile|for mobile|mobile only|phone)\b/.test(q)) viewport = "mobile";
  else if (/\b(on tablet|for tablet|tablet only|ipad)\b/.test(q)) viewport = "tablet";
  else if (/\b(on desktop|for desktop|desktop only|widescreen)\b/.test(q)) viewport = "desktop";

  // Broad aesthetic families
  if (/\b(material|m3|google|tonal)\b/.test(q)) {
    presetKey = "material-blue";
    Object.assign(lookPatch, { hero: "material-tonal", filters: "material-chips", products: "material-elevated", promo: "material-tonal-bar", newsletter: "material-filled", surface: "elevated", fontStyle: "sans" });
    reasons.push("Material Design 3 tonal system");
  } else if (/\b(brutalist|brutalism|zine|poster|loud)\b/.test(q)) {
    presetKey = "paper-ink";
    Object.assign(lookPatch, { navbar: "brutalist-bar", filters: "solid-blocks", promo: "brutalist-poster", newsletter: "brutalist-box", footer: "bordered-grid", corners: "sharp", fontStyle: "mono" });
    reasons.push("Brutalist ink-stamp aesthetic");
  } else if (/\b(luxury|gold|watch|jewelry|flagship|champagne|noir|high[- ]?end)\b/.test(q)) {
    presetKey = "noir-gold";
    Object.assign(lookPatch, { navbar: "centered", hero: "banner-overlay", filters: "underline-rail", products: "gallery-minimal", promo: "ticket-cutout", newsletter: "minimal-rule", footer: "editorial-giant", density: "airy", corners: "sharp", fontStyle: "serif" });
    reasons.push("Noir Gold editorial flagship");
  } else if (/\b(swiss|minimal|clean|white|light|museum|monochrome)\b/.test(q)) {
    presetKey = "alabaster-ink";
    Object.assign(lookPatch, { navbar: "editorial", hero: "swiss-asymmetric", filters: "ghost-index", products: "gallery-minimal", promo: "reversed-card", newsletter: "minimal-rule", footer: "split-minimal", density: "airy", corners: "sharp", surface: "flat" });
    reasons.push("Swiss minimalist light layout");
  } else if (/\b(warm|terracotta|organic|craft|ceramic|sand|beige|cozy)\b/.test(q)) {
    presetKey = "sand-terracotta";
    Object.assign(lookPatch, { navbar: "centered", hero: "centered-spotlight", filters: "count-tags", promo: "full-banner", newsletter: "centered-stack", footer: "centered-brand", corners: "pill", fontStyle: "serif" });
    reasons.push("Sand Terracotta warm palette");
  } else if (/\b(rose|pink|fashion|beauty|editorial)\b/.test(q)) {
    presetKey = "rose-editorial";
    Object.assign(lookPatch, { hero: "magazine-cover", filters: "underline-rail", products: "masonry-stagger", promo: "quote-feature", fontStyle: "serif" });
    reasons.push("Rose Editorial magazine style");
  } else if (/\b(violet|purple|indigo|aurora|futuristic|agency)\b/.test(q)) {
    presetKey = "studio-violet";
    Object.assign(lookPatch, { navbar: "glass-aurora", products: "poster-overlay", promo: "metric-strip", fontStyle: "display" });
    reasons.push("Studio Violet aurora glass");
  } else if (/\b(dev|developer|cli|terminal|lime|cyber|linear)\b/.test(q)) {
    presetKey = "obsidian-lime";
    Object.assign(lookPatch, { navbar: "command-bar", hero: "terminal-launch", filters: "segmented-tabs", footer: "status-bar", fontStyle: "mono" });
    reasons.push("Obsidian Lime developer aesthetic");
  } else if (/\b(forest|green|mint|climate|finance|fintech|eco|wellness|health)\b/.test(q)) {
    presetKey = "forest-mint";
    Object.assign(lookPatch, { navbar: "floating-pill", hero: "centered-spotlight", filters: "segmented-tabs", corners: "pill", surface: "elevated" });
    reasons.push("Forest Mint calm palette");
  } else if (/\b(dark|slate|cyan|midnight)\b/.test(q)) {
    presetKey = "midnight-cyan";
    reasons.push("Midnight Cyan dark theme");
  }

  // Fine-grained slot/dial overrides
  if (/\b(sidebar|side rail|left nav)\b/.test(q)) { lookPatch.navbar = "sidebar-rail"; reasons.push("sidebar rail nav"); }
  if (/\b(command|cmd|⌘k)\b/.test(q)) { lookPatch.navbar = "command-bar"; reasons.push("command bar nav"); }
  if (/\b(floating|pill nav|capsule)\b/.test(q)) { lookPatch.navbar = "floating-pill"; reasons.push("floating pill navbar"); }
  if (/\b(two[- ]?tier|big search)\b/.test(q)) { lookPatch.navbar = "two-tier"; reasons.push("two-tier navbar"); }
  if (/\b(centered nav|center logo)\b/.test(q)) { lookPatch.navbar = "centered"; reasons.push("centered navbar"); }
  if (/\b(bento)\b/.test(q)) { lookPatch.hero = "bento-mosaic"; reasons.push("bento mosaic hero"); }
  if (/\b(terminal)\b/.test(q)) { lookPatch.hero = "terminal-launch"; reasons.push("terminal hero"); }
  if (/\b(magazine|cover)\b/.test(q)) { lookPatch.hero = "magazine-cover"; reasons.push("magazine cover hero"); }
  if (/\b(poster hero|duotone)\b/.test(q)) { lookPatch.hero = "duotone-poster"; reasons.push("duotone poster hero"); }
  if (/\b(overlay hero)\b/.test(q)) { lookPatch.hero = "banner-overlay"; reasons.push("overlay hero"); }
  if (/\b(rows|list)\b/.test(q)) { lookPatch.products = "editorial-rows"; reasons.push("editorial rows"); }
  if (/\b(timeline|numbered|index list)\b/.test(q)) { lookPatch.products = "timeline-index"; reasons.push("numbered index list"); }
  if (/\b(masonry|stagger)\b/.test(q)) { lookPatch.products = "masonry-stagger"; reasons.push("staggered masonry grid"); }
  if (/\b(pricing|tiers|plans)\b/.test(q)) { lookPatch.products = "pricing-columns"; reasons.push("pricing tier columns"); }
  if (/\b(lookbook|poster card)\b/.test(q)) { lookPatch.products = "poster-overlay"; reasons.push("poster overlay cards"); }
  if (/\b(spotlight|featured first)\b/.test(q)) { lookPatch.products = "spotlight-lead"; reasons.push("spotlight lead grid"); }
  if (/\b(matrix|dense)\b/.test(q)) { lookPatch.products = "compact-matrix"; reasons.push("compact spec matrix"); }
  if (/\b(quote)\b/.test(q)) { lookPatch.promo = "quote-feature"; reasons.push("pull quote band"); }
  if (/\b(metrics|stats)\b/.test(q)) { lookPatch.promo = "metric-strip"; reasons.push("metrics callout strip"); }
  if (/\b(ticket|coupon)\b/.test(q)) { lookPatch.promo = "ticket-cutout"; reasons.push("ticket cutout"); }
  if (/\b(serif)\b/.test(q)) { lookPatch.fontStyle = "serif"; reasons.push("serif typography"); }
  if (/\b(mono|monospace|code font)\b/.test(q)) { lookPatch.fontStyle = "mono"; reasons.push("mono typography"); }
  if (/\b(sharp|square)\b/.test(q)) { lookPatch.corners = "sharp"; reasons.push("sharp corners"); }
  if (/\b(pill|round)\b/.test(q)) { lookPatch.corners = "pill"; reasons.push("pill corners"); }
  if (/\b(airy|spacious)\b/.test(q)) { lookPatch.density = "airy"; reasons.push("airy spacing"); }
  if (/\b(compact|tight)\b/.test(q)) { lookPatch.density = "compact"; reasons.push("compact spacing"); }
  if (/\b(elevated|shadow|lift)\b/.test(q)) { lookPatch.surface = "elevated"; reasons.push("elevated surfaces"); }
  if (/\b(flat)\b/.test(q)) { lookPatch.surface = "flat"; reasons.push("flat surfaces"); }
  if (/\b(tabs|segmented)\b/.test(q)) { lookPatch.filters = "segmented-tabs"; reasons.push("segmented tabs"); }
  if (/\b(underline)\b/.test(q)) { lookPatch.filters = "underline-rail"; reasons.push("underline filter rail"); }

  if (!switchedTemplate && !presetKey && !Object.keys(lookPatch).length) {
    const keys = Object.keys(THEME_PRESETS);
    presetKey = keys[(keys.indexOf(model.theme.preset) + 1) % keys.length];
    Object.assign(lookPatch, {
      navbar: model.look.navbar === "classic" ? "floating-pill" : "sidebar-rail",
      hero: model.look.hero === "split-showcase" ? "swiss-asymmetric" : "bento-mosaic",
      products: model.look.products === "balanced-grid" ? "masonry-stagger" : "editorial-rows",
    });
    reasons.push(`fresh curated combo (${THEME_PRESETS[presetKey].name})`);
  }

  const themePatch = presetKey && (!switchedTemplate || presetKey !== model.theme.preset)
    ? (() => {
        const p = THEME_PRESETS[presetKey];
        return { preset: p.id, bg: p.bg, bgDeep: p.bgDeep, surface: p.surface, border: p.border, text: p.text, muted: p.muted, accent: p.accent, accentText: p.accentText };
      })()
    : {};

  const nextSource = updateHtmaSourceLookAndTheme(baseSrc, { lookPatch, themePatch, viewport });
  const compiled = compileHtmaApp(nextSource);
  return {
    source: nextSource,
    kind: switchedTemplate ? "full" : "patch",
    reloadRequired: !!switchedTemplate,
    viewport,
    lookPatch,
    themePatch,
    summary: viewport === "all"
      ? `Applied ${reasons.join(", ")}.`
      : `Applied @${viewport} override: ${reasons.join(", ")}.`,
    compiled,
  };
}

const CLAUDE_CODE_MODELS = new Set(["sonnet", "opus", "haiku"]);

export function isClaudeCodeInstalled(env = process.env) {
  const names = process.platform === "win32" ? ["claude.cmd", "claude.exe"] : ["claude"];
  return String(env.PATH ?? env.Path ?? "").split(delimiter).some((d) => d && names.some((n) => existsSync(join(d, n))));
}

// Text generation only, through the user's own Claude Code login: no tools, MCP servers, or settings files.
// The prompt goes in on stdin; the command line holds only constants (shell is needed to run claude.cmd on Windows).
export function runClaudeCode({ prompt, model = "sonnet", timeoutMs = 300_000, spawnImpl = spawn }) {
  const chosen = CLAUDE_CODE_MODELS.has(model) ? model : "sonnet";
  const cmd = `claude -p --output-format text --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence --model ${chosen} --system-prompt "You generate HTMA designs. Output only what is asked."`;
  return new Promise((res, rej) => {
    const child = spawnImpl(cmd, { shell: true, cwd: tmpdir(), windowsHide: true });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }).on("error", () => {});
      else child.kill();
      rej(new Error(`Claude Code timed out after ${timeoutMs / 1000}s.`));
    }, timeoutMs);
    child.stdout.setEncoding("utf8").on("data", (c) => (out += c));
    child.stderr.setEncoding("utf8").on("data", (c) => (err += c));
    child.stdin.on("error", () => {}); // early exit is reported by "close"
    child.on("error", (e) => { clearTimeout(timer); rej(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) res(out);
      else rej(new Error(`Claude Code failed: ${(err.trim() || out.trim() || `exit code ${code}`).slice(0, 400)}. If you are signed out, run \`claude\` in a terminal and log in.`));
    });
    child.stdin.end(prompt);
  });
}

export async function generateWithProvider({
  provider = "openai",
  apiKey = "",
  baseUrl = "",
  model = "",
  userPrompt = "",
  currentSource = "",
  mode = "full",
  fetchImpl = globalThis.fetch,
  claudeCodeImpl = runClaudeCode,
}) {
  const prompt = String(userPrompt ?? "").trim();
  if (!prompt) throw new Error("Please describe the website or design change you want.");

  const sysPrompt = buildAiSystemPrompt(mode);
  const userContent = mode === "restyle" || mode === "refine"
    ? `${prompt}\n\nCurrent HTMA source:\n\`\`\`htma\n${currentSource}\n\`\`\``
    : prompt;

  let rawText = "";
  const chosenModel = String(model || "").trim();

  if (provider === "claude-code") {
    rawText = await claudeCodeImpl({ prompt: buildWebPromptPack({ source: currentSource, userPrompt: prompt, mode }), model: chosenModel });
  } else if (provider === "anthropic") {
    if (!apiKey) throw new Error("Enter your Anthropic API key in Connect (or use Copy for Web with Claude Pro).");
    const url = (baseUrl ? baseUrl.replace(/\/+$/, "") : "https://api.anthropic.com") + "/v1/messages";
    const resp = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: chosenModel || "claude-sonnet-4-20250514",
        max_tokens: 2600,
        system: sysPrompt,
        messages: [{ role: "user", content: userContent }],
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(`Anthropic API (${resp.status}): ${data?.error?.message || resp.statusText}`);
    rawText = Array.isArray(data?.content) ? data.content.map((b) => b?.text || "").join("\n") : "";
  } else {
    const isCompat = provider === "compatible";
    if (!isCompat && !apiKey) throw new Error("Enter your OpenAI API key in Connect (or use Copy for Web with ChatGPT Plus).");
    const apiBase = baseUrl ? baseUrl.replace(/\/+$/, "") : "https://api.openai.com/v1";
    const url = apiBase.endsWith("/chat/completions") ? apiBase : `${apiBase}/chat/completions`;
    const headers = { "content-type": "application/json" };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    const resp = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: chosenModel || (isCompat ? "llama3.1" : "gpt-4o-mini"),
        temperature: 0.7,
        messages: [{ role: "system", content: sysPrompt }, { role: "user", content: userContent }],
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(`${isCompat ? "Compatible" : "OpenAI"} API (${resp.status}): ${data?.error?.message || resp.statusText}`);
    rawText = data?.choices?.[0]?.message?.content || "";
  }

  const extracted = extractHtmaResponse(rawText, currentSource);
  return { ...extracted, rawText, provider, model: chosenModel };
}

export function buildMcpConfigs(repoRoot = process.cwd(), activeFile = "my-sites/my-site/site.app.htma") {
  const cliPath = resolve(repoRoot, "htma/cli.mjs");
  const absFile = resolve(activeFile);
  const configObj = { mcpServers: { htma: { command: "node", args: [cliPath, "mcp"] } } };
  return {
    cliPath,
    activeFile: absFile,
    claudeDesktopConfig: JSON.stringify(configObj, null, 2),
    cursorConfig: JSON.stringify(configObj, null, 2),
    claudeCodeCommand: `claude mcp add htma -- node "${cliPath}" mcp`,
    samplePrompt: `Use htma.showroom_catalog and htma.showroom_write to turn "${absFile}" into a clean Material 3 portfolio or studio website with a docked sidebar rail and @mobile override. The live HTMA Studio updates automatically.`,
  };
}

// ---------- Official Antigravity ConversationService Bridge ----------
// Credentials (ANTIGRAVITY_LS_ADDRESS, ANTIGRAVITY_CSRF_TOKEN) stay strictly in server memory:
// never logged, never persisted to disk, never returned to browser clients.

const ALLOWED_AGY_MODELS = new Set(["flash_lite", "flash", "pro"]);

export function getAntigravityEnvStatus(env = process.env) {
  const available = Boolean(env.ANTIGRAVITY_LS_ADDRESS && env.ANTIGRAVITY_CSRF_TOKEN);
  return { available, hasProject: Boolean(env.ANTIGRAVITY_PROJECT_ID) };
}

export function classifyPromptMode(userPrompt, currentSource = "") {
  const q = String(userPrompt ?? "").toLowerCase().trim();
  if (!q) return "refine";
  const explicitRestyle = /\b(restyle|only style|change only|keep (the )?(content|copy|brand|items)|change (the )?(theme|colors?|palette|fonts?|spacing)|on mobile|for mobile|mobile only|on tablet|for tablet|tablet only|on desktop|for desktop|desktop only|switch (the )?(navbar|hero|footer|filters|grid|cards?|font)|swap (the )?(navbar|hero|footer))\b/.test(q);
  const explicitNewSite = /\b(build|create|make|generate|design|spin up|turn this into|redesign as|rebuild as|new)\b[\s\S]{0,40}\b(website|site|page|landing|app|store|shop|cafe|coffee|bakery|bistro|restaurant|dining|roastery|patisserie|portfolio|agency|studio|blog|journal|magazine|event|conference|summit|docs|documentation|saas|platform|boutique|hotel|clinic|gym|architect|photographer)\b/.test(q);
  if (explicitNewSite) return "full";
  if (explicitRestyle) return "restyle";
  if (/\b(make it|go)\s+(dark|light|minimal|minimalist|brutalist|warm|cozy|luxury|swiss|editorial|airy|compact|sharp|pill|rounded|elevated|flat|material)\b/.test(q)) {
    return "restyle";
  }
  const archetypes = [
    { re: /\b(portfolio|designer|photographer|architect|resume|cv|freelancer)\b/, kind: "portfolio" },
    { re: /\b(restaurant|bistro|cafe|coffee|roastery|bakery|patisserie|dining|menu|kitchen)\b/, kind: "restaurant" },
    { re: /\b(agency|creative studio|consultancy|branding studio)\b/, kind: "agency" },
    { re: /\b(blog|journal|magazine|publication|essays)\b/, kind: "blog" },
    { re: /\b(event|conference|summit|meetup|workshop|festival)\b/, kind: "event" },
    { re: /\b(docs|documentation|ui kit|component library|wiki|manual)\b/, kind: "docs" },
    { re: /\b(saas|pricing platform|developer tool|software platform)\b/, kind: "saas" },
    { re: /\b(ecommerce|e-commerce|online store|webshop|storefront|hardware store)\b/, kind: "store" },
  ];
  let currentKind = "";
  try { currentKind = parseHtmaApp(currentSource).kind; } catch {}
  for (const a of archetypes) {
    if (a.re.test(q) && currentKind && currentKind !== a.kind) return "full";
  }
  return "refine";
}

export function buildAntigravityTaskPrompt({ activeFile, userPrompt, mode = "auto", currentSource = "" }) {
  const absFile = resolve(activeFile);
  const compilerPath = resolve(import.meta.dirname, "v2-compiler.mjs");
  const effectiveMode = mode === "auto" ? classifyPromptMode(userPrompt, currentSource) : mode;
  const catalog = buildCatalogSummaryText();
  const modeRule = effectiveMode === "restyle"
    ? "Keep the existing brand, copy, and items intact — change ONLY `theme { ... }`, `look { ... }`, and/or nested `@desktop`/`@tablet`/`@mobile` overrides."
    : effectiveMode === "refine"
      ? "Refine the current app in place — preserve what already fits and update only what the user requested."
      : "REPLACE the entire site with a complete, bespoke, premium HTMA `app NewBrand { ... }` matching the user's request! Do NOT leave any leftover brand name, copy, nav, filters, or items from the previous app. Pick the right `kind`, cohesive WCAG-AA `theme`, `fontStyle`, `density`, `corners`, `surface`, all 7 slot variants, realistic domain copy, short item descriptions, and smart `@tablet`/`@mobile` overrides.";

  const artList = "coffee, pastry, plate, drink, leaf, building, portrait, book, code, server, chart, shield, ticket, stage, design, globe, spark, display, audio, keyboard, mic, lamp, camera";

  return `You were triggered from the local HTMA AI Studio website. Update the file below directly on disk so the live 3-device browser preview auto-reloads via SSE.

Target file: ${absFile}
Mode: ${effectiveMode} — ${modeRule}
User request: "${String(userPrompt ?? "").trim()}"

Rules:
1. Write ONLY to "${absFile}" (do not edit unrelated files or start servers).
2. Use valid HTMA v0.4 \`app Name { ... }\` syntax with WCAG AA contrast (>= 4.5:1) for text/bg and accentText/accent.
3. For \`products\` / \`items\` pipe rows (4-6 realistic items, lowercase category matching \`filters\`):
   \`Item Title | category | price | ratingOrMeta | #hexAccent | artIcon | Badge | optionalHttpsImageUrl | optionalShortDesc\`
   - \`artIcon\` values: ${artList}
   - Set \`price\` to \`0\` for non-store sites that hide prices (portfolio/agency/blog/docs).
   - Keep \`#hexAccent\` harmonious with the theme palette (never neon rainbow on warm/editorial palettes!).
   - \`hero\` and \`promo\` also support optional \`image: "https://..."\` and \`alt: "..."\`.
   - Top-level \`tagline: "..."\` customizes the footer brand blurb.
4. Stock photography: If the user asks for stock images/photos (or for high-craft photo-driven sites like cafes, restaurants, portfolios, agencies, stores, events), use \`search_web\` to find REAL direct HTTPS photo URLs (prefer \`https://images.unsplash.com/photo-...\` with \`?auto=format&fit=crop&w=1200&q=80\` or \`https://images.pexels.com/photos/...\`). NEVER invent/guess photo IDs; quickly verify each chosen URL returns HTTP 200 \`image/*\` before writing it, and keep a matching \`artIcon\` in col 6 as offline fallback. If no image URL is verified or network search is unavailable, leave \`image\` empty so HTMA renders its bespoke domain SVG scene.
5. Allowed IDs:
${catalog}
6. After writing, verify with:
   node -e "import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; const { compileHtmaApp } = await import(pathToFileURL('${compilerPath.replace(/\\/g, "\\\\")}').href); const r = compileHtmaApp(readFileSync('${absFile.replace(/\\/g, "\\\\")}','utf8')); console.log('OK', r.model.name, r.model.kind, 'preset=' + r.model.theme.preset, 'items=' + r.model.products.length, 'warns=' + r.proof.checks.filter(c=>c.status!=='PASS').length);"
7. Reply with one short sentence naming the brand, kind, theme preset, and whether verified photos were added.

Current in-studio source:
\`\`\`htma
${String(currentSource ?? "").trim()}
\`\`\``;
}

export async function submitToAntigravity({
  activeFile,
  userPrompt,
  mode = "auto",
  currentSource = "",
  model = "flash",
  env = process.env,
  fetchImpl = globalThis.fetch,
}) {
  const lsAddr = env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = env.ANTIGRAVITY_CSRF_TOKEN;
  if (!lsAddr || !csrf) {
    throw new Error("Antigravity bridge is unavailable. Start `htma studio` from Antigravity to enable direct local prompts.");
  }
  const prompt = String(userPrompt ?? "").trim();
  if (!prompt) throw new Error("Please enter a prompt first.");

  const resolvedMode = mode === "auto" ? classifyPromptMode(prompt, currentSource) : mode;
  const chosenModel = ALLOWED_AGY_MODELS.has(model) ? model : "flash";
  const shortTitle = `HTMA Studio: ${prompt.slice(0, 44)}${prompt.length > 44 ? "…" : ""}`;
  const body = {
    title: shortTitle,
    model: chosenModel,
    tags: ["htma-studio"],
    prompt: [{ text: buildAntigravityTaskPrompt({ activeFile, userPrompt: prompt, mode: resolvedMode, currentSource }) }],
  };
  if (env.ANTIGRAVITY_PROJECT_ID) body.projectId = env.ANTIGRAVITY_PROJECT_ID;

  const url = `http://${lsAddr}/product.v1.ConversationService/CreateConversation`;
  const resp = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
      "x-antigravity-csrf-token": csrf,
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(`Antigravity ConversationService returned HTTP ${resp.status}.`);
  }
  const conv = data?.conversation ?? {};
  return {
    conversationId: String(conv.id ?? ""),
    title: conv.annotations?.title || shortTitle,
    model: chosenModel,
    resolvedMode,
    runState: conv.state?.runState || "RUN_STATE_RUNNING",
  };
}

export async function getAntigravityConversationStatus(conversationId, { env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const id = String(conversationId ?? "").trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(id)) throw new Error("Invalid conversation ID.");
  const lsAddr = env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = env.ANTIGRAVITY_CSRF_TOKEN;
  if (!lsAddr || !csrf) throw new Error("Antigravity bridge is unavailable.");

  const url = `http://${lsAddr}/product.v1.ConversationService/GetConversation`;
  const resp = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
      "x-antigravity-csrf-token": csrf,
    },
    body: JSON.stringify({ conversationId: id }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(`Antigravity status check failed (HTTP ${resp.status}).`);
  const rawSummary = String(data?.state?.summary ?? "");
  const cleanSummary = rawSummary.startsWith("You were triggered from the local HTMA AI Studio") ? "" : rawSummary;
  return {
    id,
    runState: String(data?.state?.runState ?? "RUN_STATE_IDLE"),
    summary: cleanSummary,
    updateTime: String(data?.state?.updateTime ?? ""),
  };
}
