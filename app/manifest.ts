import type { MetadataRoute } from "next";

// theme_color = --color-primary, background_color = --color-background (app/globals.css).
// Ikony jsou zástupný znak DD, dokud se nesloučí logo z PR #8.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dáme Díly",
    short_name: "Dáme Díly",
    description: "Autodíly s ruční kontrolou technika a písemnou zárukou.",
    id: "/",
    lang: "cs",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#1e293b",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
    screenshots: [
      {
        src: "/pwa/screenshot-wide.png",
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: "Úvod Dáme Díly",
      },
      {
        src: "/pwa/screenshot-narrow.png",
        sizes: "390x844",
        type: "image/png",
        form_factor: "narrow",
        label: "Úvod Dáme Díly na mobilu",
      },
    ],
  };
}
