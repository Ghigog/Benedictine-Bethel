/* File the books (PDF, EPUB) in a folder from this machine into the Archive: npm run import-books -- ../my-library */
import { importFolder } from "../src/lib/server/importer";

(async () => {
  const r = await importFolder(process.argv[2] || ".");
  console.log(`Filed ${r.books} books in the Library: ${r.titles.join("; ") || "none"}.`);
})();
