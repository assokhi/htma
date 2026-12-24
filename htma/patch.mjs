import { cloneAst, computeAstHash, findNodeById } from "./ast.mjs";
import { buildIr } from "./ir.mjs";
import { makeDiagnostic } from "./spec.mjs";
import { solveScreen } from "./solver.mjs";
function upsertProp(list, key, valueRaw) {
    const existing = list.find((p) => p.key === key);
    if (existing) {
        existing.valueRaw = valueRaw;
    }
    else {
        list.push({ key, valueRaw });
    }
}
function removeProp(list, key) {
    const idx = list.findIndex((p) => p.key === key);
    if (idx !== -1)
        list.splice(idx, 1);
}
function getOrCreateModifier(node, scope) {
    if (scope.startsWith("parent ")) {
        const selector = scope.slice(7).trim();
        let mod = node.modifiers.find((m) => m.kind === "parent" && m.selector === selector);
        if (!mod) {
            mod = { kind: "parent", selector, properties: [], children: [] };
            node.modifiers.push(mod);
        }
        return mod;
    }
    if (scope.startsWith("state ")) {
        const selector = scope.slice(6).trim();
        let mod = node.modifiers.find((m) => m.kind === "state" && m.selector === selector);
        if (!mod) {
            mod = { kind: "state", selector, properties: [], children: [] };
            node.modifiers.push(mod);
        }
        return mod;
    }
    let mod = node.modifiers.find((m) => m.kind === "viewport" && m.selector === scope);
    if (!mod) {
        mod = { kind: "viewport", selector: scope, properties: [], children: [] };
        node.modifiers.push(mod);
    }
    return mod;
}
function findParentListAndIndex(ast, nodeId) {
    const visit = (list) => {
        for (let i = 0; i < list.length; i++) {
            const n = list[i];
            if (n.id === nodeId)
                return { list, index: i };
            for (const m of n.modifiers) {
                const hitMod = visit(m.children);
                if (hitMod)
                    return hitMod;
            }
            const hitChild = visit(n.children);
            if (hitChild)
                return hitChild;
        }
        return null;
    };
    for (const d of ast.declarations) {
        if (d.type === "component" || d.type === "screen") {
            const hit = visit(d.body);
            if (hit)
                return hit;
        }
    }
    return null;
}
function coerceNodeAst(raw) {
    if (!raw || typeof raw["kind"] !== "string")
        return null;
    return {
        type: "node",
        kind: raw["kind"],
        id: typeof raw["id"] === "string" ? raw["id"] : null,
        inlineArg: typeof raw["inlineArg"] === "string" ? raw["inlineArg"] : null,
        bindExpr: typeof raw["bindExpr"] === "string" ? raw["bindExpr"] : null,
        implements: Array.isArray(raw["implements"]) ? raw["implements"].map(String) : [],
        properties: Array.isArray(raw["properties"]) ? raw["properties"] : [],
        sections: Array.isArray(raw["sections"]) ? raw["sections"] : [],
        modifiers: Array.isArray(raw["modifiers"]) ? raw["modifiers"] : [],
        children: Array.isArray(raw["children"]) ? raw["children"] : [],
    };
}
export function applyPatch(ast, expectedBaseHash, ops) {
    const currentHash = computeAstHash(ast);
    if (expectedBaseHash && expectedBaseHash !== currentHash) {
        return {
            ok: false,
            ast,
            baseAstHash: currentHash,
            newAstHash: currentHash,
            appliedOps: 0,
            diagnostics: [
                makeDiagnostic("HTMA-E108", `Patch conflict: expected baseAstHash '${expectedBaseHash}', but current AST hash is '${currentHash}'.`, { math: { expectedBaseHash, currentHash } }),
            ],
        };
    }
    const nextAst = cloneAst(ast);
    const diagnostics = [];
    let appliedOps = 0;
    for (const op of ops) {
        if (op.op === "insert_node") {
            const parentId = op.targetParentId ?? op.nodeId;
            const parent = findNodeById(nextAst, parentId);
            const newNode = coerceNodeAst(op.node);
            if (!parent || !newNode) {
                diagnostics.push(makeDiagnostic("HTMA-E102", `insert_node invalid target '${parentId}' or node payload.`, {
                    nodeId: op.nodeId,
                }));
                continue;
            }
            const idx = op.index !== undefined ? Math.min(op.index, parent.children.length) : parent.children.length;
            parent.children.splice(idx, 0, newNode);
            appliedOps++;
            continue;
        }
        if (op.op === "remove_node") {
            const loc = findParentListAndIndex(nextAst, op.nodeId);
            if (!loc) {
                diagnostics.push(makeDiagnostic("HTMA-E102", `remove_node target '#${op.nodeId}' not found.`, {
                    nodeId: op.nodeId,
                }));
                continue;
            }
            loc.list.splice(loc.index, 1);
            appliedOps++;
            continue;
        }
        if (op.op === "move_node") {
            const loc = findParentListAndIndex(nextAst, op.nodeId);
            const destParent = op.targetParentId ? findNodeById(nextAst, op.targetParentId) : null;
            if (!loc || !destParent) {
                diagnostics.push(makeDiagnostic("HTMA-E102", `move_node invalid source '#${op.nodeId}' or target '${op.targetParentId ?? ""}'.`, {
                    nodeId: op.nodeId,
                }));
                continue;
            }
            const [moved] = loc.list.splice(loc.index, 1);
            const idx = op.index !== undefined ? Math.min(op.index, destParent.children.length) : destParent.children.length;
            destParent.children.splice(idx, 0, moved);
            appliedOps++;
            continue;
        }
        const target = findNodeById(nextAst, op.nodeId);
        if (!target) {
            diagnostics.push(makeDiagnostic("HTMA-E102", `Patch target node '#${op.nodeId}' not found.`, {
                nodeId: op.nodeId,
            }));
            continue;
        }
        switch (op.op) {
            case "set_prop": {
                if (!op.key) {
                    diagnostics.push(makeDiagnostic("HTMA-E102", `set_prop missing 'key' on #${op.nodeId}.`));
                    continue;
                }
                const scope = op.scope ?? "base";
                const val = String(op.value ?? "");
                if (scope === "base") {
                    upsertProp(target.properties, op.key, val);
                }
                else {
                    const mod = getOrCreateModifier(target, scope);
                    upsertProp(mod.properties, op.key, val);
                }
                appliedOps++;
                break;
            }
            case "unset_prop": {
                if (!op.key) {
                    diagnostics.push(makeDiagnostic("HTMA-E102", `unset_prop missing 'key' on #${op.nodeId}.`));
                    continue;
                }
                const scope = op.scope ?? "base";
                if (scope === "base") {
                    removeProp(target.properties, op.key);
                }
                else {
                    const mod = getOrCreateModifier(target, scope);
                    removeProp(mod.properties, op.key);
                }
                appliedOps++;
                break;
            }
            case "add_viewport_override": {
                const scope = op.scope ?? "mobile";
                getOrCreateModifier(target, scope);
                if (op.key) {
                    const mod = getOrCreateModifier(target, scope);
                    upsertProp(mod.properties, op.key, String(op.value ?? ""));
                }
                appliedOps++;
                break;
            }
            case "add_state_override": {
                const scope = op.scope ? (op.scope.startsWith("state ") ? op.scope : `state ${op.scope}`) : "state default";
                const mod = getOrCreateModifier(target, scope);
                if (op.key)
                    upsertProp(mod.properties, op.key, String(op.value ?? ""));
                appliedOps++;
                break;
            }
            case "wrap_node": {
                const wrapperKind = op.wrapperKind ?? "scroll";
                const snapshot = cloneAst(target);
                target.kind = wrapperKind;
                target.id = `${snapshot.id ?? op.nodeId}_wrap`;
                target.inlineArg = null;
                target.bindExpr = null;
                target.implements = [];
                target.properties = wrapperKind === "scroll" ? [{ key: "axis", valueRaw: "x" }] : [];
                target.sections = [];
                target.modifiers = [];
                target.children = [snapshot];
                appliedOps++;
                break;
            }
            default:
                diagnostics.push(makeDiagnostic("HTMA-E102", `Unsupported patch op '${op.op}' in v0.1 patcher.`, {
                    nodeId: op.nodeId,
                }));
        }
    }
    return {
        ok: !diagnostics.some((d) => d.severity === "error"),
        ast: nextAst,
        baseAstHash: currentHash,
        newAstHash: computeAstHash(nextAst),
        appliedOps,
        diagnostics,
    };
}
export function analyzeBlastRadius(ast, ops) {
    const beforeIr = buildIr(ast);
    const beforeManifest = solveScreen(beforeIr, 0);
    const patched = applyPatch(ast, beforeIr.astHash, ops);
    const afterIr = buildIr(patched.ast);
    const afterManifest = solveScreen(afterIr, 0);
    const directNodeIds = [...new Set(ops.map((o) => o.nodeId))];
    const signalDownstream = new Set();
    const screen = beforeIr.screens[0];
    if (screen) {
        for (const edge of screen.signalEdges) {
            if (directNodeIds.includes(edge.fromNodeId)) {
                signalDownstream.add(edge.toNodeId);
            }
        }
    }
    const changedBoxesByViewport = {};
    for (const vp of ["mobile", "tablet", "desktop"]) {
        const diffs = {};
        const bNodes = beforeManifest.nodesByViewport[vp] ?? {};
        const aNodes = afterManifest.nodesByViewport[vp] ?? {};
        for (const [id, b] of Object.entries(bNodes)) {
            const a = aNodes[id];
            if (!a)
                continue;
            if (b.box.w !== a.box.w || b.box.h !== a.box.h || b.visible !== a.visible) {
                diffs[id] = {
                    before: `${b.box.w}x${b.box.h}`,
                    after: `${a.box.w}x${a.box.h}`,
                };
            }
        }
        if (Object.keys(diffs).length > 0)
            changedBoxesByViewport[vp] = diffs;
    }
    const beforeCodes = new Set(beforeManifest.diagnostics.map((d) => `${d.code}:${d.nodeId ?? ""}`));
    const afterCodes = new Set(afterManifest.diagnostics.map((d) => `${d.code}:${d.nodeId ?? ""}`));
    const resolvedCodes = [...beforeCodes].filter((c) => !afterCodes.has(c));
    const introducedCodes = [...afterCodes].filter((c) => !beforeCodes.has(c));
    return {
        directNodeIds,
        signalDownstreamNodeIds: [...signalDownstream],
        changedBoxesByViewport,
        diagnosticsBefore: beforeManifest.diagnostics.length,
        diagnosticsAfter: afterManifest.diagnostics.length,
        resolvedCodes,
        introducedCodes,
    };
}
export function extractContracts(ast) {
    const astHash = computeAstHash(ast);
    const out = [];
    const toMap = (sections, name) => {
        const res = {};
        for (const s of sections) {
            if (s.name !== name)
                continue;
            for (const e of s.entries)
                res[e.key] = e.valueRaw;
        }
        return res;
    };
    for (const decl of ast.declarations) {
        if (decl.type === "contract" || decl.type === "component" || decl.type === "screen") {
            out.push({
                contractVersion: "0.1.0",
                module: ast.module,
                contractRef: `${ast.module}#${decl.name}`,
                kind: decl.type,
                astHash,
                expects: toMap(decl.sections, "expects"),
                guarantees: toMap(decl.sections, "guarantees"),
                props: toMap(decl.sections, "props"),
                shares: toMap(decl.sections, "shares"),
                reads: toMap(decl.sections, "reads"),
                emits: toMap(decl.sections, "emits"),
                listens: toMap(decl.sections, "listens"),
                slots: toMap(decl.sections, "slots"),
            });
        }
    }
    return out;
}
const VALID_ENVELOPE_KINDS = new Set([
    "contract.assign",
    "patch.propose",
    "verify.report",
    "negotiate.budget",
    "escalate.conflict",
]);
export function validateEnvelope(env) {
    const errors = [];
    if (!env || typeof env !== "object" || Array.isArray(env)) {
        return { ok: false, errors: ["Envelope must be a JSON object."] };
    }
    const e = env;
    if (e["envelopeVersion"] !== "0.1.0")
        errors.push("envelopeVersion must be '0.1.0'.");
    if (typeof e["id"] !== "string" || !e["id"])
        errors.push("Missing string 'id'.");
    if (typeof e["kind"] !== "string" || !VALID_ENVELOPE_KINDS.has(e["kind"])) {
        errors.push(`Invalid 'kind': ${String(e["kind"])}.`);
    }
    if (!e["sender"] || typeof e["sender"] !== "object")
        errors.push("Missing 'sender' object.");
    if (!e["recipient"] || typeof e["recipient"] !== "object")
        errors.push("Missing 'recipient' object.");
    if (!e["payload"] || typeof e["payload"] !== "object")
        errors.push("Missing 'payload' object.");
    return { ok: errors.length === 0, errors };
}

