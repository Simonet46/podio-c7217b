import { asset, BASE_PATH } from "@/config/site";
import { ANCHOS, idDeFoto } from "./fotos-id.mjs";

/**
 * Fotos livianas. scripts/optimizar-fotos.mjs las genera antes del build; acá
 * se elige cuál servir. Foto sin versión liviana (dev, o recién subida) → la
 * original, tal cual.
 */
const FOTOS: Record<string, number> = JSON.parse(process.env.FOTOS_MANIFEST || "{}");

/** La versión más chica que cubre `width` píxeles. */
function version(src: string, width: number): string | null {
  const ruta = BASE_PATH && src.startsWith(BASE_PATH) ? src.slice(BASE_PATH.length) : src;
  const id = idDeFoto(ruta);
  const n = FOTOS[id];
  if (!n) return null;
  const i = ANCHOS.findIndex((w) => w >= width);
  const ancho = ANCHOS[Math.min(i < 0 ? n - 1 : i, n - 1)];
  return `${BASE_PATH}/fotos/${id}-${ancho}.webp`;
}

/** Loader de next/image (ver next.config.mjs). */
export default function fotoLoader({ src, width }: { src: string; width: number }): string {
  return version(src, width) ?? src;
}

/** Lo mismo para un <img> común: `<img {...foto(url, "84px")} />`. */
export function foto(url: string, sizes: string): { src: string; srcSet?: string; sizes?: string } {
  const src = asset(url);
  if (!version(src, ANCHOS[0])) return { src };
  return {
    // `sizes` antes que `srcSet`: Safari arranca la descarga apenas ve el srcset.
    sizes,
    srcSet: ANCHOS.map((w) => `${version(src, w)} ${w}w`).join(", "),
    src: version(src, 768)!,
  };
}
