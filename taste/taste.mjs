// Taste finder: turns a rough idea + a few "which one?" picks into a design brief.
//
// Model: a person's taste is a point t in AXES space, starting from a guess based on
// their answers. A design at x scores -|x - t|^2, so the closest design wins. Each pick
// updates t (Bayesian logistic regression, Laplace approximation), and the next pair is
// the one whose answer we can predict least.
// ponytail: every axis counts equally. Learn per-axis weights once there is real pick data.
import { THEME_PRESETS } from "../htma/variants.mjs";

export const AXES = [
  { id: "tone", low: "light backgrounds", high: "dark backgrounds" },
  { id: "warmth", low: "cool colours", high: "warm colours" },
  { id: "colour", low: "quiet, near-neutral colour", high: "vivid colour" },
  { id: "space", low: "compact, lots on screen", high: "roomy, lots of space" },
  { id: "shape", low: "sharp corners", high: "round corners" },
  { id: "depth", low: "flat surfaces", high: "raised cards with soft shadows" },
  { id: "type", low: "modern, technical lettering", high: "classic serif lettering" },
  { id: "energy", low: "calm, simple composition", high: "bold, attention-grabbing composition" },
];
const D = AXES.length;
const vec = (o = {}) => AXES.map((a) => o[a.id] ?? 0);

const PRESET = {
  "midnight-cyan": [0.8, -0.8, 0.3], "obsidian-lime": [1, 0, 1], "studio-violet": [0.9, -0.2, 0.6],
  "noir-gold": [1, 0.8, 0.4], "forest-mint": [0.9, -0.5, 0.4], "alabaster-ink": [-0.9, -0.6, 0],
  "material-blue": [-0.9, -0.8, 0.3], "sand-terracotta": [-0.8, 1, 0.3], "rose-editorial": [-0.8, 0.5, 0.6],
  "paper-ink": [-0.9, 0.2, -1],
};
const SPACE = { compact: -1, comfortable: 0, airy: 1 };
const SHAPE = { sharp: -1, rounded: 0.2, pill: 1 };
const DEPTH = { flat: -1, bordered: -0.2, elevated: 1 };
const TYPE = { serif: 1, sans: -0.2, display: -0.4, mono: -1 };
// Each composition sets several page sections at once, so options look truly different.
const COMPOSITION = {
  "centered-spotlight": [-0.8, { navbar: "classic", products: "gallery-minimal", promo: "split-card", footer: "centered-brand" }],
  "split-showcase": [-0.4, { navbar: "classic", products: "balanced-grid", promo: "split-card", footer: "multi-column" }],
  "material-tonal": [-0.2, { navbar: "floating-pill", products: "material-elevated", promo: "material-tonal-bar", footer: "multi-column" }],
  "editorial-full": [0, { navbar: "editorial", products: "editorial-rows", promo: "quote-feature", footer: "split-minimal" }],
  "bento-mosaic": [0.3, { navbar: "floating-pill", products: "spotlight-lead", promo: "reversed-card", footer: "cta-lead" }],
  "magazine-cover": [0.8, { navbar: "centered", products: "masonry-stagger", promo: "full-banner", footer: "editorial-giant" }],
  "duotone-poster": [1, { navbar: "split-cta", products: "poster-overlay", promo: "full-banner", footer: "editorial-giant" }],
};

export const DESIGNS = [];
for (const [preset, p] of Object.entries(PRESET))
  for (const [density, sp] of Object.entries(SPACE))
    for (const [corners, sh] of Object.entries(SHAPE))
      for (const [surface, de] of Object.entries(DEPTH))
        for (const [fontStyle, ty] of Object.entries(TYPE))
          for (const [hero, [en, sections]] of Object.entries(COMPOSITION))
            DESIGNS.push({ preset, look: { density, corners, surface, fontStyle, hero, ...sections }, x: [...p, sp, sh, de, ty, en] });

