"use client";

import { useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { shareStoryImage } from "@/lib/shareStory";

/**
 * "Tus placas para redes" en Mi perfil: el atleta arma una imagen con su foto
 * y sus datos reales, lista para Instagram (historia o post).
 *
 * La dibuja el Worker `granito-placas` (mcp/src/web.ts) con el mismo motor que
 * usa el conector de Claude/ChatGPT del equipo. El Worker identifica al atleta
 * por su sesión: no se le puede pedir la placa de otro.
 */

const PLACAS_URL = process.env.NEXT_PUBLIC_PLACAS_URL ?? "https://granito-placas.diegosimonet1989.workers.dev";
const GOLD = "#C9A227";

type Plantilla = "presentacion" | "progreso" | "gracias" | "meta";
type Formato = "historia" | "post";

export function PlacasAtleta({
  slug,
  siteUrl,
  recaudado,
  donantes,
  meta,
  tieneFoto2,
}: {
  slug: string;
  siteUrl: string;
  /** Neto acreditado (public_athlete_raised). */
  recaudado: number;
  donantes: number;
  /** Meta pública (null si el atleta la ocultó). */
  meta: number | null;
  tieneFoto2: boolean;
}) {
  const llegoMeta = meta !== null && meta > 0 && recaudado >= meta;
  const opciones: { id: Plantilla; titulo: string; bajada: string; deshabilitada?: string }[] = [
    { id: "presentacion", titulo: "Presentación", bajada: "Quién sos y por qué apoyarte" },
    {
      id: "progreso",
      titulo: "Cuánto llevo",
      bajada: meta ? "Lo que juntaste y tu meta" : "Lo que juntaste hasta hoy",
      deshabilitada: recaudado > 0 ? undefined : "Cuando recibas tu primer aporte",
    },
    {
      id: "gracias",
      titulo: "Gracias",
      bajada: "Para quienes ya te apoyaron",
      deshabilitada: donantes > 0 ? undefined : "Cuando recibas tu primer aporte",
    },
    ...(llegoMeta ? [{ id: "meta" as const, titulo: "¡Llegué a la meta!", bajada: "Para festejar" }] : []),
  ];

  const [plantilla, setPlantilla] = useState<Plantilla>("presentacion");
  const [formato, setFormato] = useState<Formato>("historia");
  const [foto, setFoto] = useState<"principal" | "secundaria">("principal");
  const [estado, setEstado] = useState<"idle" | "armando" | "lista" | "error">("idle");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [restantes, setRestantes] = useState<number | null>(null);
  const [imagen, setImagen] = useState<string | null>(null);
  const [compartido, setCompartido] = useState("");
  const [copiado, setCopiado] = useState(false);
  const resultado = useRef<HTMLDivElement>(null);

  // Liberar la imagen anterior cuando se arma otra o se sale de la página.
  useEffect(() => () => { if (imagen) URL.revokeObjectURL(imagen); }, [imagen]);

  // En el celular la placa queda abajo de los botones: la mostramos.
  useEffect(() => {
    if (estado === "lista") resultado.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [estado, imagen]);

  const link = `${siteUrl}/atleta/${slug}/?utm_source=instagram`;
  const archivo = `granito-${plantilla}-${formato}.jpg`;

  async function armar() {
    setEstado("armando");
    setError("");
    setAviso("");
    setCompartido("");
    try {
      const supabase = await getSupabase();
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!token) throw new Error("Tu sesión venció. Volvé a entrar a tu perfil.");
      const res = await fetch(`${PLACAS_URL}/placa`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ plantilla, formato, foto }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(j?.error ?? "No pudimos armar la placa. Probá de nuevo en un rato.");
      }
      const blob = await res.blob();
      setImagen(URL.createObjectURL(blob));
      const av = res.headers.get("X-Placa-Aviso");
      setAviso(av ? decodeURIComponent(av) : "");
      const r = res.headers.get("X-Placa-Restantes");
      if (r !== null) setRestantes(Number(r));
      setEstado("lista");
    } catch (e) {
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "No pudimos conectarnos. Revisá tu internet y probá de nuevo.");
      setEstado("error");
    }
  }

  async function compartir() {
    if (!imagen) return;
    const r = await shareStoryImage({ imageUrl: imagen, fileName: archivo, text: `Apoyame en Granito: ${link}` });
    setCompartido(
      r === "shared" ? "¡Listo!" : r === "downloaded" ? "Se descargó la imagen: subila desde Instagram." : r === "error" ? "No se pudo compartir. Probá con Descargar." : "",
    );
  }

  function descargar() {
    if (!imagen) return;
    const a = document.createElement("a");
    a.href = imagen;
    a.download = archivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  const pill = (activo: boolean) => ({
    background: activo ? `${GOLD}1f` : "rgba(255,255,255,.03)",
    border: `1px solid ${activo ? GOLD : "rgba(255,255,255,.1)"}`,
  });

  return (
    <div>
      <p className="mb-4 text-[13px] leading-relaxed text-white/50">
        Armá una imagen con tu foto y tus datos para subir a Instagram. Los números salen de tu perfil,
        así que siempre están al día.
      </p>

      {/* Plantilla */}
      <p className="mb-2 text-[11px] font-500 uppercase tracking-wide text-white/40">¿Qué querés contar?</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            disabled={Boolean(o.deshabilitada)}
            onClick={() => setPlantilla(o.id)}
            className="rounded-[10px] px-3 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40"
            style={pill(plantilla === o.id)}
          >
            <span className="block font-display text-[14px] font-600 uppercase tracking-wide text-white">{o.titulo}</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-white/45">{o.deshabilitada ?? o.bajada}</span>
          </button>
        ))}
      </div>

      {/* Formato y foto */}
      <div className="mb-5 flex flex-wrap gap-x-6 gap-y-3">
        <div>
          <p className="mb-2 text-[11px] font-500 uppercase tracking-wide text-white/40">Formato</p>
          <div className="flex gap-2">
            {(["historia", "post"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormato(f)}
                className="rounded-full px-4 py-2 text-[13px] text-white/85 transition"
                style={pill(formato === f)}
              >
                {f === "historia" ? "Historia" : "Post"}
              </button>
            ))}
          </div>
        </div>
        {tieneFoto2 && (
          <div>
            <p className="mb-2 text-[11px] font-500 uppercase tracking-wide text-white/40">Foto</p>
            <div className="flex gap-2">
              {(["principal", "secundaria"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFoto(f)}
                  className="rounded-full px-4 py-2 text-[13px] text-white/85 transition"
                  style={pill(foto === f)}
                >
                  {f === "principal" ? "Foto 1" : "Foto 2"}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={armar}
        disabled={estado === "armando"}
        className="w-full rounded-[10px] px-5 py-3 font-display text-[14px] font-700 uppercase tracking-wide transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
        style={{ background: GOLD, color: "#0A1A2F" }}
      >
        {estado === "armando" ? "Armando tu placa…" : estado === "lista" ? "Armar otra" : "Armar mi placa"}
      </button>
      {estado === "armando" && <p className="mt-2 text-[12px] text-white/40">Tarda unos segundos.</p>}
      {estado === "error" && <p className="mt-3 text-[13px] text-[#f87171]">{error}</p>}

      {estado === "lista" && imagen && (
        <div ref={resultado} className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagen}
            alt="Tu placa para redes"
            className="w-full max-w-[260px] self-center rounded-[10px] sm:self-start"
            style={{ border: "1px solid rgba(255,255,255,.1)" }}
          />
          <div className="flex flex-1 flex-col gap-3">
            {aviso && <p className="text-[13px] leading-relaxed" style={{ color: GOLD }}>{aviso}</p>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={compartir}
                className="rounded-[10px] px-5 py-3 font-display text-[14px] font-600 uppercase tracking-wide text-white transition hover:-translate-y-0.5"
                style={{ background: "linear-gradient(45deg,#f09433,#dc2743,#bc1888)" }}
              >
                Compartir
              </button>
              <button
                type="button"
                onClick={descargar}
                className="rounded-[10px] px-5 py-3 font-display text-[14px] font-600 uppercase tracking-wide text-white/85 transition hover:-translate-y-0.5"
                style={{ border: "1px solid rgba(255,255,255,.2)" }}
              >
                Descargar
              </button>
            </div>
            {compartido && <p className="text-[13px] text-white/60">{compartido}</p>}
            <div className="rounded-[10px] p-3 text-[13px] leading-relaxed text-white/60" style={{ background: "rgba(255,255,255,.04)" }}>
              {formato === "historia" ? (
                <>
                  <strong className="text-white/80">Tip:</strong> en tu historia agregá el sticker de enlace con tu link y
                  ponelo encima del botón dorado.
                </>
              ) : (
                <>
                  <strong className="text-white/80">Tip:</strong> poné tu link en la bio o en el texto del posteo.
                </>
              )}
              <button
                type="button"
                onClick={copiarLink}
                className="mt-2 block font-500 underline decoration-white/30 underline-offset-2 hover:text-white"
                style={{ color: GOLD }}
              >
                {copiado ? "¡Link copiado!" : "Copiar mi link"}
              </button>
            </div>
            {restantes !== null && restantes <= 5 && (
              <p className="text-[12px] text-white/35">
                {restantes === 0 ? "Llegaste al máximo de placas por hoy." : `Te quedan ${restantes} placas por hoy.`}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
