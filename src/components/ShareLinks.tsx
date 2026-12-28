"use client";

import { useState } from "react";
import { StoryImageViewer } from "./StoryImageViewer";

/**
 * Botones para compartir un perfil o proyecto. Cada link lleva su
 * `utm_source` para que el dashboard sepa de dónde llegó la visita:
 * WhatsApp e Instagram no mandan referrer, así que sin esto todo cae
 * como "Directo".
 *
 * "Instagram" abre la placa vertical en tamaño completo para descargarla y
 * deja copiado el link (con su utm) para pegarlo en el sticker de la historia.
 */
export function ShareLinks({
  url,
  text,
  storyImageUrl,
  storyFileName,
}: {
  url: string;
  text: string;
  /** Placa vertical para la historia (1080x1920). */
  storyImageUrl: string;
  storyFileName: string;
}) {
  const [copied, setCopied] = useState(false);
  const [ig, setIg] = useState<"closed" | "copied" | "open">("closed");
  const withUtm = (source: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=${source}`;

  async function copyLink(source: string) {
    try {
      await navigator.clipboard.writeText(withUtm(source));
      return true;
    } catch {
      return false;
    }
  }

  async function copy() {
    const ok = await copyLink("link");
    if (!ok) { window.prompt("Copiá el link:", withUtm("link")); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  async function instagram() {
    const ok = await copyLink("instagram");
    setIg(ok ? "copied" : "open");
  }

  const btn = "flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[13px] font-600 transition hover:opacity-90 disabled:opacity-60";
  return (
    <div className="mt-3 rounded-xl border border-white/[.07] p-4" style={{ background: "#0d2238" }}>
      <p className="eyebrow text-gold">Compartí</p>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text} ${withUtm("whatsapp")}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={btn}
          style={{ background: "rgba(37,211,102,.14)", color: "#5fd98a", border: "1px solid rgba(37,211,102,.35)" }}
        >
          WhatsApp
        </a>
        <button
          type="button"
          onClick={instagram}
          className={btn}
          style={{ background: "rgba(225,48,108,.12)", color: "#f28db0", border: "1px solid rgba(225,48,108,.35)" }}
          title="Descargá la placa para tu historia de Instagram"
        >
          Instagram
        </button>
        <button
          type="button"
          onClick={copy}
          className={btn}
          style={{ background: "rgba(255,255,255,.06)", color: "rgba(255,255,255,.85)", border: "1px solid rgba(255,255,255,.14)" }}
        >
          {copied ? "¡Copiado!" : "Copiar link"}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-white/35">
        Instagram te muestra la placa para descargarla y deja el link copiado
        para el sticker de tu historia.
      </p>
      {ig !== "closed" && (
        <StoryImageViewer
          imageUrl={storyImageUrl}
          fileName={storyFileName}
          note={ig === "copied" ? "El link ya quedó copiado: pegalo en el sticker de link de tu historia." : undefined}
          onClose={() => setIg("closed")}
        />
      )}
    </div>
  );
}
