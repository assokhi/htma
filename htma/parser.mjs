import { AST_VERSION } from "./ast.mjs";
import { makeDiagnostic } from "./spec.mjs";
const SECTION_NAMES = new Set([
    "props",
    "expects",
    "guarantees",
    "shares",
    "reads",
    "emits",
    "listens",
    "slots",
]);
class ParserState {
    src;
    file;
    len;
    pos = 0;
    line = 1;
    col = 1;
    diagnostics = [];
    constructor(src, file) {
        this.src = src;
        this.file = file;
        this.len = src.length;
    }
    peek(offset = 0) {
        return this.src[this.pos + offset] ?? "";
    }
    advance() {
        const ch = this.src[this.pos] ?? "";
        this.pos++;
        if (ch === "\n") {
            this.line++;
            this.col = 1;
        }
        else {
            this.col++;
        }
        return ch;
    }
    mark() {
        return { line: this.line, col: this.col, pos: this.pos };
    }
    spanFrom(start) {
        return {
            file: this.file,
            startLine: start.line,
            startCol: start.col,
            endLine: this.line,
            endCol: Math.max(1, this.col),
        };
    }
    eof() {
        return this.pos >= this.len;
    }
    skipWsAndComments(stopAtNewline = false) {
        while (!this.eof()) {
            const ch = this.peek();
            if (ch === " " || ch === "\t" || ch === "\r") {
                this.advance();
                continue;
            }
            if (ch === "\n") {
                if (stopAtNewline)
                    return;
                this.advance();
                continue;
            }
            if (ch === "/" && this.peek(1) === "/") {
                while (!this.eof() && this.peek() !== "\n")
                    this.advance();
                continue;
            }
            if (ch === "/" && this.peek(1) === "*") {
                const start = this.mark();
                this.advance();
                this.advance();
                while (!this.eof() && !(this.peek() === "*" && this.peek(1) === "/")) {
                    this.advance();
                }
                if (this.eof()) {
                    this.diagnostics.push(makeDiagnostic("HTMA-E101", "Unterminated block comment.", {
                        sourceSpan: this.spanFrom(start),
                    }));
                    return;
                }
                this.advance();
                this.advance();
                continue;
            }
            break;
        }
    }
    readIdent(allowDot = false, allowHyphen = true) {
        let out = "";
        while (!this.eof()) {
            const ch = this.peek();
            const isAlpha = /[A-Za-z_]/.test(ch);
            const isDigit = /[0-9]/.test(ch);
            const isHyphen = allowHyphen && ch === "-" && out.length > 0 && /[A-Za-z0-9]/.test(this.peek(1));
            const isDot = allowDot && ch === "." && out.length > 0 && /[A-Za-z_]/.test(this.peek(1));
            if (isAlpha || (isDigit && out.length > 0) || isHyphen || isDot) {
                out += this.advance();
            }
            else {
                break;
            }
        }
        return out;
    }
    readString() {
        const start = this.mark();
        const quote = this.advance(); // " or '
        let out = "";
        while (!this.eof() && this.peek() !== quote) {
            const ch = this.advance();
            if (ch === "\\") {
                const next = this.advance();
                if (next === "n")
                    out += "\n";
                else if (next === "t")
                    out += "\t";
                else if (next === "r")
                    out += "\r";
                else
                    out += next;
            }
            else {
                out += ch;
            }
        }
        if (this.peek() !== quote) {
            this.diagnostics.push(makeDiagnostic("HTMA-E101", "Unterminated string literal.", {
                sourceSpan: this.spanFrom(start),
            }));
        }
        else {
            this.advance();
        }
        return out;
    }
    readBalanced(open, close) {
        let out = this.advance(); // open
        let depth = 1;
        while (!this.eof() && depth > 0) {
            const ch = this.peek();
            if (ch === '"' || ch === "'") {
                const q = ch;
                out += this.advance();
                while (!this.eof() && this.peek() !== q) {
                    if (this.peek() === "\\")
                        out += this.advance();
                    out += this.advance();
                }
                if (!this.eof())
                    out += this.advance();
                continue;
            }
            if (ch === open)
                depth++;
            else if (ch === close)
                depth--;
            out += this.advance();
        }
        return out;
    }
    readValueUntilEndOfEntry(stopAtComma = false) {
        this.skipWsAndComments(true);
        let out = "";
        let paren = 0;
        let bracket = 0;
        let brace = 0;
        while (!this.eof()) {
            const ch = this.peek();
            if (paren === 0 && bracket === 0 && brace === 0) {
                if (ch === "\n" || ch === "\r" || ch === "}" || ch === "]" || ch === ";" || (stopAtComma && ch === ",")) {
                    break;
                }
                if (ch === "/" && (this.peek(1) === "/" || this.peek(1) === "*")) {
                    break;
                }
            }
            if (ch === '"' || ch === "'") {
                const q = ch;
                out += this.advance();
                while (!this.eof() && this.peek() !== q) {
                    if (this.peek() === "\\")
                        out += this.advance();
                    out += this.advance();
                }
                if (!this.eof())
                    out += this.advance();
                continue;
            }
            if (ch === "(")
                paren++;
            else if (ch === ")")
                paren = Math.max(0, paren - 1);
            else if (ch === "[")
                bracket++;
            else if (ch === "]")
                bracket = Math.max(0, bracket - 1);
            else if (ch === "{")
                brace++;
            else if (ch === "}")
                brace = Math.max(0, brace - 1);
            out += this.advance();
        }
        return out.trim().replace(/\s+/g, " ");
    }
    expectChar(expected, context) {
        this.skipWsAndComments();
        if (this.peek() === expected) {
            this.advance();
            return true;
        }
        const start = this.mark();
        this.diagnostics.push(makeDiagnostic("HTMA-E101", `Expected '${expected}' ${context}, got '${this.peek() || "EOF"}'.`, { sourceSpan: this.spanFrom(start) }));
        return false;
    }
    consumeOptionalSeparator() {
        this.skipWsAndComments(true);
        if (this.peek() === "," || this.peek() === ";") {
            this.advance();
        }
    }
    skipToNextLineOrBrace() {
        const startPos = this.pos;
        while (!this.eof() && this.peek() !== "\n" && this.peek() !== "}") {
            this.advance();
        }
        if (this.peek() === "\n")
            this.advance();
        else if (this.pos === startPos && !this.eof())
            this.advance();
    }
}
function parseTokenValue(p) {
    p.skipWsAndComments();
    const ch = p.peek();
    if (ch === "{") {
        p.advance();
        const obj = {};
        while (!p.eof()) {
            p.skipWsAndComments();
            if (p.peek() === "}") {
                p.advance();
                break;
            }
            const key = p.readIdent(false, true);
            if (!key) {
                p.diagnostics.push(makeDiagnostic("HTMA-E101", `Expected token key, got '${p.peek() || "EOF"}'.`, {
                    sourceSpan: p.spanFrom(p.mark()),
                }));
                p.skipToNextLineOrBrace();
                continue;
            }
            if (!p.expectChar(":", `after token key '${key}'`)) {
                p.skipToNextLineOrBrace();
                continue;
            }
            obj[key] = parseTokenValue(p);
            p.consumeOptionalSeparator();
        }
        return obj;
    }
    if (ch === "[") {
        p.advance();
        const arr = [];
        while (!p.eof()) {
            p.skipWsAndComments();
            if (p.peek() === "]") {
                p.advance();
                break;
            }
            arr.push(parseTokenValue(p));
            p.consumeOptionalSeparator();
        }
        return arr;
    }
    return p.readValueUntilEndOfEntry(true);
}
function parseSectionBlock(p, name, start) {
    p.expectChar("{", `to open section '${name}'`);
    const entries = [];
    while (!p.eof()) {
        p.skipWsAndComments();
        if (p.peek() === "}") {
            p.advance();
            break;
        }
        const entryStart = p.mark();
        const key = p.readIdent(false, true);
        if (!key) {
            p.diagnostics.push(makeDiagnostic("HTMA-E101", `Expected entry key in '${name}' section, got '${p.peek() || "EOF"}'.`, {
                sourceSpan: p.spanFrom(entryStart),
            }));
            p.skipToNextLineOrBrace();
            continue;
        }
        if (!p.expectChar(":", `after '${key}' in '${name}' section`)) {
            p.skipToNextLineOrBrace();
            continue;
        }
        const valueRaw = p.readValueUntilEndOfEntry();
        entries.push({ key, valueRaw, line: entryStart.line, span: p.spanFrom(entryStart) });
        p.consumeOptionalSeparator();
    }
    return { name, entries, span: p.spanFrom(start) };
}
function parseStateDecl(p, start) {
    p.skipWsAndComments(true);
    const name = p.readIdent(false, true);
    p.expectChar("=", `after state name '${name}'`);
    const raw = p.readValueUntilEndOfEntry();
    const variants = raw
        .split("|")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    if (variants.length === 0) {
        p.diagnostics.push(makeDiagnostic("HTMA-E101", `State '${name}' must declare at least one variant.`, {
            sourceSpan: p.spanFrom(start),
        }));
    }
    return {
        name,
        variants,
        defaultVariant: variants[0] ?? "default",
        span: p.spanFrom(start),
    };
}
function parseModifierBlock(p) {
    const start = p.mark();
    p.advance(); // '@'
    const head = p.readIdent(true, true);
    let kind = "viewport";
    let selector = head;
    if (head === "parent") {
        kind = "parent";
        p.skipWsAndComments(true);
        let cond = "";
        while (!p.eof() && p.peek() !== "{" && p.peek() !== "\n") {
            cond += p.advance();
        }
        selector = cond.trim().replace(/\s+/g, " ");
    }
    else if (head === "state") {
        kind = "state";
        p.skipWsAndComments(true);
        selector = p.readIdent(false, true);
    }
    p.expectChar("{", `to open modifier '@${head}'`);
    const properties = [];
    const children = [];
    while (!p.eof()) {
        p.skipWsAndComments();
        if (p.peek() === "}") {
            p.advance();
            break;
        }
        const itemStart = p.mark();
        const ident = p.readIdent(false, true);
        if (!ident) {
            p.diagnostics.push(makeDiagnostic("HTMA-E101", `Unexpected token '${p.peek() || "EOF"}' inside '@${head}'.`, {
                sourceSpan: p.spanFrom(itemStart),
            }));
            p.skipToNextLineOrBrace();
            continue;
        }
        p.skipWsAndComments(true);
        if (p.peek() === ":") {
            p.advance();
            const valueRaw = p.readValueUntilEndOfEntry();
            properties.push({ key: ident, valueRaw, line: itemStart.line, span: p.spanFrom(itemStart) });
            p.consumeOptionalSeparator();
        }
        else {
            children.push(parseNodeWithKind(p, ident, itemStart));
        }
    }
    return { kind, selector, properties, children, span: p.spanFrom(start) };
}
function parseNodeWithKind(p, kind, start) {
    let id = null;
    let inlineArg = null;
    let bindExpr = null;
    const implementsList = [];
    while (!p.eof()) {
        p.skipWsAndComments(true);
        const ch = p.peek();
        if (ch === "{") {
            p.advance();
            break;
        }
        if (ch === "#") {
            p.advance();
            let rawId = p.readIdent(true, true);
            if (p.peek() === "[") {
                rawId += p.readBalanced("[", "]");
            }
            id = rawId;
            continue;
        }
        if (ch === '"' || ch === "'") {
            inlineArg = p.readString();
            continue;
        }
        const kw = p.readIdent(false, true);
        if (kw === "bind") {
            p.skipWsAndComments(true);
            if (p.peek() === "(") {
                const balanced = p.readBalanced("(", ")");
                bindExpr = balanced.slice(1, -1).trim();
            }
            continue;
        }
        if (kw === "implements") {
            while (!p.eof()) {
                p.skipWsAndComments(true);
                const c = p.readIdent(true, true);
                if (!c)
                    break;
                implementsList.push(c);
                p.skipWsAndComments(true);
                if (p.peek() === ",")
                    p.advance();
                else
                    break;
            }
            continue;
        }
        if (!kw) {
            p.diagnostics.push(makeDiagnostic("HTMA-E101", `Expected '{' for node '${kind}', got '${p.peek() || "EOF"}'.`, {
                sourceSpan: p.spanFrom(p.mark()),
            }));
            break;
        }
    }
    const properties = [];
    const sections = [];
    const modifiers = [];
    const children = [];
    while (!p.eof()) {
        p.skipWsAndComments();
        if (p.peek() === "}") {
            p.advance();
            break;
        }
        if (p.peek() === "@") {
            modifiers.push(parseModifierBlock(p));
            continue;
        }
        const memberStart = p.mark();
        const ident = p.readIdent(false, true);
        if (!ident) {
            p.diagnostics.push(makeDiagnostic("HTMA-E101", `Unexpected token '${p.peek() || "EOF"}' inside node '${kind}${id ? ` #${id}` : ""}'.`, {
                sourceSpan: p.spanFrom(memberStart),
            }));
            p.skipToNextLineOrBrace();
            continue;
        }
        p.skipWsAndComments(true);
        if (p.peek() === ":") {
            p.advance();
            const valueRaw = p.readValueUntilEndOfEntry();
            properties.push({ key: ident, valueRaw, line: memberStart.line, span: p.spanFrom(memberStart) });
            p.consumeOptionalSeparator();
        }
        else if (SECTION_NAMES.has(ident) && p.peek() === "{") {
            sections.push(parseSectionBlock(p, ident, memberStart));
        }
        else {
            children.push(parseNodeWithKind(p, ident, memberStart));
        }
    }
    return {
        type: "node",
        kind,
        id,
        inlineArg,
        bindExpr,
        implements: implementsList,
        properties,
        sections,
        modifiers,
        children,
        span: p.spanFrom(start),
    };
}
function parseContainerDecl(p, declType, start) {
    p.skipWsAndComments(true);
    const name = p.readIdent(false, true);
    p.expectChar("{", `to open ${declType} '${name}'`);
    const properties = [];
    const sections = [];
    const states = [];
    const body = [];
    while (!p.eof()) {
        p.skipWsAndComments();
        if (p.peek() === "}") {
            p.advance();
            break;
        }
        const memberStart = p.mark();
        const ident = p.readIdent(false, true);
        if (!ident) {
            p.diagnostics.push(makeDiagnostic("HTMA-E101", `Unexpected token '${p.peek() || "EOF"}' in ${declType} '${name}'.`, {
                sourceSpan: p.spanFrom(memberStart),
            }));
            p.skipToNextLineOrBrace();
            continue;
        }
        p.skipWsAndComments(true);
        if (ident === "state" && p.peek() !== ":" && p.peek() !== "{") {
            states.push(parseStateDecl(p, memberStart));
            continue;
        }
        if (p.peek() === ":") {
            p.advance();
            const valueRaw = p.readValueUntilEndOfEntry();
            properties.push({ key: ident, valueRaw, line: memberStart.line, span: p.spanFrom(memberStart) });
            p.consumeOptionalSeparator();
        }
        else if (SECTION_NAMES.has(ident) && p.peek() === "{") {
            sections.push(parseSectionBlock(p, ident, memberStart));
        }
        else {
            body.push(parseNodeWithKind(p, ident, memberStart));
        }
    }
    return {
        type: declType,
        name,
        properties,
        sections,
        states,
        body,
        span: p.spanFrom(start),
    };
}
export function parseHtma(source, file = "input.htma") {
    const p = new ParserState(source, file);
    let moduleName = "unnamed";
    let version;
    const imports = [];
    const declarations = [];
    while (!p.eof()) {
        p.skipWsAndComments();
        if (p.eof())
            break;
        const start = p.mark();
        const kw = p.readIdent(false, true);
        if (kw === "module") {
            p.skipWsAndComments(true);
            moduleName = p.readIdent(true, true);
            p.skipWsAndComments(true);
            if (p.peek() !== "\n" && p.peek() !== "") {
                const nextKw = p.readIdent(false, true);
                if (nextKw === "version") {
                    p.skipWsAndComments(true);
                    let ver = "";
                    while (!p.eof() && /[0-9A-Za-z.\-+]/.test(p.peek()))
                        ver += p.advance();
                    version = ver;
                }
            }
            continue;
        }
        if (kw === "import") {
            p.skipWsAndComments(true);
            const pathStr = p.readString();
            p.skipWsAndComments(true);
            const asKw = p.readIdent(false, false);
            if (asKw !== "as") {
                p.diagnostics.push(makeDiagnostic("HTMA-E101", `Expected 'as' in import declaration, got '${asKw}'.`, {
                    sourceSpan: p.spanFrom(start),
                }));
            }
            p.skipWsAndComments(true);
            const alias = p.readIdent(false, false);
            imports.push({ path: pathStr, alias, span: p.spanFrom(start) });
            continue;
        }
        if (kw === "tokens") {
            p.skipWsAndComments(true);
            const name = p.readIdent(false, true);
            const entries = parseTokenValue(p);
            const decl = {
                type: "tokens",
                name,
                entries: (entries && typeof entries === "object" && !Array.isArray(entries)
                    ? entries
                    : {}),
                span: p.spanFrom(start),
            };
            declarations.push(decl);
            continue;
        }
        if (kw === "contract") {
            p.skipWsAndComments(true);
            const name = p.readIdent(false, true);
            p.expectChar("{", `to open contract '${name}'`);
            const sections = [];
            while (!p.eof()) {
                p.skipWsAndComments();
                if (p.peek() === "}") {
                    p.advance();
                    break;
                }
                const sStart = p.mark();
                const sName = p.readIdent(false, true);
                if (SECTION_NAMES.has(sName)) {
                    sections.push(parseSectionBlock(p, sName, sStart));
                }
                else {
                    p.diagnostics.push(makeDiagnostic("HTMA-E101", `Unexpected section '${sName}' in contract '${name}'.`, {
                        sourceSpan: p.spanFrom(sStart),
                    }));
                    p.skipToNextLineOrBrace();
                }
            }
            const decl = { type: "contract", name, sections, span: p.spanFrom(start) };
            declarations.push(decl);
            continue;
        }
        if (kw === "component" || kw === "screen") {
            declarations.push(parseContainerDecl(p, kw, start));
            continue;
        }
        if (kw === "unsafe-host") {
            p.skipWsAndComments(true);
            const name = p.readIdent(false, true);
            p.expectChar("{", `to open unsafe-host '${name}'`);
            const properties = [];
            const sections = [];
            while (!p.eof()) {
                p.skipWsAndComments();
                if (p.peek() === "}") {
                    p.advance();
                    break;
                }
                const mStart = p.mark();
                const ident = p.readIdent(false, true);
                p.skipWsAndComments(true);
                if (p.peek() === ":") {
                    p.advance();
                    properties.push({
                        key: ident,
                        valueRaw: p.readValueUntilEndOfEntry(),
                        line: mStart.line,
                        span: p.spanFrom(mStart),
                    });
                    p.consumeOptionalSeparator();
                }
                else if (SECTION_NAMES.has(ident)) {
                    sections.push(parseSectionBlock(p, ident, mStart));
                }
                else {
                    p.skipToNextLineOrBrace();
                }
            }
            const decl = {
                type: "unsafe-host",
                name,
                properties,
                sections,
                span: p.spanFrom(start),
            };
            declarations.push(decl);
            continue;
        }
        p.diagnostics.push(makeDiagnostic("HTMA-E101", `Unexpected top-level token '${kw || p.peek()}'.`, {
            sourceSpan: p.spanFrom(start),
        }));
        p.skipToNextLineOrBrace();
    }
    return {
        ast: {
            astVersion: AST_VERSION,
            module: moduleName,
            ...(version ? { version } : {}),
            imports,
            declarations,
        },
        diagnostics: p.diagnostics,
    };
}

