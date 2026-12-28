import { readFileSync } from "node:fs";

/** @type {import('next').NextConfig} */

// La web se sirve desde GitHub Pages en https://<user>.github.io/podio
// Para correr en local sin el prefijo, dejá BASE_PATH vacío (npm run dev).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Fotos livianas generadas por scripts/optimizar-fotos.mjs (corre solo antes de
// `npm run build`). Sin manifest —en dev— se sirven las originales.
let fotos = {};
try {
  fotos = JSON.parse(readFileSync("./public/fotos/manifest.json", "utf8")).fotos;
} catch {}

const nextConfig = {
  env: { FOTOS_MANIFEST: JSON.stringify(fotos) },
  reactStrictMode: true,
  // Exportación 100% estática (GitHub Pages, sin servidor).
  output: "export",
  basePath,
  // Genera carpetas con index.html (mejor para GitHub Pages).
  trailingSlash: true,
  images: {
    // GitHub Pages no corre el optimizador de Next: elegimos nosotros entre
    // las versiones ya generadas. Los anchos son los de src/lib/fotos-id.mjs.
    loader: "custom",
    loaderFile: "./src/lib/fotos.ts",
    imageSizes: [160, 320],
    deviceSizes: [480, 768, 1200, 1800],
  },
};

export default nextConfig;
