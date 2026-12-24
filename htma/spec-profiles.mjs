export const PRIMARY_TIER_RANGES = [
    { tier: "mobile", minWidth: 0, maxWidth: 639 },
    { tier: "tablet", minWidth: 640, maxWidth: 1023 },
    { tier: "desktop", minWidth: 1024, maxWidth: null },
];
export const DEFAULT_LAYERS = [
    "base",
    "sticky",
    "header",
    "drawer",
    "modal",
    "popover",
    "toast",
];
export const VIEWPORT_PROFILES = {
    "mobile.min": {
        id: "mobile.min",
        tier: "mobile",
        width: 320,
        height: 568,
        orientation: "portrait",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 20, right: 0, bottom: 0, left: 0 },
        minTouchTargetPx: 44,
        compactHeight: false,
        wide: false,
        canonical: false,
    },
    mobile: {
        id: "mobile",
        tier: "mobile",
        width: 390,
        height: 844,
        orientation: "portrait",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 47, right: 0, bottom: 34, left: 0 },
        minTouchTargetPx: 44,
        compactHeight: false,
        wide: false,
        canonical: true,
    },
    "mobile.lg": {
        id: "mobile.lg",
        tier: "mobile",
        width: 430,
        height: 932,
        orientation: "portrait",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 47, right: 0, bottom: 34, left: 0 },
        minTouchTargetPx: 44,
        compactHeight: false,
        wide: false,
        canonical: false,
    },
    "mobile.land": {
        id: "mobile.land",
        tier: "tablet",
        width: 844,
        height: 390,
        orientation: "landscape",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 0, right: 47, bottom: 21, left: 47 },
        minTouchTargetPx: 44,
        compactHeight: true,
        wide: false,
        canonical: false,
    },
    tablet: {
        id: "tablet",
        tier: "tablet",
        width: 768,
        height: 1024,
        orientation: "portrait",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 24, right: 0, bottom: 20, left: 0 },
        minTouchTargetPx: 44,
        compactHeight: false,
        wide: false,
        canonical: true,
    },
    "tablet.lg": {
        id: "tablet.lg",
        tier: "tablet",
        width: 834,
        height: 1194,
        orientation: "portrait",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 24, right: 0, bottom: 20, left: 0 },
        minTouchTargetPx: 44,
        compactHeight: false,
        wide: false,
        canonical: false,
    },
    "tablet.land": {
        id: "tablet.land",
        tier: "desktop",
        width: 1024,
        height: 768,
        orientation: "landscape",
        pointer: "coarse",
        hover: false,
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
        minTouchTargetPx: 44,
        compactHeight: false,
        wide: false,
        canonical: false,
    },
    "desktop.sm": {
        id: "desktop.sm",
        tier: "desktop",
        width: 1024,
        height: 768,
        orientation: "landscape",
        pointer: "fine",
        hover: true,
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
        minTouchTargetPx: 24,
        compactHeight: false,
        wide: false,
        canonical: false,
    },
    "desktop.laptop": {
        id: "desktop.laptop",
        tier: "desktop",
        width: 1280,
        height: 720,
        orientation: "landscape",
        pointer: "fine",
        hover: true,
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
        minTouchTargetPx: 24,
        compactHeight: false,
        wide: false,
        canonical: false,
    },
    desktop: {
        id: "desktop",
        tier: "desktop",
        width: 1440,
        height: 900,
        orientation: "landscape",
        pointer: "fine",
        hover: true,
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
        minTouchTargetPx: 24,
        compactHeight: false,
        wide: false,
        canonical: true,
    },
    "desktop.wide": {
        id: "desktop.wide",
        tier: "desktop",
        width: 1920,
        height: 1080,
        orientation: "landscape",
        pointer: "fine",
        hover: true,
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
        minTouchTargetPx: 24,
        compactHeight: false,
        wide: true,
        canonical: false,
    },
};
export const CANONICAL_PROFILE_IDS = ["mobile", "tablet", "desktop"];
export const BASE_SWEEP_WIDTHS_PX = [
    320, 360, 390, 430, 520, 639,
    640, 720, 768, 834, 960, 1023,
    1024, 1152, 1280, 1440, 1680, 1920,
];
export function tierForWidth(width) {
    if (width <= 639)
        return "mobile";
    if (width <= 1023)
        return "tablet";
    return "desktop";
}
export function buildSweepProfile(width) {
    const tier = tierForWidth(width);
    if (tier === "mobile") {
        return {
            ...VIEWPORT_PROFILES["mobile"],
            id: `sweep.${width}`,
            width,
            height: 844,
            canonical: false,
        };
    }
    if (tier === "tablet") {
        return {
            ...VIEWPORT_PROFILES["tablet"],
            id: `sweep.${width}`,
            width,
            height: 1024,
            canonical: false,
        };
    }
    return {
        ...VIEWPORT_PROFILES["desktop"],
        id: `sweep.${width}`,
        width,
        height: 900,
        wide: width >= 1680,
        canonical: false,
    };
}
export function validateTierPartition(ranges) {
    const sorted = [...ranges].sort((a, b) => a.minWidth - b.minWidth);
    if (sorted.length === 0)
        return { ok: false, reason: "No viewport tiers configured." };
    if (sorted[0].minWidth !== 0) {
        return { ok: false, reason: `Tier partition must start at 0px, got ${sorted[0].minWidth}px.` };
    }
    for (let i = 0; i < sorted.length - 1; i++) {
        const cur = sorted[i];
        const next = sorted[i + 1];
        if (cur.maxWidth === null) {
            return { ok: false, reason: `Tier '${cur.tier}' is unbounded before '${next.tier}'.` };
        }
        if (cur.maxWidth + 1 < next.minWidth) {
            return {
                ok: false,
                reason: `Gap between '${cur.tier}' (${cur.maxWidth}px) and '${next.tier}' (${next.minWidth}px).`,
            };
        }
        if (cur.maxWidth + 1 > next.minWidth) {
            return {
                ok: false,
                reason: `Overlap between '${cur.tier}' (${cur.maxWidth}px) and '${next.tier}' (${next.minWidth}px).`,
            };
        }
    }
    const last = sorted[sorted.length - 1];
    if (last.maxWidth !== null) {
        return { ok: false, reason: `Final tier '${last.tier}' must be unbounded (maxWidth: null).` };
    }
    return { ok: true };
}