// ---------- 1. Read the rough idea ----------
// ponytail: word lists, English only. Swap readIdea for a model call when misses show up in real use.
const KINDS = {
  restaurant: /\b(cafe|café|coffee|restaurant|bakery|bistro|bar|food|menu|pizza|catering|tea)\b/i,
  portfolio: /\b(portfolio|photographer|my work|freelance\w*|artist|resume|cv)\b/i,
  event: /\b(event|conference|festival|wedding|meetup|concert|workshop)\b/i,
  blog: /\b(blog|magazine|news\w*|journal|writing|articles|stories)\b/i,
  docs: /\b(docs|documentation|library|api reference|open.?source)\b/i,
  agency: /\b(agency|studio|consult\w*|law\w*|clinic|dentist|salon|gym|services?|charity)\b/i,
  store: /\b(shop|store|sell\w*|products?|clothes|clothing|jewel\w*|e-?commerce|boutique|sneakers?)\b/i,
  saas: /\b(app|saas|software|platform|dashboard|startup|tool|tracker|social)\b/i,
};
const WORDS = [
  [/^(dark|night|moody)$/, { tone: 0.8 }], [/^(light|bright|airy|fresh)$/, { tone: -0.7, space: 0.3 }],
  [/^(clean|minimal\w*|simple|uncluttered)$/, { space: 0.6, colour: -0.5, energy: -0.5 }],
  [/^(busy|cluttered|crowded|messy)$/, { space: -0.7, energy: 0.4 }],
  [/^(cosy|cozy|warm|homely|rustic|handmade|welcoming|friendly)$/, { warmth: 0.7, shape: 0.4, type: 0.2 }],
  [/^(cold|clinical|corporate|sterile)$/, { warmth: -0.7, colour: -0.3 }],
  [/^(modern|sleek|futuristic|tech\w*|techy)$/, { type: -0.6, warmth: -0.3 }],
  [/^(classic|elegant|timeless|vintage|traditional|sophisticated)$/, { type: 0.7, energy: -0.2 }],
  [/^(old-fashioned|dated|outdated|stuffy)$/, { type: 0.8, energy: -0.3 }],
  [/^(luxur\w+|premium|expensive|exclusive|classy|high-end)$/, { type: 0.6, space: 0.6, colour: -0.3, shape: -0.3 }],
  [/^(cheap|tacky)$/, { colour: 0.5, space: -0.5, type: -0.3 }],
  [/^(fun|playful|cute|happy|cheerful|kids?|quirky)$/, { colour: 0.6, shape: 0.7, energy: 0.4 }],
  [/^(bold|loud|edgy|cool|striking|streetwear|exciting)$/, { energy: 0.8, colour: 0.5 }],
  [/^(boring|bland|dull|plain|generic|basic)$/, { energy: -0.6, colour: -0.5 }],
  [/^(calm|peaceful|relax\w*|soothing|gentle|soft)$/, { energy: -0.7, space: 0.5, shape: 0.4, depth: 0.2 }],
  [/^(serious|professional|trust\w*|reliable|formal)$/, { energy: -0.4, colour: -0.3, shape: -0.1 }],
  [/^(colou?rful|vibrant|vivid)$/, { colour: 0.8 }],
];
const NEGATORS = /^(not|no|never|without|don'?t|isn'?t|hate|avoid|less|nothing)$/;

