import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { SOURCES, vaultDir } from "./paths";
import { UNSORTED } from "./sources";
import { invalidateAssets } from "./assets";

const SKIP = /^(\.obsidian|\.git|\.trash|\.github|node_modules)(\/|$)/;

function keep(rel: string): boolean {
  if (!rel || rel.endsWith("/")) return false;
  if (SKIP.test(rel)) return false;
  if (rel.split("/").some((p) => p.startsWith(".") || p === "__MACOSX")) return false;
  return true;
}

function writeRel(rel: string, data: Buffer) {
  const root = vaultDir();
  const full = path.resolve(root, rel);
  if (!full.startsWith(root + path.sep)) return; // zip-slip guard
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, data);
}

export type ImportResult = { sources: number; drawers: string[] };

type Entry = { rel: string; read: () => Promise<Buffer> | Buffer };

const SOURCE_OK = /\.(pdf|md|markdown|txt|png|jpe?g|webp|gif)$/i;
const clean = (seg: string) => seg.replace(/[^\w .()\-&,']/g, "_").trim().slice(0, 100) || "file";

/**
 * Everything imported is source material: every PDF, note, Markdown, text or image file is filed
 * in the Archive, one drawer per top-level folder, ready for the Drafting Table. Courses only ever
 * come from the Drafting Table.
 */
async function ingest(entries: Entry[]): Promise<ImportResult> {
  let sources = 0;
  const drawers = new Set<string>();
  for (const e of entries) {
    if (!keep(e.rel) || !SOURCE_OK.test(e.rel)) continue;
    const parts = e.rel.split("/");
    const drawer = parts.length > 1 ? clean(parts[0]) : UNSORTED;
    const name = (parts.length > 1 ? parts.slice(1) : parts).map(clean).join(" - ");
    writeRel(`${SOURCES}/${drawer}/${name}`, await e.read());
    drawers.add(drawer);
    sources++;
  }
  invalidateAssets();
  return { sources, drawers: [...drawers].sort() };
}

/** Import from a .zip (a GitHub archive or a zipped folder of sources). */
export async function importZip(buf: Buffer): Promise<ImportResult> {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  // GitHub archives and zipped folders wrap everything in one top folder: strip it
  const tops = new Set(names.map((n) => n.split("/")[0]));
  const strip = tops.size === 1 && names.every((n) => n.includes("/")) ? [...tops][0] + "/" : "";
  return ingest(names.map((n) => ({ rel: strip && n.startsWith(strip) ? n.slice(strip.length) : n, read: () => zip.files[n].async("nodebuffer") })));
}

/** Import from a folder on the server (development, or sources checked out on the instance). */
export async function importFolder(dir: string): Promise<ImportResult> {
  const root = path.resolve(dir);
  const entries: Entry[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (e.isDirectory()) {
        if (!SKIP.test(rel + "/") && !e.name.startsWith(".")) walk(full);
      } else entries.push({ rel, read: () => fs.readFileSync(full) });
    }
  };
  walk(root);
  return ingest(entries);
}

export async function importGithub(repo: string, branch = "", token?: string): Promise<ImportResult> {
  const clean = repo.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(clean)) throw new Error("Use the form owner/repository.");
  const tok = token?.trim();
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "benedictine-bethel" };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  const gh = (p: string) => fetch(`https://api.github.com${p}`, { headers, redirect: "follow" });

  // Check each step so the message says exactly what went wrong.
  if (tok) {
    const me = await gh("/user");
    if (me.status === 401) throw new Error("GitHub didn't accept the token. It may be mistyped, expired or revoked. Create a new one and paste it again.");
  }
  const info = await gh(`/repos/${clean}`);
  if (info.status === 403 && info.headers.get("x-ratelimit-remaining") === "0")
    throw new Error(tok ? "GitHub's rate limit is used up for now. Try again in an hour." : "GitHub's limit for requests without a token is used up. Add a token, or try again in an hour.");
  if (info.status === 404 || info.status === 403) {
    if (!tok) throw new Error(`GitHub can't find ${clean}. If it's private, add a token with read access to it.`);
    throw new Error(
      `The token works, but it can't see ${clean}. In the token's settings, set Resource owner to ${clean.split("/")[0]}, choose "Only select repositories" and add ${clean.split("/")[1]}, and give Repository permissions > Contents: Read-only. Also check the spelling of the repository name.`,
    );
  }
  if (!info.ok) throw new Error(`GitHub answered ${info.status} when looking up ${clean}. Try again in a minute.`);
  const meta = (await info.json()) as { default_branch?: string };
  const ref = branch.trim() || meta.default_branch || "main";

  const br = await gh(`/repos/${clean}/branches/${encodeURIComponent(ref)}`);
  if (br.status === 404) throw new Error(`${clean} has no branch called "${ref}". Its main branch is "${meta.default_branch}". Leave the branch box empty to use it.`);

  const res = await gh(`/repos/${clean}/zipball/${encodeURIComponent(ref)}`);
  if (res.status === 404 || res.status === 403)
    throw new Error(`The token can see ${clean} but can't download its files. Give it Repository permissions > Contents: Read-only.`);
  if (!res.ok) throw new Error(`GitHub answered ${res.status} when downloading ${clean}. Try again in a minute.`);
  return importZip(Buffer.from(await res.arrayBuffer()));
}
