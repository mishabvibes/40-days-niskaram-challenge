import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "40 ദിവസം നിസ്കാര ചലഞ്ച്",
    short_name: "നിസ്കാരം 40",
    description: "അഞ്ച് നേരത്തെ നിസ്കാരം 40 ദിവസം മുടങ്ങാതെ",
    lang: "ml",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#07402f",
    theme_color: "#07402f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
