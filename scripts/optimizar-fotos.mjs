// Genera versiones livianas (WebP, varios anchos) de todas las fotos del sitio
// ANTES de `next build`. El sitio es estático: no hay servidor que las achique
// al vuelo, y las fotos que suben los atletas llegan a pesar 5 MB.
//
//   public/fotos/<id>-<ancho>.webp   → lo que descarga el visitante
//   public/fotos/manifest.json       → { id: cantidad de anchos }; lo lee next.config
//
// Nunca rompe el build: si una foto falla, no entra al manifest y el sitio usa
// la original (ver src/lib/fotos.ts).
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ANCHOS, idDeFoto } from "../src/lib/fotos-id.mjs";

const PUBLIC = join(process.cwd(), "public");
const OUT = join(PUBLIC, "fotos");
const MANIFEST = join(OUT, "manifest.json");
/** Subir si cambia cómo se generan: invalida lo guardado en la caché de CI. */
const VERSION = 1;
const CALIDAD = 76;

const sharp = (await import("sharp")).default;
mkdirSync(OUT, { recursive: true });

let previo = {};
try {
  const m = JSON.parse(readFileSync(MANIFEST, "utf8"));
  if (m.version === VERSION) previo = m.fotos;
} catch {}

/** Fotos del repo. */
function locales() {
  const urls = existsSync(join(PUBLIC, "cover.webp")) ? ["/cover.webp"] : [];
  for (const dir of ["athletes", "embajadores", "founders", "teams", "logos"]) {
    if (!existsSync(join(PUBLIC, dir))) continue;
    for (const f of readdirSync(join(PUBLIC, dir))) {
      if (/\.(jpe?g|png|webp)$/i.test(f)) urls.push(`/${dir}/${f}`);
    }
  }
  return urls;
}

/** Fotos publicadas en Supabase: solo vistas y tablas que ya lee el sitio. */
async function remotas() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return [];
  const consultas = [
    "public_athletes?select=photo_url,photo_secondary_url",
    "public_teams?select=photo_url,photo_secondary_url",
    "teams?select=photo_url,photo_secondary_url&verified=eq.true",
    "athlete_updates?select=image_url&status=eq.approved",
    "team_updates?select=image_url&status=eq.approved",
  ];
  const urls = new Set();
  await Promise.all(
    consultas.map(async (q) => {
      try {
        const res = await fetch(`${base}/rest/v1/${q}`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        for (const fila of await res.json())
          for (const u of Object.values(fila))
            if (typeof u === "string" && u.startsWith(`${base}/storage/`)) urls.add(u);
      } catch (e) {
        console.warn(`  ! ${q.split("?")[0]}: ${e.message}`);
      }
    }),
  );
  return [...urls];
}

const archivo = (id, ancho) => join(OUT, `${id}-${ancho}.webp`);

async function generar(url) {
  const id = idDeFoto(url);
  const remota = /^https?:/.test(url);
  // Cada subida a Supabase tiene nombre único: si ya está hecha, no se repite.
  // Las del repo se rehacen siempre (se pueden reemplazar con el mismo nombre).
  if (remota && previo[id] && ANCHOS.slice(0, previo[id]).every((w) => existsSync(archivo(id, w))))
    return [id, previo[id]];

  let entrada;
  if (remota) {
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    entrada = Buffer.from(await res.arrayBuffer());
  } else {
    entrada = readFileSync(join(PUBLIC, url));
  }

  // .rotate() aplica la orientación EXIF (fotos de celular acostadas).
  const { width, height } = (await sharp(entrada).metadata()).autoOrient;
  let n = 0;
  for (const w of ANCHOS) {
    // Las tarjetas son verticales y recortan: una foto apaisada tiene que
    // cubrir también el ALTO, si no se vería borrosa.
    const escala = Math.min(1, w <= 768 ? Math.max(w / width, (w * 1.25) / height) : w / width);
    await sharp(entrada)
      .rotate()
      .resize({ width: Math.round(width * escala) })
      .webp({ quality: CALIDAD })
      .toFile(archivo(id, w));
    n++;
    if (escala === 1) break; // ya es el tamaño original: no hay más para dar
  }
  return [id, n];
}

const urls = [...locales(), ...(await remotas())];
const fotos = {};
const cola = [...urls];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let url = cola.shift(); url; url = cola.shift()) {
      try {
        const [id, n] = await generar(url);
        fotos[id] = n;
      } catch (e) {
        console.warn(`  ! queda la original: ${url} (${e.message})`);
      }
    }
  }),
);

// Lo que ya no está publicado se borra: si se da de baja a un atleta, su foto
// no puede seguir online por haber quedado en la caché.
const vigentes = new Set(Object.entries(fotos).flatMap(([id, n]) => ANCHOS.slice(0, n).map((w) => `${id}-${w}.webp`)));
let bytes = 0;
for (const f of readdirSync(OUT)) {
  if (f === "manifest.json") continue;
  if (vigentes.has(f)) bytes += statSync(join(OUT, f)).size;
  else rmSync(join(OUT, f));
}
writeFileSync(MANIFEST, JSON.stringify({ version: VERSION, fotos }));
console.log(`✔ fotos: ${Object.keys(fotos).length} de ${urls.length} optimizadas (${(bytes / 1e6).toFixed(1)} MB en total)`);
