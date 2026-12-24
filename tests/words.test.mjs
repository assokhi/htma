import assert from "node:assert/strict";
import test from "node:test";
import { STARTER_TEMPLATES } from "../htma/templates.mjs";
import { compileHtmaApp } from "../htma/v2-compiler.mjs";
import { listHtmaText, setHtmaText } from "../htma/variants.mjs";

const read = (src) => { const m = compileHtmaApp(src).model; return { m, text: Object.fromEntries(listHtmaText(m).flatMap((g) => g.fields.map((f) => [f.path, f.value]))) }; };
const nasty = `Tom's "best" {deal} | 50% // http://x.co \\ }`;

test("every text field on every template can be changed without disturbing the others", () => {
  for (const t of Object.values(STARTER_TEMPLATES)) {
    const before = read(t.source);
    for (const path of Object.keys(before.text)) {
      for (const value of ["Fresh bread", nasty, ""]) {
        const after = read(setHtmaText(t.source, path, value));
        for (const [k, v] of Object.entries(before.text)) if (k !== path) assert.equal(after.text[k], v, `${t.id}: ${path} changed ${k}`);
        assert.equal(after.m.products.length, before.m.products.length);
        if (value === "Fresh bread" && !/price|cat$/.test(path)) assert.equal(after.text[path], value, `${t.id}: ${path}`);
        if (value === nasty && !/price|cat$|nav|links/.test(path)) assert.match(after.text[path], /^Tom's “best” .*deal.* 50% .*x\.co/, `${t.id}: ${path}`);
      }
    }
  }
});

test("items can be added and removed, and filter buttons follow the categories", () => {
  const src = STARTER_TEMPLATES.restaurant.source, n = read(src).m.products.length;
  let next = setHtmaText(src, "product.add");
  next = setHtmaText(next, `product.${n}.cat`, "Hot Drinks");
  next = setHtmaText(next, `product.${n}.price`, "$1,250.50");
  let { m } = read(next);
  assert.equal(m.products.length, n + 1);
  assert.equal(m.products[n].name, "New item");
  assert.equal(m.products[n].price, 1250.5);
  assert.ok(m.filters.includes("Hot drinks"));
  assert.equal(m.filters[0], read(src).m.filters[0]);
  next = setHtmaText(next, `product.${n}.remove`);
  ({ m } = read(next));
  assert.equal(m.products.length, n);
  assert.ok(!m.filters.includes("Hot drinks"));
  assert.throws(() => setHtmaText(src, "product.99.name", "x"));
  assert.throws(() => setHtmaText(src, "theme.bg", "x"));
});
