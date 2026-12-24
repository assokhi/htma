import { computeAstHash } from "./ast.mjs";
import { DEFAULT_LAYERS, PRIMITIVES, SPATIAL_PROPERTY_KEYS, VALID_VIEWPORT_SELECTORS, makeDiagnostic, } from "./spec.mjs";
import { isBareNumber, parseFluid } from "./ir-values.mjs";
function flattenTokens(obj, prefix, out) {
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v !== null && typeof v === "object" && !Array.isArray(v)) {
            flattenTokens(v, key, out);
        }
        else if (!Array.isArray(v)) {
            out.set(key, String(v));
        }
    }
}
function buildTokens(ast) {
    const flat = new Map();
    const typeStyles = new Map();
    let baseFontPx = 16;
    let layers = [...DEFAULT_LAYERS];
    const density = { compact: 0.85, cozy: 1.0, spacious: 1.15 };
    for (const decl of ast.declarations) {
        if (decl.type !== "tokens")
            continue;
        flattenTokens(decl.entries, "", flat);
        if (typeof decl.entries["baseFont"] === "string") {
            const m = decl.entries["baseFont"].match(/^(\d+(?:\.\d+)?)px$/);
            if (m)
                baseFontPx = Number(m[1]);
        }
        if (Array.isArray(decl.entries["layers"])) {
            layers = decl.entries["layers"].map(String);
        }
        const dens = decl.entries["density"];
        if (dens && typeof dens === "object" && !Array.isArray(dens)) {
            for (const [k, v] of Object.entries(dens)) {
                const n = Number(v);
                if (!Number.isNaN(n))
                    density[k] = n;
            }
        }
        const types = decl.entries["type"];
        if (types && typeof types === "object" && !Array.isArray(types)) {
            for (const [name, raw] of Object.entries(types)) {
                if (raw && typeof raw === "object" && !Array.isArray(raw)) {
                    const r = raw;
                    typeStyles.set(name, {
                        size: String(r["size"] ?? "15px"),
                        weight: Number(r["weight"] ?? 400),
                        line: Number(r["line"] ?? 1.4),
                        font: String(r["font"] ?? "Inter").replace(/^["']|["']$/g, ""),
                        ...(r["numeric"] === "tabular" ? { numeric: "tabular" } : {}),
                    });
                }
            }
        }
    }
    return { baseFontPx, layers, density, flat, typeStyles };
}
function modifierPrecedence(mod) {
    if (mod.kind === "state")
        return { precedence: 8, kind: "state" };
    if (mod.kind === "parent")
        return { precedence: 7, kind: "parent" };
    if (mod.selector === "mobile.land" ||
        mod.selector === "tablet.land" ||
        mod.selector === "desktop.sm" ||
        mod.selector === "desktop.wide" ||
        mod.selector === "mobile.min" ||
        mod.selector === "mobile.lg" ||
        mod.selector === "tablet.lg" ||
        mod.selector === "desktop.laptop") {
        return { precedence: 6, kind: "qualified-tier" };
    }
    if (mod.selector === "mobile" || mod.selector === "tablet" || mod.selector === "desktop") {
        return { precedence: 5, kind: "tier" };
    }
    if (mod.selector === "compact-height") {
        return { precedence: 6, kind: "qualified-tier" };
    }
    return { precedence: 4, kind: "capability" };
}
function resolveTokenRefs(raw, tokens, diagnostics, nodeId, span) {
    return raw.replace(/\$([A-Za-z_][A-Za-z0-9_.]*)/g, (full, path) => {
        const val = tokens.flat.get(path);
        if (val !== undefined)
            return val;
        if (path.startsWith("type.") && tokens.typeStyles.has(path.slice(5))) {
            return full;
        }
        diagnostics.push(makeDiagnostic("HTMA-E202", `Unknown token '${full}' on node #${nodeId}.`, {
            nodeId,
            sourceSpan: span,
        }));
        return full;
    });
}
function sectionToRecord(node, name) {
    const out = {};
    for (const s of node.sections) {
        if (s.name !== name)
            continue;
        for (const e of s.entries)
            out[e.key] = e.valueRaw;
    }
    return out;
}
function checkPropertyValue(key, valueRaw, nodeId, tokens, diagnostics, span) {
    if (SPATIAL_PROPERTY_KEYS.has(key)) {
        const parts = valueRaw.trim().split(/\s+/);
        for (const part of parts) {
            if (isBareNumber(part) && part !== "0") {
                diagnostics.push(makeDiagnostic("HTMA-E201", `Property '${key}' on #${nodeId} uses bare number '${part}' without a spatial unit.`, {
                    nodeId,
                    sourceSpan: span,
                    fixes: [
                        {
                            id: `fix-unit-${nodeId}-${key}`,
                            title: `Append 'px' unit to '${key}: ${part}'`,
                            confidence: "exact",
                            ops: [{ op: "set_prop", nodeId, scope: "base", key, value: `${part}px` }],
                        },
                    ],
                }));
            }
        }
    }
    if (key === "layer") {
        if (/^\d+$/.test(valueRaw.trim()) || !tokens.layers.includes(valueRaw.trim())) {
            const fallbackLayer = tokens.layers.includes("header") ? "header" : (tokens.layers[0] ?? "base");
            diagnostics.push(makeDiagnostic("HTMA-E204", `Invalid layer '${valueRaw}' on #${nodeId}. Expected one of [${tokens.layers.join(", ")}].`, {
                nodeId,
                sourceSpan: span,
                fixes: [
                    {
                        id: `fix-layer-${nodeId}`,
                        title: `Replace numeric/invalid layer with semantic band '${fallbackLayer}'`,
                        confidence: "candidate",
                        ops: [{ op: "set_prop", nodeId, scope: "base", key: "layer", value: fallbackLayer }],
                    },
                ],
            }));
        }
    }
    if (key === "size" || key === "fontSize") {
        const f = parseFluid(valueRaw);
        if (f && (f.minPx > f.maxPx || f.vpMinPx >= f.vpMaxPx)) {
            diagnostics.push(makeDiagnostic("HTMA-E306", `Invalid fluid scale '${valueRaw}' on #${nodeId}: expected min <= max and vpMin < vpMax.`, { nodeId, sourceSpan: span }));
        }
    }
}
export function buildIr(ast) {
    const diagnostics = [];
    const tokens = buildTokens(ast);
    const contracts = new Map();
    const components = new Map();
    const screenDecls = [];
    for (const decl of ast.declarations) {
        if (decl.type === "contract")
            contracts.set(decl.name, decl);
        else if (decl.type === "component")
            components.set(decl.name, decl);
        else if (decl.type === "screen")
            screenDecls.push(decl);
    }
    // Validate fluid tokens
    for (const [name, style] of tokens.typeStyles) {
        const f = parseFluid(style.size);
        if (f && (f.minPx > f.maxPx || f.vpMinPx >= f.vpMaxPx)) {
            diagnostics.push(makeDiagnostic("HTMA-E306", `Token type.${name} has invalid fluid expression '${style.size}'.`));
        }
    }
    // Check reusable components for W407 (@mobile/@tablet/@desktop inside non-shell component)
    for (const comp of components.values()) {
        const scopeProp = comp.properties.find((p) => p.key === "scope")?.valueRaw;
        if (scopeProp === "shell")
            continue;
        const scanComp = (nodes) => {
            for (const n of nodes) {
                for (const m of n.modifiers) {
                    if (m.kind === "viewport" &&
                        (m.selector === "mobile" || m.selector === "tablet" || m.selector === "desktop")) {
                        diagnostics.push(makeDiagnostic("HTMA-W407", `Reusable component '${comp.name}' uses screen tier '@${m.selector}'. Prefer '@parent < ...' or mark 'scope: shell'.`, { nodeId: n.id ?? comp.name, sourceSpan: m.span }));
                    }
                    scanComp(m.children);
                }
                scanComp(n.children);
            }
        };
        scanComp(comp.body);
    }
    const screens = [];
    for (const sDecl of screenDecls) {
        const nodesById = new Map();
        let autoSeq = 0;
        const lowerNode = (node, parentId, idPrefix, fromComponent, boundProps) => {
            // Handle component instantiation
            if (components.has(node.kind)) {
                const comp = components.get(node.kind);
                const callProps = {};
                for (const p of node.properties)
                    callProps[p.key] = p.valueRaw;
                const out = [];
                for (const bodyNode of comp.body) {
                    out.push(...lowerNode(bodyNode, parentId, idPrefix, comp.name, callProps));
                }
                return out;
            }
            const prim = PRIMITIVES[node.kind];
            if (!prim) {
                diagnostics.push(makeDiagnostic("HTMA-E104", `Unknown primitive or component '${node.kind}'.`, {
                    nodeId: node.id ?? undefined,
                    sourceSpan: node.span,
                }));
            }
            const baseId = node.id ? `${idPrefix}${node.id}` : `${idPrefix}anon_${++autoSeq}`;
            const declaredId = node.id;
            if (nodesById.has(baseId)) {
                diagnostics.push(makeDiagnostic("HTMA-E103", `Duplicate node id '#${baseId}' in screen '${sDecl.name}'.`, {
                    nodeId: baseId,
                    sourceSpan: node.span,
                }));
            }
            const rules = [];
            // Level 1: explicit primitive defaults
            if (prim) {
                rules.push({
                    precedence: 1,
                    kind: "default",
                    selector: "base",
                    key: "fit",
                    valueRaw: `${prim.defaultFit.x}, ${prim.defaultFit.y}`,
                });
                rules.push({
                    precedence: 1,
                    kind: "default",
                    selector: "base",
                    key: "overflow",
                    valueRaw: `${prim.defaultOverflow.x}, ${prim.defaultOverflow.y}`,
                });
                rules.push({
                    precedence: 1,
                    kind: "default",
                    selector: "base",
                    key: "role",
                    valueRaw: prim.defaultRole,
                });
            }
            // Level 3: base properties + duplicate conflict detection (E306)
            const seenBase = new Set();
            for (const prop of node.properties) {
                if (seenBase.has(prop.key)) {
                    diagnostics.push(makeDiagnostic("HTMA-E306", `Duplicate property '${prop.key}' at base specificity on #${baseId}.`, { nodeId: baseId, sourceSpan: prop.span }));
                }
                seenBase.add(prop.key);
                const resolved = resolveTokenRefs(prop.valueRaw, tokens, diagnostics, baseId, prop.span);
                checkPropertyValue(prop.key, resolved, baseId, tokens, diagnostics, prop.span);
                rules.push({
                    precedence: 3,
                    kind: "base",
                    selector: "base",
                    key: prop.key,
                    valueRaw: resolved,
                    span: prop.span,
                });
            }
            // Modifiers (levels 4-8)
            for (const mod of node.modifiers) {
                if (mod.kind === "viewport" && !VALID_VIEWPORT_SELECTORS.has(mod.selector)) {
                    diagnostics.push(makeDiagnostic("HTMA-E205", `Unknown viewport/capability selector '@${mod.selector}' on #${baseId}.`, { nodeId: baseId, sourceSpan: mod.span }));
                }
                const { precedence, kind } = modifierPrecedence(mod);
                const seenMod = new Set();
                for (const prop of mod.properties) {
                    if (seenMod.has(prop.key)) {
                        diagnostics.push(makeDiagnostic("HTMA-E306", `Duplicate property '${prop.key}' inside '@${mod.selector}' on #${baseId}.`, { nodeId: baseId, sourceSpan: prop.span }));
                    }
                    seenMod.add(prop.key);
                    const resolved = resolveTokenRefs(prop.valueRaw, tokens, diagnostics, baseId, prop.span);
                    checkPropertyValue(prop.key, resolved, baseId, tokens, diagnostics, prop.span);
                    rules.push({
                        precedence,
                        kind,
                        selector: mod.selector,
                        key: prop.key,
                        valueRaw: resolved,
                        span: prop.span,
                    });
                }
            }
            // Check required attributes & a11y labels
            const hasProp = (k) => rules.some((r) => r.key === k && r.precedence >= 3);
            if (node.kind === "media" && !hasProp("alt")) {
                diagnostics.push(makeDiagnostic("HTMA-E105", `Node media #${baseId} is missing required 'alt' attribute.`, {
                    nodeId: baseId,
                    sourceSpan: node.span,
                    fixes: [
                        {
                            id: `fix-alt-${baseId}`,
                            title: `Add descriptive 'alt' attribute to media #${baseId}`,
                            confidence: "candidate",
                            ops: [{ op: "set_prop", nodeId: baseId, scope: "base", key: "alt", value: '""' }],
                        },
                    ],
                }));
            }
            if (node.kind === "media" && !hasProp("ratio") && !hasProp("fit")) {
                diagnostics.push(makeDiagnostic("HTMA-E105", `Node media #${baseId} must declare 'ratio' or explicit 'fit'.`, {
                    nodeId: baseId,
                    sourceSpan: node.span,
                }));
            }
            if ((node.kind === "button" || node.kind === "input" || node.kind === "select" || node.kind === "dialog") && !hasProp("label") && !node.inlineArg && node.children.length === 0) {
                diagnostics.push(makeDiagnostic("HTMA-E211", `Interactive/dialog node ${node.kind} #${baseId} is missing accessible 'label'.`, {
                    nodeId: baseId,
                    sourceSpan: node.span,
                    fixes: [
                        {
                            id: `fix-label-${baseId}`,
                            title: `Add accessible 'label' attribute to #${baseId}`,
                            confidence: "candidate",
                            ops: [{ op: "set_prop", nodeId: baseId, scope: "base", key: "label", value: `"${baseId}"` }],
                        },
                    ],
                }));
            }
            // Hint warning for dynamic text without sample/maxChars
            if ((node.kind === "text" || node.kind === "heading") && node.bindExpr && !hasProp("sample") && !hasProp("maxChars") && Object.keys(boundProps).length === 0) {
                diagnostics.push(makeDiagnostic("HTMA-W410", `Dynamic ${node.kind} #${baseId} bound to '${node.bindExpr}' lacks 'sample' or 'maxChars' hint.`, { nodeId: baseId, sourceSpan: node.span }));
            }
            const irNode = {
                nodeId: baseId,
                declaredId,
                kind: node.kind,
                parentId,
                fromComponent,
                inlineArg: node.inlineArg,
                bindExpr: node.bindExpr,
                implements: [...node.implements],
                rules,
                shares: sectionToRecord(node, "shares"),
                reads: sectionToRecord(node, "reads"),
                emits: sectionToRecord(node, "emits"),
                listens: sectionToRecord(node, "listens"),
                slots: sectionToRecord(node, "slots"),
                expects: sectionToRecord(node, "expects"),
                guarantees: sectionToRecord(node, "guarantees"),
                children: [],
                span: node.span,
            };
            nodesById.set(baseId, irNode);
            // Expand repeat children based on sample count
            if (node.kind === "repeat") {
                const countRaw = node.properties.find((p) => p.key === "count")?.valueRaw ?? "";
                const m = countRaw.match(/(\d+)\s*\.\.\s*(\d+)(?:\s*\(\s*sample:\s*(\d+)\s*\))?/);
                const sampleCount = m ? Number(m[3] ?? m[2]) : 1;
                if (!m) {
                    diagnostics.push(makeDiagnostic("HTMA-W410", `repeat #${baseId} lacks 'count: min..max (sample: N)' hint; assuming 1 item.`, { nodeId: baseId, sourceSpan: node.span }));
                }
                for (let i = 0; i < Math.max(0, Math.min(sampleCount, 50)); i++) {
                    for (const ch of node.children) {
                        irNode.children.push(...lowerNode(ch, baseId, `${baseId}[${i}]__`, fromComponent, boundProps));
                    }
                }
            }
            else {
                for (const ch of node.children) {
                    irNode.children.push(...lowerNode(ch, baseId, idPrefix, fromComponent, boundProps));
                }
            }
            return [irNode];
        };
        const rootNodes = [];
        for (const rootAst of sDecl.body) {
            rootNodes.push(...lowerNode(rootAst, null, "", null, {}));
        }
        // Check duplicate `main` landmark (E210)
        const mainNodes = [...nodesById.values()].filter((n) => n.kind === "main");
        if (mainNodes.length > 1) {
            diagnostics.push(makeDiagnostic("HTMA-E210", `Screen '${sDecl.name}' contains ${mainNodes.length} 'main' landmarks (${mainNodes.map((m) => `#${m.nodeId}`).join(", ")}). Only one is allowed.`, { nodeId: mainNodes[1].nodeId, sourceSpan: mainNodes[1].span }));
        }
        // Build signal dependency graph & check cycles (E309)
        const signalEdges = [];
        const adj = new Map();
        const inDeg = new Map();
        for (const id of nodesById.keys()) {
            adj.set(id, new Set());
            inDeg.set(id, 0);
        }
        for (const n of nodesById.values()) {
            for (const [alias, ref] of Object.entries(n.reads)) {
                const dot = ref.indexOf(".");
                if (dot === -1)
                    continue;
                const fromId = ref.slice(0, dot).trim();
                const metric = ref.slice(dot + 1).trim();
                const pub = nodesById.get(fromId);
                if (!pub) {
                    diagnostics.push(makeDiagnostic("HTMA-E307", `Node #${n.nodeId} reads '${ref}', but publisher node '#${fromId}' does not exist.`, { nodeId: n.nodeId, sourceSpan: n.span }));
                    continue;
                }
                if (!(metric in pub.shares) && metric !== "w" && metric !== "h") {
                    diagnostics.push(makeDiagnostic("HTMA-E307", `Node #${n.nodeId} reads '${ref}', but '#${fromId}' does not share metric '${metric}'.`, { nodeId: n.nodeId, sourceSpan: n.span }));
                }
                signalEdges.push({ fromNodeId: fromId, metric, toNodeId: n.nodeId, alias });
                if (!adj.get(fromId).has(n.nodeId)) {
                    adj.get(fromId).add(n.nodeId);
                    inDeg.set(n.nodeId, (inDeg.get(n.nodeId) ?? 0) + 1);
                }
            }
        }
        // Kahn topological sort
        const queue = [];
        for (const [id, deg] of inDeg)
            if (deg === 0)
                queue.push(id);
        const topoOrder = [];
        while (queue.length > 0) {
            const cur = queue.shift();
            topoOrder.push(cur);
            for (const nxt of adj.get(cur) ?? []) {
                const nd = (inDeg.get(nxt) ?? 1) - 1;
                inDeg.set(nxt, nd);
                if (nd === 0)
                    queue.push(nxt);
            }
        }
        if (topoOrder.length < nodesById.size) {
            const cyclic = [...nodesById.keys()].filter((id) => !topoOrder.includes(id));
            diagnostics.push(makeDiagnostic("HTMA-E309", `Cyclic layout signal dependency detected involving: ${cyclic.map((c) => `#${c}`).join(" -> ")}.`, { nodeId: cyclic[0], impactedNodes: cyclic }));
        }
        // Check implements contract conformance (E307)
        for (const n of nodesById.values()) {
            for (const cName of n.implements) {
                const contract = contracts.get(cName);
                if (!contract) {
                    diagnostics.push(makeDiagnostic("HTMA-E307", `Node #${n.nodeId} implements unknown contract '${cName}'.`, {
                        nodeId: n.nodeId,
                        sourceSpan: n.span,
                    }));
                    continue;
                }
                const reqShares = contract.sections.find((s) => s.name === "shares")?.entries ?? [];
                for (const req of reqShares) {
                    if (!(req.key in n.shares)) {
                        diagnostics.push(makeDiagnostic("HTMA-E307", `Node #${n.nodeId} implements '${cName}' but is missing required shared signal '${req.key}'.`, { nodeId: n.nodeId, sourceSpan: n.span }));
                    }
                }
            }
        }
        screens.push({
            name: sDecl.name,
            scope: sDecl.properties.find((p) => p.key === "scope")?.valueRaw ?? "shell",
            states: sDecl.states,
            rootNodes,
            nodesById,
            signalEdges,
            topoOrder,
        });
    }
    return {
        module: ast.module,
        ...(ast.version ? { version: ast.version } : {}),
        astHash: computeAstHash(ast),
        tokens,
        contracts,
        components,
        screens,
        diagnostics,
    };
}

