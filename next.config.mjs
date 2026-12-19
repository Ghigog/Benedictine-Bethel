import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: here,
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  // the Desk, the Observatory and the old Study are one Study screen now, at the front door
  async redirects() {
    return [
      { source: "/study", destination: "/", permanent: false },
      { source: "/week", destination: "/", permanent: false },
    ];
  },
  webpack(config) {
    config.resolve.alias = { ...(config.resolve.alias || {}), "@": path.join(here, "src") };
    return config;
  },
};
export default nextConfig;
