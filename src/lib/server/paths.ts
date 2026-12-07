import path from "node:path";
import fs from "node:fs";

export function dataDir(): string {
  const d = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
  fs.mkdirSync(d, { recursive: true });
  return d;
}

export function vaultDir(): string {
  const d = path.join(dataDir(), "vault");
  fs.mkdirSync(d, { recursive: true });
  return d;
}

export const COURSES = "03_Courses";
export const ASSETS = "05_Assets";
export const SOURCES = "06_Sources";

/** Resolve a vault-relative path and refuse anything that escapes the vault. */
export function safeVaultPath(rel: string): string {
  const root = vaultDir();
  const full = path.resolve(root, rel.replace(/^\/+/, ""));
  if (full !== root && !full.startsWith(root + path.sep)) throw new Error("Path outside vault");
  return full;
}

export function toRel(full: string): string {
  return path.relative(vaultDir(), full).split(path.sep).join("/");
}
