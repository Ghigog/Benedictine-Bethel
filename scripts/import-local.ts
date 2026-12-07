/* File a folder of sources from this machine into the Archive: npm run import-sources -- ../my-library */
import { importFolder } from "../src/lib/server/importer";

(async () => {
  const r = await importFolder(process.argv[2] || ".");
  console.log(`Filed ${r.sources} sources in the Archive. Drawers: ${r.drawers.join(", ") || "none"}.`);
})();
