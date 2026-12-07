import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { vaultDir } from "./paths";

/** Zip the whole vault so it opens in Obsidian as-is. */
export async function exportZip(): Promise<Buffer> {
  const zip = new JSZip();
  const root = vaultDir();
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (e.isDirectory()) walk(full);
      else zip.file(`University/${rel}`, fs.readFileSync(full));
    }
  };
  walk(root);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
}
