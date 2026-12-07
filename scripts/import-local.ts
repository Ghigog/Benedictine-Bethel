/* Import a vault or a folder of sources on this machine: npm run import-vault -- ../my-vault */
import { importFolder } from "../src/lib/server/importer";

(async () => {
  const dir = process.argv[2] || "..";
  const r = await importFolder(dir);
  if (r.sources) console.log(`Filed ${r.sources} sources in the Archive. Drawers: ${r.drawers.join(", ")}.`);
  else console.log(`Imported ${r.files} files. Courses: ${r.courses.join(", ")}. Credited ${r.credited} finished lessons.`);
})();
