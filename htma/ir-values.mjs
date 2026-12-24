export function parseFluid(raw) {
    const m = raw
        .trim()
        .match(/^fluid\(\s*(-?\d+(?:\.\d+)?)px\s*\.\.\s*(-?\d+(?:\.\d+)?)px\s*@\s*(\d+(?:\.\d+)?)px\s*\.\.\s*(\d+(?:\.\d+)?)px\s*\)$/);
    if (!m)
        return null;
    return {
        kind: "fluid",
        minPx: Number(m[1]),
        maxPx: Number(m[2]),
        vpMinPx: Number(m[3]),
        vpMaxPx: Number(m[4]),
    };
}
export function evalFluid(expr, viewportWidthPx) {
    const { minPx, maxPx, vpMinPx, vpMaxPx } = expr;
    if (vpMaxPx <= vpMinPx)
        return minPx;
    const t = (viewportWidthPx - vpMinPx) / (vpMaxPx - vpMinPx);
    const raw = minPx + (maxPx - minPx) * t;
    return Math.max(Math.min(minPx, maxPx), Math.min(Math.max(minPx, maxPx), raw));
}
export function parseLength(raw) {
    const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)(px|rem|em|ch|%|fr|vw|vh|dvh|pt|dp)$/);
    if (!m)
        return null;
    return { kind: "length", value: Number(m[1]), unit: m[2] };
}
export function isBareNumber(raw) {
    return /^-?\d+(?:\.\d+)?$/.test(raw.trim());
}
export function resolveDimToPx(raw, ctx) {
    const trimmed = raw.trim();
    const fluid = parseFluid(trimmed);
    if (fluid)
        return evalFluid(fluid, ctx.viewportWidth);
    const len = parseLength(trimmed);
    if (!len)
        return null;
    switch (len.unit) {
        case "px":
        case "pt":
        case "dp":
            return len.value;
        case "rem":
            return len.value * ctx.baseFontPx;
        case "em":
            return len.value * ctx.fontSizePx;
        case "ch":
            return len.value * ctx.fontSizePx * 0.59;
        case "vw":
            return (len.value / 100) * ctx.viewportWidth;
        case "vh":
        case "dvh":
            return (len.value / 100) * ctx.viewportHeight;
        case "%":
            return ctx.parentInner !== undefined ? (len.value / 100) * ctx.parentInner : null;
        default:
            return null;
    }
}
export function parseInsetsRaw(raw) {
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
        return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
    }
    if (parts.length === 2) {
        return { top: parts[0], right: parts[1], bottom: parts[0], left: parts[1] };
    }
    if (parts.length === 3) {
        return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[1] };
    }
    return {
        top: parts[0] ?? "0px",
        right: parts[1] ?? "0px",
        bottom: parts[2] ?? "0px",
        left: parts[3] ?? "0px",
    };
}
export function splitTopLevelComma(raw) {
    const out = [];
    let cur = "";
    let depth = 0;
    for (const ch of raw) {
        if (ch === "(" || ch === "[" || ch === "{")
            depth++;
        else if (ch === ")" || ch === "]" || ch === "}")
            depth = Math.max(0, depth - 1);
        if (ch === "," && depth === 0) {
            out.push(cur.trim());
            cur = "";
        }
        else {
            cur += ch;
        }
    }
    if (cur.trim().length > 0)
        out.push(cur.trim());
    return out;
}
export function parseFitAxis(raw) {
    const s = raw.trim();
    if (s === "hug")
        return { mode: "hug", raw: s, weight: 0 };
    if (s === "fill")
        return { mode: "fill", raw: s, weight: 1 };
    const fixedM = s.match(/^fixed\(\s*(.+)\s*\)$/);
    if (fixedM)
        return { mode: "fixed", raw: s, fixedRaw: fixedM[1].trim(), weight: 0 };
    const vpM = s.match(/^vp\(\s*(.+)\s*\)$/);
    if (vpM)
        return { mode: "viewport", raw: s, fixedRaw: vpM[1].trim(), weight: 0 };
    const ratioM = s.match(/^ratio\(\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*\)$/);
    if (ratioM) {
        return {
            mode: "ratio",
            raw: s,
            ratioW: Number(ratioM[1]),
            ratioH: Number(ratioM[2]),
            weight: 0,
        };
    }
    const hugM = s.match(/^hug\((.+)\)$/);
    if (hugM) {
        const inner = hugM[1];
        const minM = inner.match(/min:\s*([^,)]+)/);
        const maxM = inner.match(/max:\s*([^,)]+)/);
        return {
            mode: "hug",
            raw: s,
            weight: 0,
            ...(minM ? { minRaw: minM[1].trim() } : {}),
            ...(maxM ? { maxRaw: maxM[1].trim() } : {}),
        };
    }
    const fillM = s.match(/^fill\((.+)\)$/);
    if (fillM) {
        const args = splitTopLevelComma(fillM[1]);
        let weight = 1;
        let minRaw;
        let maxRaw;
        for (const a of args) {
            if (/^\d+(?:\.\d+)?$/.test(a))
                weight = Number(a);
            else if (a.startsWith("min:"))
                minRaw = a.slice(4).trim();
            else if (a.startsWith("max:"))
                maxRaw = a.slice(4).trim();
        }
        return { mode: "fill", raw: s, weight, ...(minRaw ? { minRaw } : {}), ...(maxRaw ? { maxRaw } : {}) };
    }
    const clampM = s.match(/^clamp\((.+)\)$/);
    if (clampM) {
        const parts = splitTopLevelComma(clampM[1]);
        return {
            mode: "clamp",
            raw: s,
            weight: 0,
            minRaw: parts[0],
            prefRaw: parts[1],
            maxRaw: parts[2],
        };
    }
    const pctM = s.match(/^pct\(\s*(-?\d+(?:\.\d+)?)%?\s*\)$/);
    if (pctM) {
        return { mode: "percent", raw: s, fixedRaw: `${pctM[1]}%`, weight: 0 };
    }
    if (s.endsWith("%")) {
        return { mode: "percent", raw: s, fixedRaw: s, weight: 0 };
    }
    const len = parseLength(s);
    if (len) {
        return { mode: "fixed", raw: s, fixedRaw: s, weight: 0 };
    }
    return { mode: "hug", raw: s, weight: 0 };
}
export function parseOverflowAxis(raw) {
    const s = raw.trim();
    const truncM = s.match(/^truncate\(\s*(\d+)\s*\)$/);
    if (truncM) {
        return { mode: "truncate", maxLines: Number(truncM[1]), raw: s };
    }
    if (s === "error" ||
        s === "wrap" ||
        s === "scroll" ||
        s === "clip" ||
        s === "reflow") {
        return { mode: s, raw: s };
    }
    return { mode: "error", raw: s };
}
export function parseGridCols(raw) {
    const s = raw.trim();
    if (/^\d+$/.test(s)) {
        return { mode: "fixed-count", count: Math.max(1, Number(s)) };
    }
    const autoM = s.match(/^auto-fit\((.+)\)$/);
    if (autoM) {
        const inner = autoM[1];
        const minM = inner.match(/min:\s*([^,)]+)/);
        const maxM = inner.match(/max:\s*([^,)]+)/);
        return {
            mode: "auto-fit",
            minRaw: minM ? minM[1].trim() : "240px",
            maxRaw: maxM ? maxM[1].trim() : "1fr",
        };
    }
    if (s.startsWith("[") && s.endsWith("]")) {
        return {
            mode: "tracks",
            tracks: splitTopLevelComma(s.slice(1, -1)),
        };
    }
    return { mode: "fixed-count", count: 1 };
}
export function parseRangeRaw(raw) {
    const m = raw.trim().match(/^(\d+)\s*\.\.\s*(\d+)(?:\s*\(\s*sample:\s*(\d+)\s*\))?$/);
    if (!m)
        return null;
    return {
        min: Number(m[1]),
        max: Number(m[2]),
        ...(m[3] !== undefined ? { sample: Number(m[3]) } : {}),
    };
}
function parseHexRgb(hex) {
    const clean = hex.trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
        const r = parseInt(clean[0] + clean[0], 16);
        const g = parseInt(clean[1] + clean[1], 16);
        const b = parseInt(clean[2] + clean[2], 16);
        return [r, g, b];
    }
    if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(clean)) {
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return [r, g, b];
    }
    return null;
}
function relativeLuminance([r, g, b]) {
    const conv = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}
export function wcagContrastRatio(fgHex, bgHex) {
    const fg = parseHexRgb(fgHex);
    const bg = parseHexRgb(bgHex);
    if (!fg || !bg)
        return null;
    const l1 = relativeLuminance(fg);
    const l2 = relativeLuminance(bg);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
}

