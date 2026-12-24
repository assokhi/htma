// Photos for the studio: free stock search, download to disk, and checks on uploaded files.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join } from "node:path";

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const IMAGE_TYPES = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif" };
const DAY = 864e5;
// Lives in the home folder so the key can never be committed with a project.
const home = () => process.env.HTMA_HOME || join(homedir(), ".htma");
const keyFile = () => join(home(), "pixabay-key");
const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return fallback; } };

const pixabayKey = () => { try { return readFileSync(keyFile(), "utf8").trim(); } catch { return ""; } };
export const stockSource = () => (pixabayKey() ? "Pixabay" : "Openverse");

// The browser only ever sends an id back, so it cannot make this server fetch an arbitrary address.
const known = new Map();

async function get(url, what) {
  let res;
  try { res = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { "user-agent": "htma-studio" } }); }
  catch { throw new Error(`Couldn't reach ${what}. Check your internet connection and try again.`); }
  if (res.status === 429) {
    throw new Error(what === "Openverse"
      ? "Openverse allows about 10 new searches a day without an account, and today's are used up. Add a free Pixabay key below to keep searching, or use your own photos."
      : `${what} is getting too many requests. Wait a minute and try again.`);
  }
  return res;
}

const SOURCES = {
  async Pixabay(q, key) {
    const res = await get(`https://pixabay.com/api/?${new URLSearchParams({ key, q, image_type: "photo", safesearch: "true", per_page: "30" })}`, "Pixabay");
    if (!res.ok) throw new Error(res.status === 400 ? "Pixabay didn't accept that key. Copy it again from your Pixabay account." : `Pixabay had a problem (${res.status}). Try again later.`);
    return (await res.json()).hits.map((h) => ({
      id: `pixabay-${h.id}`, title: h.tags, creator: h.user, license: "Pixabay Content License", page: h.pageURL,
      thumb: h.webformatURL.replace("_640", "_340"), url: h.largeImageURL, w: h.imageWidth, h: h.imageHeight,
    }));
  },
  async Openverse(q) {
    // Public-domain only, so nothing on the finished site needs a credit line.
    const from = async (source) => {
      const res = await get(`https://api.openverse.org/v1/images/?${new URLSearchParams({ q, license: "cc0,pdm", source, page_size: "20" })}`, "Openverse");
      if (!res.ok) throw new Error(`Openverse had a problem (${res.status}). Try again later.`);
      return (await res.json()).results;
    };
    // StockSnap is modern photography. Rawpixel mixes in century-old archive pictures, so it only tops up thin results.
    const found = await from("stocksnap");
    if (found.length < 8) found.push(...(await from("rawpixel").catch(() => [])));
    return found.map((r) => ({
      id: `openverse-${r.id}`, title: r.title || q, creator: r.creator || "", license: r.license.toUpperCase(), page: r.foreign_landing_url,
      thumb: `https://api.openverse.org/v1/images/${r.id}/thumb/`, url: `https://api.openverse.org/v1/images/${r.id}/thumb/?full_size=true`, w: r.width, h: r.height,
    }));
  },
};

export async function searchStock(query) {
  const q = String(query ?? "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 100);
  if (!q) throw new Error("Type what the photo should show, like bakery or yoga.");
  const source = stockSource();
  const file = join(home(), "stock", createHash("sha1").update(`${source}|${q}`).digest("hex") + ".json");
  const saved = readJson(file, null);
  let hits = saved && Date.now() - saved.at < (source === "Pixabay" ? DAY : 30 * DAY) ? saved.hits : null;
  if (!hits) {
    hits = await SOURCES[source](q, pixabayKey());
    mkdirSync(join(home(), "stock"), { recursive: true });
    writeFileSync(file, JSON.stringify({ at: Date.now(), hits }));
  }
  for (const h of hits) known.set(h.id, h);
  return { source, hits };
}

export async function setPixabayKey(raw) {
  const key = String(raw ?? "").trim();
  if (!key) { rmSync(keyFile(), { force: true }); return; }
  if (!/^[\w-]{10,80}$/.test(key)) throw new Error("That doesn't look like a Pixabay key.");
  await SOURCES.Pixabay("flowers", key);
  mkdirSync(home(), { recursive: true });
  writeFileSync(keyFile(), key, { mode: 0o600 });
}

// Trust the bytes, not the file name. SVG is refused because it can carry scripts.
function imageExt(b) {
  const at = (from, to) => b.toString("latin1", from, to);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ".jpg";
  if (at(0, 8) === "\x89PNG\r\n\x1a\n") return ".png";
  if (at(0, 4) === "GIF8") return ".gif";
  if (at(0, 4) === "RIFF" && at(8, 12) === "WEBP") return ".webp";
  if (at(4, 12) === "ftypavif") return ".avif";
  return "";
}

export function saveImage(dir, bytes, name, credit) {
  const ext = imageExt(bytes);
  if (!ext) throw new Error("That file isn't a photo this can use. Use JPG, PNG, WebP, GIF or AVIF.");
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error("That photo is over 20 MB. Use a smaller one.");
  const words = String(name ?? "").replace(/\.\w+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "photo";
  const file = `${words}-${createHash("sha1").update(bytes).digest("hex").slice(0, 8)}${ext}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, file), bytes);
  if (credit) {
    const list = join(dir, "credits.json");
    writeFileSync(list, JSON.stringify({ ...readJson(list, {}), [file]: credit }, null, 2));
  }
  return file;
}

export async function downloadStock(dir, id) {
  const hit = known.get(id);
  if (!hit) throw new Error("Search again, then pick the photo.");
  const res = await get(hit.url, id.startsWith("pixabay") ? "Pixabay" : "the photo service");
  if (!res.ok) throw new Error("That photo couldn't be downloaded. Pick another one.");
  if (Number(res.headers.get("content-length")) > MAX_IMAGE_BYTES) throw new Error("That photo is over 20 MB. Pick another one.");
  const { title, creator, license, page } = hit;
  return { file: saveImage(dir, Buffer.from(await res.arrayBuffer()), title, { title, creator, license, page }), title };
}

export const listImages = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => IMAGE_TYPES[extname(f)]) : []);

// Copies only the photos the page uses, plus where they came from.
export function copyUsedImages(source, fromDir, outDir) {
  const used = listImages(fromDir).filter((f) => source.includes(`images/${f}`));
  if (!used.length) return 0;
  const to = join(outDir, "images"), credits = readJson(join(fromDir, "credits.json"), {});
  mkdirSync(to, { recursive: true });
  for (const f of used) copyFileSync(join(fromDir, f), join(to, f));
  const mine = Object.fromEntries(used.filter((f) => credits[f]).map((f) => [f, credits[f]]));
  if (Object.keys(mine).length) writeFileSync(join(to, "credits.json"), JSON.stringify(mine, null, 2));
  return used.length;
}
