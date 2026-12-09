// Writes capacitor.config.json with the app's address.
// The address comes from BETHEL_URL, or else ../shell.config.json.
import fs from "node:fs";

const shared = JSON.parse(fs.readFileSync(new URL("../shell.config.json", import.meta.url), "utf8"));
const url = (process.env.BETHEL_URL || shared.url || "").trim().replace(/\/+$/, "");
if (!/^https:\/\//.test(url)) {
  console.error("Set BETHEL_URL (or url in shells/shell.config.json) to the app's https address.");
  process.exit(1);
}

const config = {
  appId: "app.benedictinebethel",
  appName: "Bethel",
  webDir: "www",
  server: { url, cleartext: false },
  android: { allowMixedContent: false },
};
fs.writeFileSync(new URL("./capacitor.config.json", import.meta.url), JSON.stringify(config, null, 2) + "\n");
console.log(`Android shell points at ${url}`);
