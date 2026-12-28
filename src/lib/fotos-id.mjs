// Compartido entre el sitio (src/lib/fotos.ts) y scripts/optimizar-fotos.mjs.

/** Anchos que se generan. next.config usa los mismos para armar el srcset. */
export const ANCHOS = [160, 320, 480, 768, 1200, 1800];

/** Nombre de archivo a partir de la URL: "/teams/a.jpg" → "teams-a-jpg".
 *  @param {string} url */
export function idDeFoto(url) {
  return url
    .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\//, "")
    .replace(/[?#].*$/, "")
    .replace(/^\//, "")
    .replace(/[^A-Za-z0-9]+/g, "-");
}
