import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Benedictine Bethel",
    short_name: "Bethel",
    description: "Your own university: lessons, exercises and a Viva Voce.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f7",
    theme_color: "#2fa9de",
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