export function readIdea(text = "") {
  const words = text.toLowerCase().replace(/’/g, "'").replace(/\b(old|high) (fashioned|end)\b/g, "$1-$2").match(/[\p{L}'-]+|[.,;!?]|\bbut\b/gu) ?? [];
  const hint = vec();
  const heard = [];
  let negated = false;
  for (const w of words) {
    if (/^([.,;!?]|but|just)$/.test(w)) { negated = false; continue; }
    if (NEGATORS.test(w)) { negated = true; continue; }
    const hit = WORDS.find(([re]) => re.test(w));
    if (!hit) continue;
    vec(hit[1]).forEach((v, i) => { hint[i] += negated ? -v : v; });
    heard.push((negated ? "not " : "") + w);
  }
  const kind = Object.keys(KINDS).find((k) => KINDS[k].test(text)) ?? null;
  return { kind, hint, heard };
}

export const FEELINGS = {
  Calm: { energy: -0.7, space: 0.5, colour: -0.3 }, "Safe and sure": { energy: -0.4, warmth: -0.2, colour: -0.2 },
  Excited: { energy: 0.8, colour: 0.6 }, Cosy: { warmth: 0.8, shape: 0.4, type: 0.3 },
  Special: { type: 0.6, space: 0.5, shape: -0.3 }, Playful: { colour: 0.6, shape: 0.8, energy: 0.4 },
  Focused: { colour: -0.5, energy: -0.6, space: -0.1 }, Inspired: { energy: 0.5, space: 0.3, type: 0.2 },
};

export function startTaste({ idea = "", feelings = [] } = {}) {
  const mean = readIdea(idea).hint;
  for (const f of feelings) vec(FEELINGS[f]).forEach((v, i) => { mean[i] += v * 0.8; });
  // A guess, not a verdict: never start near the edge, so picks can overrule it.
  const prior = mean.map((v) => Math.max(-0.7, Math.min(0.7, v)));
  return { prior, picks: [], seen: [], mean: prior, cov: eye(D, PRIOR_VAR) };
}

// ---------- 2. Learn from picks ----------
const PRIOR_VAR = 0.35;
const BETA = 1.2; // how consistent people are; lower means one odd pick matters less
const eye = (n, v) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? v : 0)));
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const sig = (z) => 1 / (1 + Math.exp(-z));
export const score = (t, x) => -x.reduce((s, v, i) => s + (v - t[i]) ** 2, 0);
// score(a) - score(b) is linear in t: d·t + c
const linear = (a, b) => ({ d: a.map((v, i) => 2 * BETA * (v - b[i])), c: BETA * (dot(b, b) - dot(a, a)) });

function invert(m) {
  const n = m.length, a = m.map((r, i) => [...r, ...eye(n, 1)[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const q = a[i][i];
    a[i] = a[i].map((v) => v / q);
    for (let r = 0; r < n; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, j) => v - f * a[i][j]); }
  }
  return a.map((r) => r.slice(n));
}

function fit(prior, picks) {
  const obs = picks.map(([w, l]) => linear(w, l));
  let t = [...prior], cov;
  for (let k = 0; k < 12; k++) {
    const g = t.map((v, i) => (prior[i] - v) / PRIOR_VAR);
    const H = eye(D, 1 / PRIOR_VAR);
    for (const { d, c } of obs) {
      const p = sig(dot(d, t) + c), h = p * (1 - p);
      for (let i = 0; i < D; i++) { g[i] += (1 - p) * d[i]; for (let j = 0; j < D; j++) H[i][j] += h * d[i] * d[j]; }
    }
    cov = invert(H);
    const step = cov.map((r) => dot(r, g)), len = Math.hypot(...step);
    t = t.map((v, i) => v + step[i] * Math.min(1, 1 / (len || 1)));
    if (len < 1e-6) break;
  }
  return { mean: t, cov };
}

/** answer: "a", "b", "neither" (both wrong) or "same" (no difference to them) */
export function learn(state, [a, b], answer) {
  const middle = vec();
  const add = { a: [[a.x, b.x]], b: [[b.x, a.x]], neither: [[middle, a.x], [middle, b.x]], same: [] }[answer];
  if (!add) throw new Error(`Unknown answer: ${answer}`);
  const picks = [...state.picks, ...add];
  return { ...state, picks, seen: [...state.seen, a, b], ...fit(state.prior, picks) };
}

export function nextPair(state, rand = Math.random) {
  const seen = new Set(state.seen);
  const near = (x) => score(state.mean, x);
  const pool = Array.from({ length: 160 }, () => DESIGNS[Math.floor(rand() * DESIGNS.length)])
    .filter((d) => !seen.has(d)).sort((p, q) => near(q.x) - near(p.x)).slice(0, 60);
  let best = null;
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const a = pool[i], b = pool[j];
    if (a.preset === b.preset || a.look.hero === b.look.hero) continue; // must look clearly different
    const { d, c } = linear(a.x, b.x);
    const m = dot(d, state.mean) + c, v = dot(d, state.cov.map((r) => dot(r, d)));
    const p = sig(m / Math.sqrt(1 + (Math.PI * v) / 8));
    const gain = v * p * (1 - p);
    if (!best || gain > best.gain) best = { gain, pair: rand() < 0.5 ? [a, b] : [b, a] };
  }
  return best.pair;
}

