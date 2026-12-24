import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { startStudioServer } from "../htma/studio.mjs";
import { STARTER_TEMPLATES } from "../htma/templates.mjs";

test("sites: created, saved after every change, switched without losing work, never overwritten", async () => {
  const dir = mkdtempSync(join(tmpdir(), "htma-sites-"));
  process.env.HTMA_SITES = join(dir, "sites");
  const server = startStudioServer(undefined, 0);
  await new Promise((ok) => server.once("listening", ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (p) => (await fetch(base + p)).json();
  const post = async (p, body, headers = {}) => { const r = await fetch(base + p, { method: "POST", body: JSON.stringify(body), headers }); return { status: r.status, ...(await r.json()) }; };
  const disk = (site) => readFileSync(join(dir, "sites", site, "site.app.htma"), "utf8");
  try {
    assert.equal((await get("/api/source?meta=1")).isExample, true);
    const source = STARTER_TEMPLATES.restaurant.source;
    const one = await post("/api/sites/open", { name: "Rosa's Oven", source, idea: "cosy bakery" });
    assert.equal(one.site, "rosas-oven");
    assert.equal((await get("/api/source?meta=1")).idea, "cosy bakery");
    await post("/api/text", { path: "hero.title", value: "Warm bread by seven" });
    await get("/api/sites"); // the save happens right after the reply above
    assert.match(disk("rosas-oven"), /Warm bread by seven/);

    const two = await post("/api/sites/open", { name: "Rosa's Oven", source });
    assert.equal(two.site, "rosas-oven-2");
    assert.doesNotMatch(disk("rosas-oven-2"), /Warm bread/);
    await post("/api/sites/open", { site: "rosas-oven" });
    assert.match((await get("/api/source?meta=1")).source, /Warm bread by seven/);
    assert.deepEqual((await get("/api/sites")).sites.sort(), ["rosas-oven", "rosas-oven-2"]);

    await post("/api/export", {});
    assert.match(readFileSync(join(dir, "sites/rosas-oven/website/index.html"), "utf8"), /Warm bread by seven/);

    assert.equal((await post("/api/sites/open", { site: "../x" })).ok, false);
    assert.equal((await post("/api/sites/open", { name: "bad", source: "app X {" })).ok, false);
    assert.equal(existsSync(join(dir, "sites", "bad")), false);
    assert.equal((await post("/api/text", { path: "brand", value: "x" }, { origin: "https://evil.example" })).status, 403);
    for (const p of ["/taste/..%2fhtma/cli.mjs", "/htma/../README.md", "/taste/none.html"]) assert.equal((await fetch(base + p)).status, 404, p);
  } finally { server.close(); server.closeAllConnections(); }

  // A file opened by hand is only written when someone presses Save.
  const file = join(dir, "own.app.htma");
  writeFileSync(file, STARTER_TEMPLATES.restaurant.source);
  const second = startStudioServer(file, 0);
  await new Promise((ok) => second.once("listening", ok));
  const b2 = `http://127.0.0.1:${second.address().port}`;
  try {
    await fetch(`${b2}/api/text`, { method: "POST", body: JSON.stringify({ path: "brand", value: "Changed" }) });
    assert.equal(readFileSync(file, "utf8"), STARTER_TEMPLATES.restaurant.source);
    const refused = await (await fetch(`${b2}/api/sites/open`, { method: "POST", body: JSON.stringify({ site: "rosas-oven" }) })).json();
    assert.match(refused.error, /Save own\.app\.htma first/);
  } finally { second.close(); second.closeAllConnections(); }
});
