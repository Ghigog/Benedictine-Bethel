import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: here,
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  webpack(config) {
    config.resolve.alias = { ...(config.resolve.alias || {}), "@": path.join(here, "src") };
    return config;
  },
};
export default nextConfig;