// ---------- 3. Recommend and explain ----------
export function recommend(state, n = 3) {
  const out = [];
  while (out.length < n) {
    let best = null;
    for (const d of DESIGNS) {
      // Prefer variety, but not so much that a poor match gets in.
      let s = score(state.mean, d.x);
      for (const o of out) s -= (o.preset === d.preset ? 0.6 : 0) + (o.look.hero === d.look.hero ? 0.9 : 0);
      if (out.includes(d)) continue;
      if (!best || s > best.s) best = { s, d };
    }
    out.push(best.d);
  }
  return out;
}

export function describe(state) {
  return AXES.map((a, i) => {
    const m = state.mean[i], sure = Math.abs(m) / Math.sqrt(state.cov[i][i]);
    const level = Math.abs(m) < 0.2 || sure < 0.8 ? "open" : sure > 1.8 ? "clear" : "leaning";
    return { ...a, value: m, level, text: level === "open" ? null : m > 0 ? a.high : a.low };
  });
}

const FONT = { serif: "a classic serif for headings, a clean sans-serif for body text", sans: "a clean sans-serif throughout", display: "a characterful modern sans-serif for headings, a plain sans-serif for body text", mono: "a monospaced face for headings and labels, a readable sans-serif for long text" };
const RADIUS = { sharp: "0-2px", rounded: "10-14px", pill: "20px on cards, fully round buttons" };
const GAP = { compact: "tight: 12-16px between items, 24px between sections on phones", comfortable: "medium: 16-20px between items, 48px between sections", airy: "generous: 24px between items, 72px or more between sections" };
const SURFACE = { flat: "flat, separated by background colour, no borders or shadows", bordered: "thin 1px borders, almost no shadow", elevated: "raised cards with one soft shadow style" };
const HERO = { "centered-spotlight": "centred headline with one clear button", "split-showcase": "text on one side, picture on the other", "material-tonal": "one large softly tinted panel", "editorial-full": "wide headline with generous text, like a feature article", "bento-mosaic": "a mosaic of differently sized tiles", "magazine-cover": "a full-height cover with an oversized headline", "duotone-poster": "a poster: huge type over a strong two-colour image" };

export function writeBrief({ idea = "", name = "", audience = [], age = "", feelings = [] }, state, design) {
  const p = THEME_PRESETS[design.preset], l = design.look, d = describe(state);
  const list = (lv) => d.filter((x) => x.level === lv).map((x) => x.text);
  const clear = list("clear"), leaning = list("leaning"), open = d.filter((x) => x.level === "open").map((x) => x.id);
  const older = /60/.test(age), young = /Under 18/.test(age);
  return `# Design brief${name ? `: ${name}` : ""}

## What to build
${idea.trim() || "A website."}

Audience: ${audience.join(", ") || "general public"}${age ? `. Typical age: ${age}` : ""}.
People should feel: ${feelings.join(", ").toLowerCase() || "comfortable straight away"}.

## Taste, learned by choosing between real designs
- Clear preferences: ${clear.join("; ") || "none yet"}
- Leaning towards: ${leaning.join("; ") || "nothing else"}
- No strong view, use your judgement: ${open.join(", ") || "nothing"}

## Visual direction
- Colours: background ${p.bg}, surface ${p.surface}, text ${p.text}, secondary text ${p.muted}, borders ${p.border}, accent ${p.accent} with ${p.accentText} text on it. Keep the accent for the main action.
- Lettering: ${FONT[l.fontStyle]}.
- Corners: ${RADIUS[l.corners]}.
- Spacing: ${GAP[l.density]}.
- Surfaces: ${SURFACE[l.surface]}.
- Opening section: ${HERO[l.hero]}.

## Rules
- One main action per screen. A new visitor should know what this is within five seconds.
- Body text at least ${older ? "18px" : "16px"}, contrast at least ${older ? "7:1" : "4.5:1"}, touch targets at least ${older ? "48px" : "44px"}.${young ? "\n- Use short sentences and plain words. Do not ask for personal details unless essential." : ""}
- Must work from 320px to 1440px wide with no sideways scrolling, including with long names.
- Design the loading, empty and error states too.
- Write real, specific copy for this audience. Do not invent reviews, statistics or customer logos.
- If something here conflicts with "What to build", follow "What to build".
`;
}
