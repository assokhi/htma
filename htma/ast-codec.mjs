import { createHash } from "node:crypto";
function stripSpans(value) {
    if (Array.isArray(value)) {
        return value.map(stripSpans);
    }
    if (value !== null && typeof value === "object") {
        const out = {};
        const keys = Object.keys(value).sort();
        for (const k of keys) {
            if (k === "span" || k === "line")
                continue;
            out[k] = stripSpans(value[k]);
        }
        return out;
    }
    return value;
}
export function computeAstHash(ast) {
    const canonical = JSON.stringify(stripSpans(ast));
    const digest = createHash("sha256").update(canonical).digest("hex");
    return `sha256:${digest.slice(0, 16)}`;
}
export function serializeAstJson(ast, pretty = true) {
    return JSON.stringify(ast, null, pretty ? 2 : 0);
}
export function deserializeAstJson(json) {
    const parsed = JSON.parse(json);
    if (parsed.astVersion !== "0.1.0" || typeof parsed.module !== "string" || !Array.isArray(parsed.declarations)) {
        throw new Error("HTMA-E102: Invalid canonical HTMA AST JSON payload.");
    }
    return {
        astVersion: "0.1.0",
        module: parsed.module,
        ...(parsed.version ? { version: parsed.version } : {}),
        imports: Array.isArray(parsed.imports) ? parsed.imports : [],
        declarations: parsed.declarations,
    };
}
function indent(level) {
    return "  ".repeat(level);
}
function formatTokenValue(val, level) {
    if (Array.isArray(val)) {
        return `[${val.map((v) => formatTokenValue(v, level)).join(", ")}]`;
    }
    if (val !== null && typeof val === "object") {
        const entries = Object.entries(val);
        if (entries.length === 0)
            return "{}";
        const isSimple = entries.every(([, v]) => typeof v !== "object" || v === null);
        const totalLen = entries.reduce((acc, [k, v]) => acc + k.length + String(v).length + 4, 0);
        if (isSimple && totalLen <= 90) {
            return `{ ${entries.map(([k, v]) => `${k}: ${formatTokenValue(v, level)}`).join(", ")} }`;
        }
        const lines = entries.map(([k, v]) => `${indent(level + 1)}${k}: ${formatTokenValue(v, level + 1)}`);
        return `{\n${lines.join("\n")}\n${indent(level)}}`;
    }
    return String(val);
}
function formatProps(props, level) {
    return props.map((p) => `${indent(level)}${p.key}: ${p.valueRaw}`);
}
function formatSection(sec, level) {
    const lines = [`${indent(level)}${sec.name} {`];
    lines.push(...formatProps(sec.entries, level + 1));
    lines.push(`${indent(level)}}`);
    return lines.join("\n");
}
function formatState(st, level) {
    const ordered = [st.defaultVariant, ...st.variants.filter((v) => v !== st.defaultVariant)];
    return `${indent(level)}state ${st.name} = ${ordered.join(" | ")}`;
}
function formatModifier(mod, level) {
    const header = mod.kind === "viewport"
        ? `@${mod.selector}`
        : mod.kind === "parent"
            ? `@parent ${mod.selector}`
            : `@state ${mod.selector}`;
    const lines = [`${indent(level)}${header} {`];
    lines.push(...formatProps(mod.properties, level + 1));
    for (const child of mod.children) {
        lines.push(formatNode(child, level + 1));
    }
    lines.push(`${indent(level)}}`);
    return lines.join("\n");
}
function formatNode(node, level) {
    const headParts = [node.kind];
    if (node.id)
        headParts.push(`#${node.id}`);
    if (node.inlineArg !== null)
        headParts.push(JSON.stringify(node.inlineArg));
    if (node.bindExpr !== null)
        headParts.push(`bind(${node.bindExpr})`);
    if (node.implements.length > 0)
        headParts.push(`implements ${node.implements.join(", ")}`);
    const lines = [`${indent(level)}${headParts.join(" ")} {`];
    lines.push(...formatProps(node.properties, level + 1));
    for (const sec of node.sections) {
        lines.push(formatSection(sec, level + 1));
    }
    for (const mod of node.modifiers) {
        lines.push(formatModifier(mod, level + 1));
    }
    for (const child of node.children) {
        lines.push(formatNode(child, level + 1));
    }
    lines.push(`${indent(level)}}`);
    return lines.join("\n");
}
function formatTopDecl(decl) {
    switch (decl.type) {
        case "tokens": {
            const d = decl;
            return `tokens ${d.name} ${formatTokenValue(d.entries, 0)}`;
        }
        case "contract": {
            const d = decl;
            const body = d.sections.map((s) => formatSection(s, 1));
            return `contract ${d.name} {\n${body.join("\n")}\n}`;
        }
        case "component": {
            const d = decl;
            const lines = [`component ${d.name} {`];
            lines.push(...formatProps(d.properties, 1));
            for (const st of d.states)
                lines.push(formatState(st, 1));
            for (const s of d.sections)
                lines.push(formatSection(s, 1));
            for (const n of d.body)
                lines.push(formatNode(n, 1));
            lines.push("}");
            return lines.join("\n");
        }
        case "screen": {
            const d = decl;
            const lines = [`screen ${d.name} {`];
            lines.push(...formatProps(d.properties, 1));
            for (const st of d.states)
                lines.push(formatState(st, 1));
            for (const s of d.sections)
                lines.push(formatSection(s, 1));
            for (const n of d.body)
                lines.push(formatNode(n, 1));
            lines.push("}");
            return lines.join("\n");
        }
        case "unsafe-host": {
            const d = decl;
            const lines = [`unsafe-host ${d.name} {`];
            lines.push(...formatProps(d.properties, 1));
            for (const s of d.sections)
                lines.push(formatSection(s, 1));
            lines.push("}");
            return lines.join("\n");
        }
    }
}
export function formatModule(ast) {
    const parts = [];
    parts.push(`module ${ast.module}${ast.version ? ` version ${ast.version}` : ""}`);
    if (ast.imports.length > 0) {
        parts.push(ast.imports.map((i) => `import ${JSON.stringify(i.path)} as ${i.alias}`).join("\n"));
    }
    for (const decl of ast.declarations) {
        parts.push(formatTopDecl(decl));
    }
    return parts.join("\n\n") + "\n";
}
export function findNodeById(ast, nodeId) {
    const visit = (nodes) => {
        for (const n of nodes) {
            if (n.id === nodeId)
                return n;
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
            const found = visit(d.body);
            if (found)
                return found;
        }
    }
    return null;
}
export function cloneAst(value) {
    return structuredClone(value);
}

