import fs from "node:fs";
import path from "node:path";
import { toRel, vaultDir } from "./paths";

const IMG = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
let cache: { at: number; map: Map<string, string> } | null = null;

/** Map of image file name -> vault-relative path, like Obsidian's shortest-path link resolution. */
export function assetIndex(): Map<string, string> {
  if (cache && Date.now() - cache.at < 5000) return cache.map;
  const map = new Map<string, string>();
  const walk = (dir: string, depth: number) => {
    if (depth > 6) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith(".")) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, depth + 1);
      else if (IMG.test(e.name) && !map.has(e.name)) map.set(e.name, toRel(full));
    }
  };
  walk(vaultDir(), 0);
  cache = { at: Date.now(), map };
  return map;
}

export function assetUrlFor(name: string): string | null {
  const rel = assetIndex().get(name) || assetIndex().get(path.basename(name));
  return rel ? `/api/file?path=${encodeURIComponent(rel)}` : null;
}

export function invalidateAssets() {
  cache = null;
}
