// Excalidraw fetches its fonts at run time. Serve them from Bethel itself (public/excalidraw/fonts)
// so a board never depends on someone else's CDN. Runs before dev and build.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = path.join(root, "node_modules/@excalidraw/excalidraw/dist/prod/fonts");
const to = path.join(root, "public/excalidraw/fonts");
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
console.log(`Excalidraw fonts copied to ${path.relative(root, to)}`);
