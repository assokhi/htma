import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { copyUsedImages } from "../htma/media.mjs";
import { startStudioServer } from "../htma/studio.mjs";
import { STARTER_TEMPLATES } from "../htma/templates.mjs";
import { compileHtmaApp } from "../htma/v2-compiler.mjs";
import { setHtmaImage } from "../htma/variants.mjs";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("photos can be set and removed everywhere without touching other content", () => {
  for (const t of Object.values(STARTER_TEMPLATES)) {
    const before = compileHtmaApp(t.source).model;
    const targets = ["hero", "promo", ...before.products.map((_, i) => `product:${i}`)].filter((x) => x.includes(":") || before[x]);
    let src = targets.reduce((s, x) => setHtmaImage(s, x, "images/a-1.jpg", 'A "nice" photo'), t.source);
    const on = compileHtmaApp(src).model;
    for (const m of [on.hero, on.promo].filter(Boolean)) assert.equal(m.image, "images/a-1.jpg");
    assert.ok(on.products.every((p) => p.image === "images/a-1.jpg"), t.id);
    src = targets.reduce((s, x) => setHtmaImage(s, x, ""), src);
    const off = compileHtmaApp(src).model;
    assert.deepEqual(off.products, before.products.map((p) => ({ ...p, image: "" })), t.id);
    assert.equal(off.hero.title, before.hero.title);
  }
  assert.throws(() => setHtmaImage(STARTER_TEMPLATES.store?.source ?? Object.values(STARTER_TEMPLATES)[0].source, "hero", 'images/x.jpg"\nbad: 1'));
});

test("studio photos: upload, stock search, place, serve, export; bad input is refused", async () => {
  const dir = mkdtempSync(join(tmpdir(), "htma-media-"));
  process.env.HTMA_HOME = join(dir, "home");
  const file = join(dir, "site.app.htma");
  writeFileSync(file, Object.values(STARTER_TEMPLATES)[0].source);
  const realFetch = globalThis.fetch;
  let searches = 0;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith("http://127.0.0.1")) return realFetch(url, opts);
    if (u.includes("/images/?")) {
      searches++;
      if (u.includes("busy")) return new Response("{}", { status: 429 });
      if (u.includes("rawpixel")) return Response.json({ results: [] });
      return Response.json({ results: [{ id: "abc", title: "Warm Bread", license: "cc0", creator: "Sam", foreign_landing_url: "https://example.org/p", width: 9, height: 6 }] });
    }
    if (u === "https://api.openverse.org/v1/images/abc/thumb/?full_size=true") return new Response(PNG);
    throw new Error("unexpected request " + u);
  };
  const server = startStudioServer(file, 0);
  await new Promise((ok) => server.once("listening", ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, body, headers = {}) => { const r = await fetch(base + path, { method: "POST", body: Buffer.isBuffer(body) ? body : JSON.stringify(body), headers }); return { status: r.status, ...(await r.json()) }; };
  try {
    const up = await post("/api/media/upload?name=..%2F..%2FMy%20Shop.svg", PNG);
    assert.match(up.file, /^my-shop-[0-9a-f]{8}\.png$|^[a-z0-9-]+\.png$/);
    assert.deepEqual(readdirSync(join(dir, "images")), [up.file]);
    assert.equal((await post("/api/media/upload?name=x.png", Buffer.from("<svg onload=alert(1)>"))).ok, false);
    assert.equal((await post("/api/media/upload?name=x.png", PNG, { origin: "https://evil.example" })).status, 403);

    assert.match((await post("/api/media/place", { places: [{ target: "hero", stock: "https://evil.example/x" }] })).error, /Search again/);
    assert.match((await post("/api/media/place", { places: [{ target: "hero", file: "../site.app.htma" }] })).error, /isn't in the images/);
    assert.match((await post("/api/media/search", { q: "busy" })).error, /10 new searches a day/);

    const found = await post("/api/media/search", { q: " Bread " });
    assert.equal((await post("/api/media/search", { q: "bread" })).hits.length, 1);
    assert.equal(searches, 3, "thin results are topped up once, and a repeated search is served from disk");
    const put = await post("/api/media/place", { places: [{ target: "hero", stock: found.hits[0].id }, { target: "product:1", file: up.file }] });
    assert.equal(put.ok, true);
    const heroPath = put.placed[0].path;
    const page = await (await fetch(`${base}/app/index.html`)).text();
    assert.ok(page.includes(`src="${heroPath}"`));
    const img = await fetch(`${base}/app/${heroPath}`);
    assert.equal(img.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await img.arrayBuffer()), PNG);
    assert.equal((await fetch(`${base}/app/images/credits.json`)).status, 404);

    const { slots } = await (await fetch(`${base}/api/media`)).json();
    assert.equal(slots.find((s) => s.id === "product:1").image, `images/${up.file}`);

    await post("/api/media/place", { places: [{ target: "product:1" }] });
    const src = await (await fetch(`${base}/api/source`)).text();
    assert.equal(copyUsedImages(src, join(dir, "images"), join(dir, "site")), 1);
    assert.equal(existsSync(join(dir, "site", heroPath)), true);
    assert.equal(Object.values(JSON.parse(readFileSync(join(dir, "site/images/credits.json"), "utf8")))[0].creator, "Sam");
  } finally {
    server.close(); server.closeAllConnections();
    globalThis.fetch = realFetch;
  }
});
