/* Bring a local Obsidian study vault's courses into the app: npm run import-vault -- ../Dylan-Growcoot-University */
import { importFolder } from "../src/lib/server/importer";

(async () => {
  const r = await importFolder(process.argv[2] || ".", "vault");
  console.log(`Brought in: ${r.courses?.join(", ") || "nothing new"}. ${r.lessons} lessons, ${r.credited} already finished and credited.`);
  if (r.skipped?.length) console.log(`Already here, left alone: ${r.skipped.join(", ")}.`);
})();
