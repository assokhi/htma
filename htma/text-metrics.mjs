const INTER_BASE_EM = {
    " ": 0.25, "!": 0.28, '"': 0.36, "#": 0.62, "$": 0.60, "%": 0.80, "&": 0.66, "'": 0.22,
    "(": 0.33, ")": 0.33, "*": 0.44, "+": 0.60, ",": 0.26, "-": 0.36, ".": 0.26, "/": 0.36,
    "0": 0.59, "1": 0.44, "2": 0.56, "3": 0.57, "4": 0.58, "5": 0.56, "6": 0.57, "7": 0.53,
    "8": 0.58, "9": 0.57, ":": 0.27, ";": 0.27, "<": 0.60, "=": 0.60, ">": 0.60, "?": 0.50,
    "@": 0.88,
    "A": 0.66, "B": 0.63, "C": 0.69, "D": 0.69, "E": 0.58, "F": 0.56, "G": 0.72, "H": 0.70,
    "I": 0.27, "J": 0.52, "K": 0.64, "L": 0.54, "M": 0.85, "N": 0.71, "O": 0.74, "P": 0.61,
    "Q": 0.74, "R": 0.63, "S": 0.61, "T": 0.60, "U": 0.70, "V": 0.65, "W": 0.92, "X": 0.65,
    "Y": 0.64, "Z": 0.62,
    "a": 0.54, "b": 0.57, "c": 0.52, "d": 0.57, "e": 0.54, "f": 0.33, "g": 0.56, "h": 0.56,
    "i": 0.24, "j": 0.25, "k": 0.52, "l": 0.24, "m": 0.84, "n": 0.56, "o": 0.56, "p": 0.57,
    "q": 0.57, "r": 0.36, "s": 0.49, "t": 0.34, "u": 0.56, "v": 0.52, "w": 0.77, "x": 0.51,
    "y": 0.52, "z": 0.49,
};
const BUNDLED_FONTS = {
    inter: {
        family: "Inter",
        avgAdvanceEm: 0.52,
        tabularDigitEm: 0.60,
        spaceEm: 0.25,
        capAdvanceEm: 0.65,
        zeroCharEm: 0.59,
        charWidths: INTER_BASE_EM,
    },
    "system-ui": {
        family: "system-ui",
        avgAdvanceEm: 0.52,
        tabularDigitEm: 0.58,
        spaceEm: 0.26,
        capAdvanceEm: 0.64,
        zeroCharEm: 0.57,
        charWidths: INTER_BASE_EM,
    },
    monospace: {
        family: "monospace",
        avgAdvanceEm: 0.60,
        tabularDigitEm: 0.60,
        spaceEm: 0.60,
        capAdvanceEm: 0.60,
        zeroCharEm: 0.60,
        charWidths: {},
    },
};
export function getFontMetrics(family = "Inter", calibrated) {
    const key = family.replace(/["']/g, "").trim().toLowerCase();
    if (calibrated && calibrated[key])
        return calibrated[key];
    if (key.includes("mono") || key.includes("jetbrains"))
        return BUNDLED_FONTS["monospace"];
    if (key.includes("inter"))
        return BUNDLED_FONTS["inter"];
    return BUNDLED_FONTS["system-ui"];
}
export function measureStringWidth(text, opts) {
    const table = getFontMetrics(opts.fontFamily, opts.calibrated);
    const isMono = table.family === "monospace";
    const weightFactor = opts.fontWeight && opts.fontWeight >= 700
        ? 1.06
        : opts.fontWeight && opts.fontWeight >= 600
            ? 1.03
            : 1.0;
    const modeFactor = opts.mode === "i18n-expand" ? 1.25 : opts.mode === "conservative" ? 1.06 : 1.0;
    let emSum = 0;
    for (const ch of text) {
        if (isMono) {
            emSum += table.avgAdvanceEm;
        }
        else if (opts.numeric === "tabular" && ch >= "0" && ch <= "9") {
            emSum += table.tabularDigitEm;
        }
        else if (table.charWidths[ch] !== undefined) {
            emSum += table.charWidths[ch];
        }
        else if (ch.charCodeAt(0) > 0x2e80) {
            // CJK / full-width fallback
            emSum += 1.0;
        }
        else if (ch >= "A" && ch <= "Z") {
            emSum += table.capAdvanceEm;
        }
        else {
            emSum += table.avgAdvanceEm;
        }
    }
    return emSum * opts.fontSizePx * weightFactor * modeFactor;
}
export function synthesizeWorstCaseText(sample, maxChars) {
    if (sample.length >= maxChars)
        return sample;
    const words = ["Quarterly", "Revenue", "Summary", "Analytics", "Report", "Overview", "Metrics"];
    let out = sample;
    let idx = 0;
    while (out.length < maxChars) {
        const w = words[idx % words.length];
        out = out.length === 0 ? w : `${out} ${w}`;
        idx++;
    }
    return out.slice(0, maxChars).trimEnd();
}
export function measureTextLayout(text, maxWidthPx, opts) {
    const lhPx = Math.ceil(opts.fontSizePx * (opts.lineHeight ?? 1.4));
    if (text.length === 0) {
        return {
            intrinsicWidthPx: 0,
            minWordWidthPx: 0,
            wrappedWidthPx: 0,
            heightPx: lhPx,
            lineCount: 1,
            truncated: false,
            lostChars: 0,
        };
    }
    const intrinsicWidthPx = measureStringWidth(text, opts);
    const words = text.split(/\s+/).filter((w) => w.length > 0);
    const minWordWidthPx = words.reduce((mx, w) => Math.max(mx, measureStringWidth(w, opts)), 0);
    if (maxWidthPx === null || maxWidthPx <= 0 || intrinsicWidthPx <= maxWidthPx + 0.01) {
        const truncated = opts.maxLines !== undefined && 1 > opts.maxLines;
        return {
            intrinsicWidthPx,
            minWordWidthPx,
            wrappedWidthPx: intrinsicWidthPx,
            heightPx: lhPx,
            lineCount: 1,
            truncated,
            lostChars: 0,
        };
    }
    const spaceW = measureStringWidth(" ", opts);
    const lines = [];
    let curLine = "";
    let curW = 0;
    for (const word of words) {
        const wordW = measureStringWidth(word, opts);
        if (curLine.length === 0) {
            curLine = word;
            curW = wordW;
        }
        else if (curW + spaceW + wordW <= maxWidthPx + 0.01) {
            curLine += " " + word;
            curW += spaceW + wordW;
        }
        else {
            lines.push(curLine);
            curLine = word;
            curW = wordW;
        }
    }
    if (curLine.length > 0)
        lines.push(curLine);
    const rawLineCount = lines.length;
    let lineCount = rawLineCount;
    let truncated = false;
    let lostChars = 0;
    if (opts.maxLines !== undefined && rawLineCount > opts.maxLines) {
        truncated = true;
        lineCount = opts.maxLines;
        const dropped = lines.slice(opts.maxLines).join(" ");
        lostChars = dropped.length;
    }
    const wrappedWidthPx = Math.min(maxWidthPx, intrinsicWidthPx);
    return {
        intrinsicWidthPx,
        minWordWidthPx,
        wrappedWidthPx,
        heightPx: lineCount * lhPx,
        lineCount,
        truncated,
        lostChars,
    };
}

