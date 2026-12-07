/* Import a vault folder on this machine: npm run import-vault -- ../ */
import { importFolder } from "../src/lib/server/importer";

const dir = process.argv[2] || "..";
const r = importFolder(dir);
console.log(`Imported ${r.files} files. Courses: ${r.courses.join(", ")}. Credited ${r.credited} finished lessons.`);
