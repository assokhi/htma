import test from "node:test";
import assert from "node:assert/strict";
import { AXES, DESIGNS, describe, learn, nextPair, readIdea, recommend, score, startTaste, writeBrief } from "./taste.mjs";

const axis = (v, id) => v[AXES.findIndex((a) => a.id === id)];
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test("reads a rough idea, including what people do not want", () => {
  const r = readIdea("i want a coffee shop site, cozy but not boring");
  assert.equal(r.kind, "restaurant");
  assert.deepEqual(r.heard, ["cozy", "not boring"]);
  assert.ok(axis(r.hint, "warmth") > 0 && axis(r.hint, "energy") > 0);
  assert.ok(axis(readIdea("cosy but not old fashioned").hint, "type") < 0);
  assert.ok(axis(readIdea("not too dark").hint, "tone") < 0);
  assert.equal(readIdea("asdf qwer").kind, null);
});

// People simulated with hidden tastes. They weigh axes differently and make mistakes,
// which the model does not know about. Score = share of all designs the top pick beats.
export function simulate({ people = 150, rounds = 10, pick = "smart", seed = 7 } = {}) {
  const r = rng(seed), out = [];
  for (let n = 0; n < people; n++) {
    const taste = AXES.map(() => r() * 2 - 1), weight = AXES.map(() => 0.3 + r() * 1.4);
    const likes = (x) => -x.reduce((s, v, i) => s + weight[i] * (v - taste[i]) ** 2, 0);
    let s = startTaste();
    for (let k = 0; k < rounds; k++) {
      const any = () => DESIGNS[Math.floor(r() * DESIGNS.length)];
      const pair = pick === "smart" ? nextPair(s, r) : [any(), any()];
      s = learn(s, pair, r() < 1 / (1 + Math.exp(-(likes(pair[0].x) - likes(pair[1].x)))) ? "a" : "b");
    }
    const mine = likes(recommend(s, 1)[0].x);
    let beaten = 0;
    for (const d of DESIGNS) if (likes(d.x) < mine) beaten++;
    out.push(beaten / DESIGNS.length);
  }
  return out.reduce((a, b) => a + b, 0) / people;
}

test("picks beat guessing for simulated people with hidden tastes", () => {
  const none = simulate({ rounds: 0 }), ten = simulate({ rounds: 10 });
  assert.ok(ten > none + 0.1, `no picks ${none.toFixed(2)}, ten picks ${ten.toFixed(2)}`);
});

test("picks can overrule what someone wrote", () => {
  let s = startTaste({ idea: "dark and moody" });
  const r = rng(3);
  assert.ok(axis(s.mean, "tone") > 0.5);
  for (let k = 0; k < 12; k++) { const p = nextPair(s, r); s = learn(s, p, p[0].x[0] <= p[1].x[0] ? "a" : "b"); }
  assert.ok(axis(s.mean, "tone") < 0, String(axis(s.mean, "tone")));
});

test("gives three different designs and a brief with real values", () => {
  const s = startTaste({ idea: "calm yoga site", feelings: ["Calm"] });
  const top = recommend(s);
  assert.equal(new Set(top.map((d) => d.preset + d.look.hero)).size, 3);
  const light = recommend(startTaste({ idea: "light, warm, cosy" }));
  assert.ok(light.every((d) => axis(d.x, "tone") < 0), "variety must not bring in a clashing design");
  const brief = writeBrief({ idea: "calm yoga site", age: "60+" }, s, top[0]);
  assert.match(brief, /background #[0-9A-F]{6}/i);
  assert.match(brief, /18px/);
  assert.ok(!/undefined|NaN/.test(brief));
  assert.throws(() => learn(s, top, "maybe"));
  assert.equal(describe(learn(s, top, "neither")).length, AXES.length);
});
