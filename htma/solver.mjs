import { evalFluid, parseFitAxis, parseFluid, parseGridCols, parseInsetsRaw, parseOverflowAxis, resolveDimToPx, splitTopLevelComma, wcagContrastRatio, } from "./ir.mjs";
import { BASE_SWEEP_WIDTHS_PX, CANONICAL_PROFILE_IDS, PRIMITIVES, VIEWPORT_PROFILES, buildSweepProfile, makeDiagnostic, } from "./spec.mjs";
import { measureTextLayout, synthesizeWorstCaseText } from "./text-metrics.mjs";
function ruleMatchesViewport(kind, selector, vp, parentWidth, activeState) {
    if (kind === "default" || kind === "style" || kind === "base")
        return true;
    if (kind === "tier")
        return vp.tier === selector;
    if (kind === "qualified-tier") {
        if (selector === "compact-height")
            return vp.compactHeight || vp.height <= 500;
        return vp.id === selector;
    }
    if (kind === "capability") {
        switch (selector) {
            case "coarse":
                return vp.pointer === "coarse";
            case "fine":
                return vp.pointer === "fine";
            case "portrait":
                return vp.orientation === "portrait";
            case "landscape":
                return vp.orientation === "landscape";
            case "compact-height":
                return vp.compactHeight || vp.height <= 500;
            case "wide":
                return vp.wide || vp.width >= 1680;
            default:
                return false;
        }
    }
    if (kind === "parent") {
        const m = selector.match(/^(<=|>=|<|>|==)\s*(\d+(?:\.\d+)?)px$/);
        if (!m)
            return false;
        const op = m[1];
        const thresh = Number(m[2]);
        if (op === "<")
            return parentWidth < thresh;
        if (op === "<=")
            return parentWidth <= thresh;
        if (op === ">")
            return parentWidth > thresh;
        if (op === ">=")
            return parentWidth >= thresh;
        return parentWidth === thresh;
    }
    if (kind === "state") {
        return Object.values(activeState).includes(selector);
    }
    return false;
}
function resolveNodeProps(node, vp, parentWidth, activeState) {
    const winners = new Map();
    const activeTags = new Set();
    for (const r of node.rules) {
        if (!ruleMatchesViewport(r.kind, r.selector, vp, parentWidth, activeState))
            continue;
        if (r.kind !== "default" && r.kind !== "base") {
            activeTags.add(r.kind === "parent" ? `@parent ${r.selector}` : r.kind === "state" ? `@state ${r.selector}` : `@${r.selector}`);
        }
        const prev = winners.get(r.key);
        if (!prev || r.precedence >= prev.precedence) {
            winners.set(r.key, {
                precedence: r.precedence,
                value: r.valueRaw,
                ruleTag: r.selector,
            });
        }
    }
    const props = new Map();
    for (const [k, v] of winners)
        props.set(k, v.value);
    return { props, activeRules: [...activeTags] };
}
function resolveVisibility(raw, activeState) {
    if (!raw || raw === "true")
        return true;
    if (raw === "false")
        return false;
    if (raw.startsWith("state.")) {
        const key = raw.slice(6);
        const val = activeState[key];
        return val === "true" || (val !== "false" && Boolean(val));
    }
    return true;
}
function resolvePad(props, vp, baseFontPx, fontSizePx, edgeFlags) {
    const raw = props.get("pad") ?? "0px";
    const parsed = parseInsetsRaw(raw);
    const ctx = {
        viewportWidth: vp.width,
        viewportHeight: vp.height,
        baseFontPx,
        fontSizePx,
    };
    let top = resolveDimToPx(parsed.top, ctx) ?? 0;
    let right = resolveDimToPx(parsed.right, ctx) ?? 0;
    let bottom = resolveDimToPx(parsed.bottom, ctx) ?? 0;
    let left = resolveDimToPx(parsed.left, ctx) ?? 0;
    if (props.get("safeArea") === "pad") {
        if (edgeFlags.top)
            top = Math.max(top, vp.safeAreaInsets.top);
        if (edgeFlags.bottom)
            bottom = Math.max(bottom, vp.safeAreaInsets.bottom);
        if (edgeFlags.left)
            left = Math.max(left, vp.safeAreaInsets.left);
        if (edgeFlags.right)
            right = Math.max(right, vp.safeAreaInsets.right);
    }
    return { top: Math.round(top), right: Math.round(right), bottom: Math.round(bottom), left: Math.round(left) };
}
function resolveGap(props, vp, baseFontPx) {
    const raw = props.get("gap") ?? "0px";
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    const ctx = { viewportWidth: vp.width, viewportHeight: vp.height, baseFontPx, fontSizePx: baseFontPx };
    const first = resolveDimToPx(parts[0] ?? "0px", ctx) ?? 0;
    const second = parts[1] ? (resolveDimToPx(parts[1], ctx) ?? first) : first;
    return { x: Math.round(second), y: Math.round(first) };
}
function getTypeStyle(props, ir, vp) {
    const styleRef = props.get("style") ?? "";
    const key = styleRef.startsWith("$type.") ? styleRef.slice(6) : "";
    const tok = ir.tokens.typeStyles.get(key) ?? {
        size: "15px",
        weight: 400,
        line: 1.4,
        font: "Inter",
    };
    const fluid = parseFluid(tok.size);
    const fontSizePx = fluid
        ? evalFluid(fluid, vp.width)
        : (resolveDimToPx(tok.size, {
            viewportWidth: vp.width,
            viewportHeight: vp.height,
            baseFontPx: ir.tokens.baseFontPx,
            fontSizePx: ir.tokens.baseFontPx,
        }) ?? 15);
    return { ...tok, fontSizePx };
}
function distributeLargestRemainder(total, weights) {
    const sumW = weights.reduce((a, b) => a + b, 0);
    if (sumW <= 0)
        return weights.map(() => 0);
    const exact = weights.map((w) => (total * w) / sumW);
    const floored = exact.map((v) => Math.floor(v));
    let remainder = Math.round(total - floored.reduce((a, b) => a + b, 0));
    const indices = exact
        .map((v, i) => ({ i, frac: v - floored[i] }))
        .sort((a, b) => b.frac - a.frac || a.i - b.i);
    for (let k = 0; k < indices.length && remainder > 0; k++) {
        floored[indices[k].i] += 1;
        remainder--;
    }
    return floored;
}
function waterFillAllocate(available, specs) {
    const out = new Array(specs.length).fill(0);
    const unlocked = [];
    let remaining = available;
    for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        if (s.fixedOrHug !== null) {
            out[i] = Math.max(s.min, Math.min(s.max, s.fixedOrHug));
            remaining -= out[i];
        }
        else {
            unlocked.push(i);
        }
    }
    for (let iter = 0; iter < specs.length + 1 && unlocked.length > 0; iter++) {
        const sumW = unlocked.reduce((acc, idx) => acc + Math.max(0.0001, specs[idx].fillWeight), 0);
        let lockedAny = false;
        const stillUnlocked = [];
        for (const idx of unlocked) {
            const s = specs[idx];
            const share = (Math.max(0, remaining) * Math.max(0.0001, s.fillWeight)) / sumW;
            if (share < s.min) {
                out[idx] = s.min;
                remaining -= s.min;
                lockedAny = true;
            }
            else if (share > s.max) {
                out[idx] = s.max;
                remaining -= s.max;
                lockedAny = true;
            }
            else {
                out[idx] = share;
                stillUnlocked.push(idx);
            }
        }
        unlocked.length = 0;
        unlocked.push(...stillUnlocked);
        if (!lockedAny)
            break;
    }
    if (unlocked.length > 0) {
        const rounded = distributeLargestRemainder(Math.max(0, remaining), unlocked.map((i) => Math.max(0.0001, specs[i].fillWeight)));
        unlocked.forEach((idx, k) => {
            out[idx] = rounded[k];
        });
    }
    return out.map((v) => Math.round(v));
}
function collectTransparentChildren(node) {
    const out = [];
    for (const ch of node.children) {
        if (ch.kind === "repeat") {
            out.push(...collectTransparentChildren(ch));
        }
        else {
            out.push(ch);
        }
    }
    return out;
}
function parseRatio(raw) {
    if (!raw)
        return null;
    const m = raw.match(/ratio\(\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*\)/);
    if (m)
        return [Number(m[1]), Number(m[2])];
    const m2 = raw.match(/^(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/);
    if (m2)
        return [Number(m2[1]), Number(m2[2])];
    return null;
}
function buildActiveStateMap(screen, overrideState) {
    const out = {};
    for (const s of screen.states)
        out[s.name] = s.defaultVariant;
    if (overrideState) {
        for (const s of screen.states) {
            if (s.variants.includes(overrideState))
                out[s.name] = overrideState;
        }
    }
    return out;
}
function collectInjectedSweepWidths(ir) {
    const widths = new Set(BASE_SWEEP_WIDTHS_PX);
    for (const style of ir.tokens.typeStyles.values()) {
        const f = parseFluid(style.size);
        if (f) {
            widths.add(Math.round(f.vpMinPx));
            widths.add(Math.round(f.vpMaxPx));
        }
    }
    for (const screen of ir.screens) {
        for (const n of screen.nodesById.values()) {
            for (const r of n.rules) {
                if (r.kind === "parent") {
                    const m = r.selector.match(/(\d+(?:\.\d+)?)px/);
                    if (m) {
                        const v = Math.round(Number(m[1]));
                        if (v > 320 && v < 1920) {
                            widths.add(v - 1);
                            widths.add(v);
                        }
                    }
                }
            }
        }
    }
    return [...widths].filter((w) => w >= 320 && w <= 1920).sort((a, b) => a - b);
}
function solveSinglePass(node, ctx, allocX, allocY, availW, availH, edgeFlags, effectiveParentWForContainer, forcedW, forcedH) {
    const { ir, vp, activeState } = ctx;
    const { props, activeRules } = resolveNodeProps(node, vp, effectiveParentWForContainer, activeState);
    const visible = resolveVisibility(props.get("visible"), activeState);
    const movedTo = props.get("movedTo")?.replace(/^#/, "") ?? null;
    const fitPair = splitTopLevelComma(props.get("fit") ?? "fill, hug");
    const fitX = parseFitAxis(fitPair[0] ?? "fill");
    const fitY = parseFitAxis(fitPair[1] ?? "hug");
    const ovPair = splitTopLevelComma(props.get("overflow") ?? "error, error");
    const ovX = parseOverflowAxis(ovPair[0] ?? "error");
    const ovY = parseOverflowAxis(ovPair[1] ?? ovPair[0] ?? "error");
    const layer = props.get("layer") ?? "base";
    const layerIdx = Math.max(0, ir.tokens.layers.indexOf(layer));
    const zIndex = layerIdx * 100;
    const scale = props.get("scale");
    const prim = PRIMITIVES[node.kind];
    const fitTrace = [];
    const signalsPublished = {};
    const signalsRead = {};
    if (!visible) {
        if (ctx.emitDiagnostics && prim?.isInteractive && !movedTo) {
            ctx.diagnostics.push(makeDiagnostic("HTMA-E311", `Interactive ${node.kind} #${node.nodeId} is hidden on ${vp.id} without declaring 'movedTo: #<alternateId>'.`, {
                nodeId: node.nodeId,
                viewports: [vp.id],
                sourceSpan: node.span,
                fixes: [
                    {
                        id: `fix-parity-${node.nodeId}`,
                        title: `Declare alternate location 'movedTo: #overflow_menu' on ${vp.id}`,
                        confidence: "candidate",
                        ops: [{ op: "set_prop", nodeId: node.nodeId, scope: vp.tier, key: "movedTo", value: "#overflow_menu" }],
                    },
                ],
            }));
        }
        const hiddenNode = {
            nodeId: node.nodeId,
            parentId: node.parentId,
            kind: node.kind,
            state: Object.values(activeState)[0] ?? "default",
            visible: false,
            movedTo,
            box: { x: allocX, y: allocY, w: 0, h: 0 },
            innerBox: { x: allocX, y: allocY, w: 0, h: 0 },
            fit: { x: fitX.raw, y: fitY.raw },
            ...(scale ? { scale } : {}),
            overflow: { x: ovX.raw, y: ovY.raw },
            slackPx: { x: 0, y: 0 },
            overflowPx: { x: 0, y: 0 },
            touchTargetOk: null,
            contrastRatio: null,
            layer,
            zIndex,
            activeRules,
            signalsPublished,
            signalsRead,
            fitTrace: [`hidden on ${vp.id}${movedTo ? ` -> movedTo #${movedTo}` : ""}`],
        };
        ctx.resolved.set(node.nodeId, hiddenNode);
        return hiddenNode;
    }
    const typeStyle = getTypeStyle(props, ir, vp);
    const pad = resolvePad(props, vp, ir.tokens.baseFontPx, typeStyle.fontSizePx, edgeFlags);
    const gap = resolveGap(props, vp, ir.tokens.baseFontPx);
    const nodeBg = props.get("bg") ?? ctx.parentBgHex;
    // Resolve min/max bounds
    const dimCtx = {
        viewportWidth: vp.width,
        viewportHeight: vp.height,
        baseFontPx: ir.tokens.baseFontPx,
        fontSizePx: typeStyle.fontSizePx,
        parentInner: availW,
    };
    const explicitMin = props.get("min") ? resolveDimToPx(props.get("min"), dimCtx) : null;
    const explicitMax = props.get("max") ? resolveDimToPx(props.get("max"), dimCtx) : null;
    // Determine outer width
    let outerW = forcedW ?? availW;
    if (forcedW === undefined) {
        if (fitX.mode === "fixed" && fitX.fixedRaw) {
            outerW = resolveDimToPx(fitX.fixedRaw, dimCtx) ?? availW;
            fitTrace.push(`x=fixed(${outerW}px)`);
        }
        else if (fitX.mode === "viewport" && fitX.fixedRaw) {
            outerW = resolveDimToPx(fitX.fixedRaw, dimCtx) ?? vp.width;
            fitTrace.push(`x=vp(${outerW}px)`);
        }
        else if (fitX.mode === "percent" && fitX.fixedRaw) {
            outerW = resolveDimToPx(fitX.fixedRaw, dimCtx) ?? availW;
            fitTrace.push(`x=pct(${outerW}px of ${availW}px)`);
        }
        else if (fitX.mode === "fill") {
            outerW = availW;
            fitTrace.push(`x=fill(${outerW}px of ${availW}px)`);
        }
        else if (fitX.mode === "hug") {
            outerW = availW;
        }
    }
    outerW = Math.round(outerW);
    const innerW = Math.max(0, outerW - pad.left - pad.right);
    // Check unsatisfiable bounds (E305)
    if (ctx.emitDiagnostics && explicitMin !== null && explicitMax !== null && explicitMin > explicitMax) {
        ctx.diagnostics.push(makeDiagnostic("HTMA-E305", `Unsatisfiable bounds on #${node.nodeId}: min (${Math.round(explicitMin)}px) > max (${Math.round(explicitMax)}px).`, { nodeId: node.nodeId, viewports: [vp.id], sourceSpan: node.span }));
    }
    // Check overflow: clip hiding text or interactive nodes (W404)
    if (ctx.emitDiagnostics && (ovX.mode === "clip" || ovY.mode === "clip") && (node.kind === "text" || node.kind === "heading" || prim?.isInteractive)) {
        ctx.diagnostics.push(makeDiagnostic("HTMA-W404", `Node #${node.nodeId} uses 'overflow: clip', which may silently hide text or interactive content on ${vp.id}.`, { nodeId: node.nodeId, viewports: [vp.id], sourceSpan: node.span }));
    }
    // Check safe-area violation (E310)
    if (ctx.emitDiagnostics &&
        (node.kind === "header" || node.kind === "footer" || node.kind === "nav") &&
        props.get("safeArea") !== "pad" &&
        props.get("safeArea") !== "offset" &&
        ((edgeFlags.top && vp.safeAreaInsets.top > 0) || (edgeFlags.bottom && vp.safeAreaInsets.bottom > 0))) {
        ctx.diagnostics.push(makeDiagnostic("HTMA-E310", `Edge-pinned ${node.kind} #${node.nodeId} omits 'safeArea: pad' on ${vp.id} (safe insets T:${vp.safeAreaInsets.top}px B:${vp.safeAreaInsets.bottom}px).`, {
            nodeId: node.nodeId,
            viewports: [vp.id],
            sourceSpan: node.span,
            fixes: [
                {
                    id: `fix-safe-area-${node.nodeId}`,
                    title: `Add 'safeArea: pad' to #${node.nodeId}`,
                    confidence: "exact",
                    ops: [{ op: "set_prop", nodeId: node.nodeId, scope: "base", key: "safeArea", value: "pad" }],
                },
            ],
        }));
    }
    let outerH = forcedH ?? 0;
    let overflowX = 0;
    let overflowY = 0;
    let wrapLines;
    let truncated = false;
    let scrollRatio;
    let gridMeta;
    let splitMeta;
    const effectiveKind = node.kind === "row" && props.get("reflow") === "stack" ? "stack" : node.kind;
    const nextCtx = { ...ctx, parentBgHex: nodeBg };
    // Leaf content solving
    if (effectiveKind === "text" || effectiveKind === "heading") {
        const sample = props.get("sample")?.replace(/^["']|["']$/g, "") ?? node.inlineArg ?? "";
        const maxChars = props.get("maxChars") ? Number(props.get("maxChars")) : sample.length;
        const textVal = ctx.stressMaxChars && maxChars > sample.length
            ? synthesizeWorstCaseText(sample, maxChars)
            : sample;
        const maxLines = ovX.mode === "truncate" ? ovX.maxLines : undefined;
        const measured = measureTextLayout(textVal, fitX.mode === "hug" ? null : innerW, {
            fontFamily: typeStyle.font,
            fontSizePx: typeStyle.fontSizePx,
            fontWeight: typeStyle.weight,
            lineHeight: typeStyle.line,
            numeric: typeStyle.numeric,
            mode: ctx.metricsMode,
            calibrated: ctx.calibratedFonts,
            ...(maxLines !== undefined ? { maxLines } : {}),
        });
        if (fitX.mode === "hug" && forcedW === undefined) {
            outerW = Math.ceil(measured.intrinsicWidthPx) + pad.left + pad.right;
            fitTrace.push(`x=hug(${outerW}px for "${textVal.slice(0, 24)}")`);
        }
        else if (measured.minWordWidthPx > innerW + 0.5 && ovX.mode === "error") {
            overflowX = Math.ceil(measured.minWordWidthPx - innerW);
        }
        else if (measured.intrinsicWidthPx > innerW + 0.5 && ovX.mode === "error") {
            overflowX = Math.ceil(measured.intrinsicWidthPx - innerW);
        }
        wrapLines = measured.lineCount;
        truncated = measured.truncated;
        outerH = forcedH ?? measured.heightPx + pad.top + pad.bottom;
        if (ctx.emitDiagnostics && truncated && textVal.length > 0 && measured.lostChars / textVal.length > 0.2) {
            ctx.diagnostics.push(makeDiagnostic("HTMA-W402", `Text #${node.nodeId} truncates ${measured.lostChars} of ${textVal.length} chars (>20%) on ${vp.id}.`, { nodeId: node.nodeId, viewports: [vp.id], sourceSpan: node.span }));
        }
        if (ctx.emitDiagnostics && node.kind === "text" && innerW > typeStyle.fontSizePx * 0.59 * 75 && textVal.length > 60) {
            ctx.diagnostics.push(makeDiagnostic("HTMA-W402", `Text #${node.nodeId} line width (~${Math.round(innerW / (typeStyle.fontSizePx * 0.59))}ch) exceeds 75ch reading bound on ${vp.id}.`, { nodeId: node.nodeId, viewports: [vp.id], sourceSpan: node.span }));
        }
        fitTrace.push(`text=${wrapLines}L @ ${typeStyle.fontSizePx.toFixed(1)}px -> h=${outerH}px`);
    }
    else if (node.kind === "media" || node.kind === "surface") {
        if (fitX.mode === "ratio" && fitY.mode === "ratio") {
            if (ctx.emitDiagnostics) {
                ctx.diagnostics.push(makeDiagnostic("HTMA-E302", `Node #${node.nodeId} sets both axes to 'ratio'. Only one axis may be ratio.`, {
                    nodeId: node.nodeId,
                    viewports: [vp.id],
                    sourceSpan: node.span,
                }));
            }
        }
        const ratio = parseRatio(fitY.raw) ?? parseRatio(props.get("ratio"));
        if (forcedH !== undefined) {
            outerH = forcedH;
        }
        else if (ratio && ratio[0] > 0) {
            let rh = Math.round((outerW * ratio[1]) / ratio[0]);
            if (explicitMin !== null)
                rh = Math.max(rh, Math.round(explicitMin));
            if (explicitMax !== null)
                rh = Math.min(rh, Math.round(explicitMax));
            outerH = rh;
            fitTrace.push(`y=ratio(${ratio[0]}:${ratio[1]}) of ${outerW}px -> ${outerH}px`);
        }
        else {
            outerH = Math.round(explicitMin ?? 160);
        }
    }
    else if (node.kind === "button" || node.kind === "link" || node.kind === "input" || node.kind === "select" || node.kind === "toggle") {
        if (fitX.mode === "fixed" && fitX.fixedRaw)
            outerW = Math.round(resolveDimToPx(fitX.fixedRaw, dimCtx) ?? outerW);
        if (fitY.mode === "fixed" && fitY.fixedRaw)
            outerH = Math.round(resolveDimToPx(fitY.fixedRaw, dimCtx) ?? 44);
        else if (forcedH === undefined)
            outerH = Math.max(44, pad.top + pad.bottom + 20);
    }
    else if (node.kind === "split") {
        const mode = props.get("mode") ?? (vp.tier === "desktop" ? "docked" : vp.tier === "tablet" ? "rail" : "drawer");
        splitMeta = { mode };
        if (fitY.mode === "viewport" && fitY.fixedRaw) {
            outerH = Math.round(resolveDimToPx(fitY.fixedRaw, dimCtx) ?? vp.height);
        }
        else if (forcedH === undefined) {
            outerH = availH;
        }
        const primaryRef = props.get("primary")?.replace(/^#/, "");
        const secondaryRef = props.get("secondary")?.replace(/^#/, "");
        const primaryNode = node.children.find((c) => c.nodeId === primaryRef) ?? node.children[0];
        const secondaryNode = node.children.find((c) => c.nodeId === secondaryRef) ?? node.children[1];
        let primaryW = 0;
        if (primaryNode) {
            if (mode === "drawer") {
                // Drawer does not consume horizontal shell space
                solveSinglePass(primaryNode, nextCtx, allocX, allocY, outerW, outerH, { top: true, bottom: true, left: true, right: false }, outerW);
                primaryW = 0;
            }
            else {
                const pSizeRaw = props.get("primarySize");
                primaryW = pSizeRaw ? Math.round(resolveDimToPx(pSizeRaw, dimCtx) ?? 260) : 260;
                solveSinglePass(primaryNode, nextCtx, allocX, allocY, primaryW, outerH, { top: true, bottom: true, left: true, right: false }, outerW, primaryW, outerH);
            }
            if (primaryNode.shares["width"]) {
                signalsPublished["primary.width"] = primaryW;
            }
        }
        if (secondaryNode) {
            const secW = Math.max(0, outerW - primaryW);
            solveSinglePass(secondaryNode, nextCtx, allocX + primaryW, allocY, secW, outerH, { top: edgeFlags.top, bottom: edgeFlags.bottom, left: primaryW === 0, right: true }, outerW, secW, outerH);
        }
        fitTrace.push(`split(mode=${mode}, primaryW=${primaryW}px, secondaryW=${outerW - primaryW}px)`);
    }
    else if (effectiveKind === "row") {
        const children = collectTransparentChildren(node);
        const visibleCount = children.filter((ch) => {
            const cProps = resolveNodeProps(ch, vp, innerW, activeState).props;
            return resolveVisibility(cProps.get("visible"), activeState);
        }).length;
        const gapTotal = Math.max(0, visibleCount - 1) * gap.x;
        const availForChildren = Math.max(0, innerW - gapTotal);
        // Measure fixed & hug children first
        const specs = [];
        const childFixedH = [];
        let fixedOrHugSum = 0;
        for (const ch of children) {
            const cProps = resolveNodeProps(ch, vp, innerW, activeState).props;
            const cVis = resolveVisibility(cProps.get("visible"), activeState);
            if (!cVis) {
                specs.push({ fixedOrHug: 0, fillWeight: 0, min: 0, max: 0 });
                childFixedH.push(0);
                continue;
            }
            const cFit = splitTopLevelComma(cProps.get("fit") ?? "hug, hug");
            const cFitX = parseFitAxis(cFit[0] ?? "hug");
            const cFitY = parseFitAxis(cFit[1] ?? "hug");
            const cDimCtx = { ...dimCtx, parentInner: innerW };
            const cMin = cFitX.minRaw ? (resolveDimToPx(cFitX.minRaw, cDimCtx) ?? 0) : 0;
            const cMax = cFitX.maxRaw ? (resolveDimToPx(cFitX.maxRaw, cDimCtx) ?? Infinity) : Infinity;
            if (cFitX.mode === "fixed" && cFitX.fixedRaw) {
                const w = Math.round(resolveDimToPx(cFitX.fixedRaw, cDimCtx) ?? 44);
                specs.push({ fixedOrHug: w, fillWeight: 0, min: w, max: w });
                fixedOrHugSum += w;
            }
            else if (cFitX.mode === "fill") {
                specs.push({ fixedOrHug: null, fillWeight: cFitX.weight, min: cMin, max: cMax });
            }
            else {
                // Measure intrinsic hug width
                const probe = solveSinglePass(ch, { ...nextCtx, emitDiagnostics: false, resolved: new Map() }, 0, 0, availForChildren, availH, { top: false, bottom: false, left: false, right: false }, innerW);
                specs.push({ fixedOrHug: probe.box.w, fillWeight: 0, min: cMin, max: cMax });
                fixedOrHugSum += probe.box.w;
            }
            childFixedH.push(cFitY.mode === "fixed" && cFitY.fixedRaw ? Math.round(resolveDimToPx(cFitY.fixedRaw, cDimCtx) ?? 44) : null);
        }
        if (fitX.mode === "hug" && forcedW === undefined) {
            outerW = Math.min(availW, Math.round(fixedOrHugSum + gapTotal + pad.left + pad.right));
            fitTrace.push(`x=hug(${outerW}px for ${visibleCount} visible children)`);
        }
        const innerWRow = Math.max(0, outerW - pad.left - pad.right);
        const availRowChildren = Math.max(0, innerWRow - gapTotal);
        const allocatedWs = waterFillAllocate(availRowChildren, specs);
        if (fixedOrHugSum > availRowChildren && ovX.mode === "error") {
            overflowX = fixedOrHugSum - availRowChildren;
        }
        let cursorX = allocX + pad.left;
        let maxChildH = 0;
        const interactiveRects = [];
        for (let i = 0; i < children.length; i++) {
            const ch = children[i];
            const w = allocatedWs[i];
            const res = solveSinglePass(ch, nextCtx, cursorX, allocY + pad.top, w, Math.max(0, availH - pad.top - pad.bottom), { top: false, bottom: false, left: false, right: false }, innerW, resVisibleWidth(ch, vp, innerW, activeState, w), childFixedH[i] ?? undefined);
            if (res.visible) {
                cursorX += res.box.w + gap.x;
                maxChildH = Math.max(maxChildH, res.box.h);
                if (PRIMITIVES[ch.kind]?.isInteractive) {
                    interactiveRects.push({ id: res.nodeId, rect: res.box });
                }
            }
        }
        // Check tight touch spacing (W408)
        if (ctx.emitDiagnostics && vp.pointer === "coarse" && interactiveRects.length > 1 && gap.x < 8) {
            ctx.diagnostics.push(makeDiagnostic("HTMA-W408", `Adjacent interactive controls in row #${node.nodeId} have ${gap.x}px gap on coarse profile ${vp.id} (recommended >= 8px).`, {
                nodeId: node.nodeId,
                viewports: [vp.id],
                sourceSpan: node.span,
                fixes: [
                    {
                        id: `fix-touch-gap-${node.nodeId}`,
                        title: `Increase gap on #${node.nodeId} to 8px for coarse touch safety`,
                        confidence: "exact",
                        ops: [{ op: "set_prop", nodeId: node.nodeId, scope: "base", key: "gap", value: "8px" }],
                    },
                ],
            }));
        }
        outerH = forcedH ?? maxChildH + pad.top + pad.bottom;
        fitTrace.push(`row(${children.length} children, gap=${gap.x}px, h=${outerH}px)`);
    }
    else if (node.kind === "grid") {
        const items = collectTransparentChildren(node);
        const colsSpec = parseGridCols(props.get("cols") ?? "1");
        let cols = 1;
        let trackWidths = [];
        let minTrackPx = 0;
        if (colsSpec.mode === "fixed-count") {
            cols = colsSpec.count ?? 1;
            const trackAvail = Math.max(0, innerW - Math.max(0, cols - 1) * gap.x);
            trackWidths = distributeLargestRemainder(trackAvail, new Array(cols).fill(1));
        }
        else if (colsSpec.mode === "auto-fit") {
            minTrackPx = Math.round(resolveDimToPx(colsSpec.minRaw ?? "240px", dimCtx) ?? 240);
            const maxCols = Math.max(1, Math.floor((innerW + gap.x) / (minTrackPx + gap.x)));
            // CSS Grid `auto-fit` collapses empty tracks when itemCount < trackCount!
            cols = items.length > 0 && items.length < maxCols ? items.length : maxCols;
            const trackAvail = Math.max(0, innerW - Math.max(0, cols - 1) * gap.x);
            trackWidths = distributeLargestRemainder(trackAvail, new Array(cols).fill(1));
        }
        else if (colsSpec.tracks) {
            cols = colsSpec.tracks.length;
            const specs = colsSpec.tracks.map((t) => t.endsWith("fr")
                ? { fixedOrHug: null, fillWeight: parseFloat(t) || 1, min: 0, max: Infinity }
                : { fixedOrHug: Math.round(resolveDimToPx(t, dimCtx) ?? 100), fillWeight: 0, min: 0, max: Infinity });
            trackWidths = waterFillAllocate(Math.max(0, innerW - Math.max(0, cols - 1) * gap.x), specs);
        }
        const rowCounts = [];
        let cursorY = allocY + pad.top;
        for (let idx = 0; idx < items.length; idx += cols) {
            const rowSlice = items.slice(idx, idx + cols);
            rowCounts.push(rowSlice.length);
            let cursorX = allocX + pad.left;
            let rowH = 0;
            for (let c = 0; c < rowSlice.length; c++) {
                const ch = rowSlice[c];
                const tw = trackWidths[c] ?? trackWidths[0] ?? innerW;
                const res = solveSinglePass(ch, nextCtx, cursorX, cursorY, tw, availH, { top: false, bottom: false, left: false, right: false }, tw, tw);
                rowH = Math.max(rowH, res.box.h);
                cursorX += tw + gap.x;
            }
            cursorY += rowH + (idx + cols < items.length ? gap.y : 0);
        }
        gridMeta = {
            columns: cols,
            trackWidths,
            itemCount: items.length,
            rows: rowCounts,
            minTrackPx,
            gapPx: gap.x,
            availablePx: innerW,
        };
        // Check orphan grid row (HTMA-W406) with exact repair patch candidate!
        if (ctx.emitDiagnostics &&
            rowCounts.length > 1 &&
            cols > 1 &&
            rowCounts[rowCounts.length - 1] < cols &&
            items.length > cols) {
            const lastRow = rowCounts[rowCounts.length - 1];
            let fixMin = null;
            if (colsSpec.mode === "auto-fit") {
                // Search smallest integer minTrackPx yielding a divisor of itemCount at this viewport width
                for (let cand = minTrackPx + 5; cand <= innerW; cand += 5) {
                    const candCols = Math.max(1, Math.floor((innerW + gap.x) / (cand + gap.x)));
                    if (candCols < cols && items.length % candCols === 0) {
                        fixMin = cand;
                        break;
                    }
                }
            }
            const fixes = fixMin !== null
                ? [
                    {
                        id: `fix-balance-${node.nodeId}-min-${fixMin}`,
                        title: `Raise auto-fit minimum track width from ${minTrackPx}px to ${fixMin}px for balanced rows`,
                        confidence: "exact",
                        sideEffects: [
                            `${vp.id} #${node.nodeId} shifts from ${cols} cols (${trackWidths[0]}px) to ${Math.max(1, Math.floor((innerW + gap.x) / (fixMin + gap.x)))} cols`,
                        ],
                        ops: [
                            {
                                op: "set_prop",
                                nodeId: node.nodeId,
                                scope: "base",
                                key: "cols",
                                value: `auto-fit(min: ${fixMin}px, max: ${colsSpec.maxRaw ?? "1fr"})`,
                            },
                        ],
                    },
                ]
                : undefined;
            ctx.diagnostics.push(makeDiagnostic("HTMA-W406", `Grid #${node.nodeId} renders ${items.length} items across ${cols} columns on ${vp.id} (${innerW}px inner width), leaving an imbalanced final row (${rowCounts.join("+")}).`, {
                nodeId: node.nodeId,
                viewports: [vp.id],
                sourceSpan: node.span,
                math: {
                    availablePx: innerW,
                    gapPx: gap.x,
                    minTrackPx,
                    resolvedColumns: cols,
                    itemCount: items.length,
                    resolvedTrackWidthsPx: trackWidths,
                    rows: rowCounts,
                    orphanItems: lastRow,
                },
                impactedNodes: [node.nodeId, ...items.map((i) => i.nodeId)],
                ...(fixes ? { fixes } : {}),
            }));
        }
        outerH = forcedH ?? Math.max(0, cursorY - allocY + pad.bottom);
        fitTrace.push(`grid(${cols}c Ã— ${trackWidths[0] ?? 0}px, rows=${rowCounts.join("+")})`);
    }
    else if (node.kind === "scroll") {
        const axis = props.get("axis") ?? "y";
        if (forcedH === undefined && fitY.mode === "hug" && (axis === "y" || axis === "both")) {
            if (ctx.emitDiagnostics) {
                ctx.diagnostics.push(makeDiagnostic("HTMA-E304", `Scroll container #${node.nodeId} has unbounded 'hug' height on scroll axis '${axis}'.`, {
                    nodeId: node.nodeId,
                    viewports: [vp.id],
                    sourceSpan: node.span,
                    fixes: [
                        {
                            id: `fix-scroll-fit-${node.nodeId}`,
                            title: `Bound scroll container #${node.nodeId} height with 'fit: fill, fill'`,
                            confidence: "exact",
                            ops: [{ op: "set_prop", nodeId: node.nodeId, scope: "base", key: "fit", value: "fill, fill" }],
                        },
                    ],
                }));
            }
        }
        outerH = forcedH ?? availH;
        let cursorY = allocY + pad.top;
        let contentH = 0;
        for (let i = 0; i < node.children.length; i++) {
            const ch = node.children[i];
            const res = solveSinglePass(ch, nextCtx, allocX + pad.left, cursorY, innerW, outerH, { top: i === 0 && edgeFlags.top, bottom: i === node.children.length - 1 && edgeFlags.bottom, left: edgeFlags.left, right: edgeFlags.right }, innerW, innerW);
            cursorY += res.box.h + gap.y;
            contentH += res.box.h;
        }
        const visH = Math.max(1, outerH - pad.top - pad.bottom);
        if (contentH > visH) {
            scrollRatio = { y: Number((contentH / visH).toFixed(2)) };
            // On Windows/desktop fine-pointer browsers, active vertical overflow reserves a ~15px classic scrollbar gutter.
            if (vp.pointer === "fine" && (axis === "y" || axis === "both")) {
                const gutterPx = 15;
                const adjW = Math.max(0, innerW - gutterPx);
                let adjY = allocY + pad.top;
                for (let i = 0; i < node.children.length; i++) {
                    const ch = node.children[i];
                    const res2 = solveSinglePass(ch, nextCtx, allocX + pad.left, adjY, adjW, outerH, { top: i === 0 && edgeFlags.top, bottom: i === node.children.length - 1 && edgeFlags.bottom, left: edgeFlags.left, right: edgeFlags.right }, adjW, adjW);
                    adjY += res2.box.h + gap.y;
                }
            }
        }
        fitTrace.push(`scroll(${axis}, visible=${visH}px, content=${contentH}px)`);
    }
    else if (node.kind === "overlay") {
        let maxH = 0;
        const interactiveRects = [];
        for (const ch of node.children) {
            const res = solveSinglePass(ch, nextCtx, allocX + pad.left, allocY + pad.top, innerW, availH, edgeFlags, innerW);
            maxH = Math.max(maxH, res.box.h);
            if (res.visible && PRIMITIVES[ch.kind]?.isInteractive) {
                interactiveRects.push({ id: res.nodeId, layer: res.layer, rect: res.box });
            }
        }
        // Check interactive overlap (E308) on same layer
        if (ctx.emitDiagnostics) {
            for (let i = 0; i < interactiveRects.length; i++) {
                for (let j = i + 1; j < interactiveRects.length; j++) {
                    const a = interactiveRects[i];
                    const b = interactiveRects[j];
                    if (a.layer !== b.layer)
                        continue;
                    const ox = Math.min(a.rect.x + a.rect.w, b.rect.x + b.rect.w) - Math.max(a.rect.x, b.rect.x);
                    const oy = Math.min(a.rect.y + a.rect.h, b.rect.y + b.rect.h) - Math.max(a.rect.y, b.rect.y);
                    if (ox > 0 && oy > 0) {
                        ctx.diagnostics.push(makeDiagnostic("HTMA-E308", `Interactive nodes #${a.id} and #${b.id} overlap (${Math.round(ox)}x${Math.round(oy)}px) on layer '${a.layer}' at ${vp.id}.`, { nodeId: a.id, viewports: [vp.id], impactedNodes: [a.id, b.id] }));
                    }
                }
            }
        }
        outerH = forcedH ?? maxH + pad.top + pad.bottom;
    }
    else {
        // stack / header / nav / main / aside / footer / section / flow / dialog / drawer / repeat
        const children = node.children;
        const gapTotal = Math.max(0, children.length - 1) * gap.y;
        const availForChildren = Math.max(0, (forcedH ?? availH) - pad.top - pad.bottom - gapTotal);
        const hasFillY = children.some((c) => {
            const cf = splitTopLevelComma(resolveNodeProps(c, vp, innerW, activeState).props.get("fit") ?? "fill, hug");
            return parseFitAxis(cf[1] ?? "hug").mode === "fill";
        });
        // Two-pass vertical allocation if parent has definite height or any fill child
        if (hasFillY && (forcedH !== undefined || fitY.mode === "fill" || fitY.mode === "viewport")) {
            outerH = forcedH ?? availH;
            const specs = [];
            for (let i = 0; i < children.length; i++) {
                const ch = children[i];
                const cp = resolveNodeProps(ch, vp, innerW, activeState).props;
                const cVis = resolveVisibility(cp.get("visible"), activeState);
                if (!cVis) {
                    specs.push({ fixedOrHug: 0, fillWeight: 0, min: 0, max: 0 });
                    continue;
                }
                const cf = splitTopLevelComma(cp.get("fit") ?? "fill, hug");
                const cFitY = parseFitAxis(cf[1] ?? "hug");
                if (cFitY.mode === "fill") {
                    specs.push({ fixedOrHug: null, fillWeight: cFitY.weight, min: 0, max: Infinity });
                }
                else {
                    const probe = solveSinglePass(ch, { ...nextCtx, emitDiagnostics: false, resolved: new Map() }, allocX + pad.left, allocY + pad.top, innerW, availForChildren, { top: i === 0 && edgeFlags.top, bottom: i === children.length - 1 && edgeFlags.bottom, left: edgeFlags.left, right: edgeFlags.right }, innerW, innerW);
                    specs.push({ fixedOrHug: probe.box.h, fillWeight: 0, min: 0, max: Infinity });
                }
            }
            const allocatedHs = waterFillAllocate(availForChildren, specs);
            let cursorY = allocY + pad.top;
            for (let i = 0; i < children.length; i++) {
                const ch = children[i];
                const res = solveSinglePass(ch, nextCtx, allocX + pad.left, cursorY, innerW, allocatedHs[i], { top: i === 0 && edgeFlags.top, bottom: i === children.length - 1 && edgeFlags.bottom, left: edgeFlags.left, right: edgeFlags.right }, innerW, innerW, allocatedHs[i]);
                if (res.visible)
                    cursorY += res.box.h + (i < children.length - 1 ? gap.y : 0);
            }
        }
        else {
            const cursorY_unused = 0;
            void cursorY_unused;
            let cursorY = allocY + pad.top;
            for (let i = 0; i < children.length; i++) {
                const ch = children[i];
                const cFitXRaw = splitTopLevelComma(resolveNodeProps(ch, vp, innerW, activeState).props.get("fit") ?? "fill, hug")[0] ?? "fill";
                const cIsHugX = parseFitAxis(cFitXRaw).mode === "hug";
                const res = solveSinglePass(ch, nextCtx, allocX + pad.left, cursorY, innerW, Math.max(0, availH - (cursorY - allocY)), { top: i === 0 && edgeFlags.top, bottom: i === children.length - 1 && edgeFlags.bottom, left: edgeFlags.left, right: edgeFlags.right }, innerW, cIsHugX ? undefined : innerW);
                if (res.visible)
                    cursorY += res.box.h + (i < children.length - 1 ? gap.y : 0);
                if (res.box.w > innerW + 0.5 && ovX.mode === "error") {
                    overflowX = Math.max(overflowX, res.box.w - innerW);
                }
            }
            outerH = forcedH ?? Math.max(0, cursorY - allocY + pad.bottom);
        }
        fitTrace.push(`${node.kind}(${children.length} children, in=${innerW}px, h=${outerH}px)`);
    }
    // Publish declared shares
    if ("height" in node.shares)
        signalsPublished["height"] = outerH;
    if ("width" in node.shares)
        signalsPublished["width"] = outerW;
    if ("mode" in node.shares && splitMeta)
        signalsPublished["mode"] = splitMeta.mode;
    for (const [alias, ref] of Object.entries(node.reads)) {
        const dot = ref.indexOf(".");
        if (dot !== -1) {
            const pubId = ref.slice(0, dot);
            const metric = ref.slice(dot + 1);
            const pubNode = ctx.resolved.get(pubId);
            if (pubNode && pubNode.signalsPublished[metric] !== undefined) {
                signalsRead[alias] = pubNode.signalsPublished[metric];
            }
        }
    }
    // Touch target check (E303)
    let touchTargetOk = null;
    if (prim?.isInteractive) {
        const minT = vp.minTouchTargetPx;
        touchTargetOk = outerW >= minT && outerH >= minT;
        if (ctx.emitDiagnostics && !touchTargetOk) {
            ctx.diagnostics.push(makeDiagnostic("HTMA-E303", `Interactive ${node.kind} #${node.nodeId} is ${outerW}x${outerH}px on ${vp.id} (${vp.pointer} pointer), below minimum ${minT}x${minT}px.`, {
                nodeId: node.nodeId,
                viewports: [vp.id],
                sourceSpan: node.span,
                math: { widthPx: outerW, heightPx: outerH, minTouchTargetPx: minT, pointer: vp.pointer },
                fixes: [
                    {
                        id: `fix-touch-${node.nodeId}`,
                        title: `Enforce fixed(${minT}px) minimum touch size on #${node.nodeId}`,
                        confidence: "exact",
                        ops: [
                            {
                                op: "set_prop",
                                nodeId: node.nodeId,
                                scope: vp.pointer === "coarse" ? "coarse" : "base",
                                key: "fit",
                                value: `fixed(${Math.max(outerW, minT)}px), fixed(${Math.max(outerH, minT)}px)`,
                            },
                        ],
                    },
                ],
            }));
        }
    }
    // Contrast check (E312 / W403)
    let contrastRatio = null;
    const fg = props.get("color");
    if (fg && ctx.parentBgHex && (node.kind === "text" || node.kind === "heading")) {
        const ratio = wcagContrastRatio(fg, nodeBg);
        if (ratio !== null) {
            contrastRatio = Number(ratio.toFixed(2));
            const isLarge = typeStyle.fontSizePx >= 24 || (typeStyle.fontSizePx >= 18.66 && typeStyle.weight >= 700);
            const minAA = isLarge ? 3.0 : 4.5;
            if (ctx.emitDiagnostics && ratio < minAA) {
                const bgLum = wcagContrastRatio("#0F172A", nodeBg) ?? 0;
                const suggested = bgLum >= 4.5 ? "#0F172A" : "#F8FAFC";
                ctx.diagnostics.push(makeDiagnostic("HTMA-E312", `Text #${node.nodeId} contrast ratio ${contrastRatio}:1 (${fg} on ${nodeBg}) fails WCAG AA (${minAA}:1) on ${vp.id}.`, {
                    nodeId: node.nodeId,
                    viewports: [vp.id],
                    sourceSpan: node.span,
                    math: { ratio: contrastRatio, required: minAA, fg, bg: nodeBg },
                    fixes: [
                        {
                            id: `fix-contrast-${node.nodeId}`,
                            title: `Switch text color to high-contrast ${suggested}`,
                            confidence: "exact",
                            ops: [{ op: "set_prop", nodeId: node.nodeId, scope: "base", key: "color", value: suggested }],
                        },
                    ],
                }));
            }
            else if (ctx.emitDiagnostics && ratio < minAA + 0.3) {
                ctx.diagnostics.push(makeDiagnostic("HTMA-W403", `Text #${node.nodeId} contrast ratio ${contrastRatio}:1 is near WCAG AA threshold (${minAA}:1).`, { nodeId: node.nodeId, viewports: [vp.id], sourceSpan: node.span }));
            }
        }
    }
    // Overflow error (E301)
    if (ctx.emitDiagnostics && overflowX > 0 && ovX.mode === "error") {
        ctx.diagnostics.push(makeDiagnostic("HTMA-E301", `Horizontal overflow of ${Math.round(overflowX)}px on #${node.nodeId} at ${vp.id} (${vp.width}x${vp.height}).`, {
            nodeId: node.nodeId,
            viewports: [vp.id],
            sourceSpan: node.span,
            math: { overflowXPx: Math.round(overflowX), availablePx: innerW },
            fixes: [
                {
                    id: `fix-overflow-wrap-${node.nodeId}`,
                    title: `Allow wrapping/reflow on #${node.nodeId}`,
                    confidence: "candidate",
                    ops: [{ op: "set_prop", nodeId: node.nodeId, scope: "base", key: "overflow", value: "wrap, error" }],
                },
            ],
        }));
    }
    if (ctx.emitDiagnostics && overflowY > 0 && ovY.mode === "error") {
        ctx.diagnostics.push(makeDiagnostic("HTMA-E301", `Vertical overflow of ${Math.round(overflowY)}px on #${node.nodeId} at ${vp.id}.`, { nodeId: node.nodeId, viewports: [vp.id], sourceSpan: node.span }));
    }
    const slackX = Math.max(0, Math.round(availW - outerW));
    const slackY = forcedH !== undefined ? Math.max(0, Math.round(forcedH - outerH)) : 0;
    const resolvedNode = {
        nodeId: node.nodeId,
        parentId: node.parentId,
        kind: node.kind,
        state: Object.values(activeState)[0] ?? "default",
        visible: true,
        movedTo: null,
        box: { x: Math.round(allocX), y: Math.round(allocY), w: outerW, h: outerH },
        innerBox: {
            x: Math.round(allocX + pad.left),
            y: Math.round(allocY + pad.top),
            w: Math.max(0, outerW - pad.left - pad.right),
            h: Math.max(0, outerH - pad.top - pad.bottom),
        },
        fit: { x: fitX.raw, y: fitY.raw },
        ...(scale ? { scale } : {}),
        overflow: { x: ovX.raw, y: ovY.raw },
        slackPx: { x: slackX, y: slackY },
        overflowPx: { x: Math.round(overflowX), y: Math.round(overflowY) },
        ...(scrollRatio ? { scrollRatio } : {}),
        ...(wrapLines !== undefined ? { wrapLines } : {}),
        ...(truncated ? { truncated } : {}),
        ...(node.kind === "text" || node.kind === "heading"
            ? { fontSizePx: Number(typeStyle.fontSizePx.toFixed(1)) }
            : {}),
        touchTargetOk,
        contrastRatio,
        layer,
        zIndex,
        activeRules,
        signalsPublished,
        signalsRead,
        fitTrace,
        ...(gridMeta ? { gridMeta } : {}),
        ...(splitMeta ? { splitMeta } : {}),
        padResolved: pad,
    };
    ctx.resolved.set(node.nodeId, resolvedNode);
    return resolvedNode;
}
function resVisibleWidth(node, vp, parentW, activeState, allocatedW) {
    const cp = resolveNodeProps(node, vp, parentW, activeState).props;
    return resolveVisibility(cp.get("visible"), activeState) ? allocatedW : 0;
}
export function solveScreen(ir, screenIndex = 0, options = {}) {
    const t0 = performance.now();
    const screen = ir.screens[screenIndex];
    if (!screen) {
        throw new Error("HTMA-E102: Module does not contain a screen declaration.");
    }
    const metricsMode = options.metricsMode ?? "bundled-default";
    const activeState = buildActiveStateMap(screen, options.stateName);
    const allDiagnostics = [...ir.diagnostics];
    const nodesByViewport = {};
    const profilesOut = {};
    const stressNotes = [];
    const profileIds = options.includeExtendedProfiles
        ? Object.keys(VIEWPORT_PROFILES)
        : [...CANONICAL_PROFILE_IDS, "mobile.land", "tablet.land", "desktop.wide"];
    for (const pid of profileIds) {
        const vp = VIEWPORT_PROFILES[pid];
        if (!vp)
            continue;
        profilesOut[pid] = {
            tier: vp.tier,
            width: vp.width,
            height: vp.height,
            orientation: vp.orientation,
            pointer: vp.pointer,
            hover: vp.hover,
            safeAreaInsets: vp.safeAreaInsets,
            minTouchTargetPx: vp.minTouchTargetPx,
        };
        const resolved = new Map();
        const ctx = {
            ir,
            vp,
            activeState,
            metricsMode,
            calibratedFonts: options.calibratedFonts,
            stressMaxChars: Boolean(options.stressMaxChars),
            resolved,
            diagnostics: allDiagnostics,
            emitDiagnostics: true,
            parentBgHex: ir.tokens.flat.get("color.bg") ?? "#0F172A",
        };
        let cursorY = 0;
        for (const root of screen.rootNodes) {
            const r = solveSinglePass(root, ctx, 0, cursorY, vp.width, vp.height, { top: true, bottom: true, left: true, right: true }, vp.width);
            cursorY += r.box.h;
        }
        const obj = {};
        for (const [k, v] of resolved)
            obj[k] = v;
        nodesByViewport[pid] = obj;
    }
    // Sweep widths (anti-blind-spot check)
    const sweepWidthsPx = options.includeSweep === false ? [] : collectInjectedSweepWidths(ir);
    for (const w of sweepWidthsPx) {
        const vp = buildSweepProfile(w);
        const resolved = new Map();
        const ctx = {
            ir,
            vp,
            activeState,
            metricsMode,
            calibratedFonts: options.calibratedFonts,
            stressMaxChars: Boolean(options.stressMaxChars),
            resolved,
            diagnostics: allDiagnostics,
            emitDiagnostics: true,
            parentBgHex: ir.tokens.flat.get("color.bg") ?? "#0F172A",
        };
        for (const root of screen.rootNodes) {
            solveSinglePass(root, ctx, 0, 0, vp.width, vp.height, { top: true, bottom: true, left: true, right: true }, vp.width);
        }
    }
    // Deduplicate diagnostics by (code, nodeId, message-family) merging viewports!
    const dedup = new Map();
    for (const d of allDiagnostics) {
        const key = `${d.code}|${d.nodeId ?? ""}|${d.severity}|${d.name}`;
        const existing = dedup.get(key);
        if (existing) {
            for (const v of d.viewports) {
                if (!existing.viewports.includes(v))
                    existing.viewports.push(v);
            }
        }
        else {
            dedup.set(key, { ...d, viewports: [...d.viewports] });
        }
    }
    const mergedDiagnostics = [...dedup.values()];
    // Run maxChars stress comparison on mobile (non-blocking info summary)
    const mobileNodes = nodesByViewport["mobile"] ?? {};
    const stressResolved = new Map();
    const stressCtx = {
        ir,
        vp: VIEWPORT_PROFILES["mobile"],
        activeState,
        metricsMode,
        calibratedFonts: options.calibratedFonts,
        stressMaxChars: true,
        resolved: stressResolved,
        diagnostics: [],
        emitDiagnostics: false,
        parentBgHex: ir.tokens.flat.get("color.bg") ?? "#0F172A",
    };
    for (const root of screen.rootNodes) {
        solveSinglePass(root, stressCtx, 0, 0, 390, 844, { top: true, bottom: true, left: true, right: true }, 390);
    }
    for (const [id, stNode] of stressResolved) {
        const baseNode = mobileNodes[id];
        if (!baseNode || !stNode.visible || !baseNode.visible)
            continue;
        if ((stNode.wrapLines ?? 1) > (baseNode.wrapLines ?? 1)) {
            stressNotes.push(`#${id} (M,maxChars): wraps ${baseNode.wrapLines ?? 1}L -> ${stNode.wrapLines}L (h ${baseNode.box.h}px -> ${stNode.box.h}px)`);
        }
        else if (stNode.kind === "header" && stNode.box.h !== baseNode.box.h) {
            stressNotes.push(`#${id} (M,maxChars): h ${baseNode.box.h}px -> ${stNode.box.h}px (+${stNode.box.h - baseNode.box.h}px)`);
        }
    }
    // Inverted viewportsByNode index
    const viewportsByNode = {};
    for (const nodeId of screen.nodesById.keys()) {
        const metrics = {};
        const deltas = {};
        for (const pid of CANONICAL_PROFILE_IDS) {
            const rn = nodesByViewport[pid]?.[nodeId];
            if (!rn)
                continue;
            metrics[pid] = {
                w: rn.box.w,
                h: rn.box.h,
                visible: rn.visible,
                overflowPx: rn.overflowPx,
                ...(rn.wrapLines !== undefined ? { wrapLines: rn.wrapLines } : {}),
                ...(rn.activeRules[0] ? { activeRule: rn.activeRules[0] } : {}),
            };
            deltas[pid] = { w: rn.box.w, h: rn.box.h, visible: rn.visible };
        }
        viewportsByNode[nodeId] = { deltas, metrics };
    }
    const errorCount = mergedDiagnostics.filter((d) => d.severity === "error").length;
    const warningCount = mergedDiagnostics.filter((d) => d.severity === "warning").length;
    const overflowFree = !mergedDiagnostics.some((d) => d.code === "HTMA-E301");
    const solveDurationMs = Number((performance.now() - t0).toFixed(2));
    return {
        manifestVersion: "0.1.0",
        module: ir.module,
        screen: screen.name,
        astHash: ir.astHash,
        generatedAt: new Date().toISOString(),
        fontMetricsSource: metricsMode === "calibrated-browser"
            ? "calibrated-browser"
            : metricsMode === "conservative" || metricsMode === "i18n-expand"
                ? "conservative"
                : "bundled-default",
        profiles: profilesOut,
        sweepWidthsPx,
        states: screen.states.length > 0 ? screen.states.map((s) => `${s.name}=${s.defaultVariant}`) : ["default"],
        nodesByViewport,
        viewportsByNode,
        stressNotes,
        diagnostics: mergedDiagnostics,
        summary: {
            errorCount,
            warningCount,
            nodeCount: screen.nodesById.size,
            overflowFree,
            solveDurationMs,
        },
    };
}
function fmtCompactBox(n) {
    if (!n)
        return "-";
    if (n.kind === "repeat")
        return `[Ã—${n.gridMeta?.itemCount ?? ""}]`;
    if (!n.visible) {
        return n.movedTo ? `hidden->#${n.movedTo}` : "hidden";
    }
    if (n.gridMeta) {
        const rowStr = n.gridMeta.rows.join("+");
        const orphan = n.gridMeta.rows.length > 1 && n.gridMeta.rows[n.gridMeta.rows.length - 1] < n.gridMeta.columns ? "!" : "";
        return `${n.gridMeta.columns}cx${n.gridMeta.trackWidths[0] ?? 0}(${rowStr}${orphan})`;
    }
    const tag = n.splitMeta
        ? `[${n.splitMeta.mode}]`
        : n.wrapLines !== undefined
            ? `[${n.wrapLines}L]`
            : n.kind === "media" || n.kind === "surface"
                ? "[ratio]"
                : "";
    return `${n.box.w}x${n.box.h}${tag}`;
}
export function formatSpatialDigest(ir, manifest, screenIndex = 0) {
    const screen = ir.screens[screenIndex];
    const M = manifest.nodesByViewport["mobile"] ?? {};
    const T = manifest.nodesByViewport["tablet"] ?? {};
    const D = manifest.nodesByViewport["desktop"] ?? {};
    const lines = [];
    lines.push(`HTMA DIGEST  screen=${manifest.screen}  ast=${manifest.astHash}  solve=${manifest.summary.solveDurationMs}ms`);
    lines.push(`PROFILES: M=390x844(coarse,safeT47B34)  T=768x1024(coarse,safeT24B20)  D=1440x900(fine)`);
    lines.push(`STATUS: ${manifest.summary.errorCount} errors, ${manifest.summary.warningCount} warnings, overflowFree=${manifest.summary.overflowFree}, sweep=${manifest.sweepWidthsPx.length} widths`);
    lines.push("");
    const renderNode = (node, prefix, isLast, isRoot) => {
        // Collapse repeat children after the first sample to keep token count tiny
        const m = M[node.nodeId];
        const t = T[node.nodeId];
        const d = D[node.nodeId];
        const branch = isRoot ? "" : isLast ? "â””â”€ " : "â”œâ”€ ";
        const label = `#${node.nodeId} (${node.kind})`.padEnd(28);
        const sigOut = m && Object.keys(m.signalsPublished).length > 0 ? `  â†—${Object.keys(m.signalsPublished).join(",")}` : "";
        const sigIn = m && Object.keys(m.signalsRead).length > 0 ? `  â†™${Object.values(m.signalsRead).join(",")}` : "";
        const diags = manifest.diagnostics
            .filter((diag) => diag.nodeId === node.nodeId)
            .map((diag) => `${diag.severity === "error" ? "!" : "~"}${diag.code.replace("HTMA-", "")}`)
            .join(" ");
        const diagStr = diags ? `  ${diags}` : "";
        if (node.kind === "repeat") {
            lines.push(`${prefix}${branch}${label} [Ã—${node.children.length} expanded]${diagStr}`);
        }
        else {
            lines.push(`${prefix}${branch}${label} M:${fmtCompactBox(m).padEnd(18)} T:${fmtCompactBox(t).padEnd(18)} D:${fmtCompactBox(d)}${sigOut}${sigIn}${diagStr}`);
        }
        const nextPrefix = isRoot ? "" : prefix + (isLast ? "   " : "â”‚  ");
        if (node.kind === "repeat" && node.children.length > 1) {
            renderNode(node.children[0], nextPrefix, true, false);
            return;
        }
        node.children.forEach((ch, idx) => {
            renderNode(ch, nextPrefix, idx === node.children.length - 1, false);
        });
    };
    screen.rootNodes.forEach((root, idx) => renderNode(root, "", idx === screen.rootNodes.length - 1, true));
    if (manifest.stressNotes.length > 0) {
        lines.push("");
        lines.push("STRESS NOTES:");
        for (const note of manifest.stressNotes.slice(0, 6))
            lines.push(`  ${note}`);
    }
    if (manifest.diagnostics.length > 0) {
        lines.push("");
        lines.push("DIAGNOSTICS:");
        for (const d of manifest.diagnostics) {
            lines.push(`  [${d.code}] (${d.viewports.join(",")}) ${d.message}`);
        }
    }
    return lines.join("\n");
}
export function explainNode(manifest, nodeId, viewportId = "mobile") {
    const n = manifest.nodesByViewport[viewportId]?.[nodeId];
    if (!n) {
        return `Node '#${nodeId}' not found in viewport '${viewportId}'.`;
    }
    const lines = [
        `EXPLAIN #${nodeId} @ ${viewportId}`,
        `  kind: ${n.kind}  visible: ${n.visible}${n.movedTo ? ` (movedTo #${n.movedTo})` : ""}`,
        `  box: { x: ${n.box.x}, y: ${n.box.y}, w: ${n.box.w}, h: ${n.box.h} }`,
        `  innerBox: { x: ${n.innerBox.x}, y: ${n.innerBox.y}, w: ${n.innerBox.w}, h: ${n.innerBox.h} }`,
        `  fit: (${n.fit.x}, ${n.fit.y})  overflow: (${n.overflow.x}, ${n.overflow.y})`,
        `  slackPx: (${n.slackPx.x}, ${n.slackPx.y})  overflowPx: (${n.overflowPx.x}, ${n.overflowPx.y})`,
        `  layer: ${n.layer} (z=${n.zIndex})  touchTargetOk: ${n.touchTargetOk}  contrast: ${n.contrastRatio}`,
        `  activeRules: [${n.activeRules.join(", ")}]`,
        `  trace:`,
        ...n.fitTrace.map((t) => `    - ${t}`),
    ];
    return lines.join("\n");
}

