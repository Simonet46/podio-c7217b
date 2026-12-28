"use client";

import { useState } from "react";
import { StoryImageViewer } from "./StoryImageViewer";

/**
 * Tarjeta «Para tu historia»: abre la placa vertical (1080x1920, ya generada
 * en el build) en tamaño completo para que la persona la descargue y la suba
 * a Instagram.
 */
export function ShareStoryButton({
  imageUrl,
  fileName,
}: {
  imageUrl: string;
  fileName: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-4 rounded-xl border border-white/[.07] p-4" style={{ background: "#0d2238" }}>
      <div className="flex items-start gap-3">
        {/* Miniatura: que se vea qué placa vas a bajar antes de tocar */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          loading="lazy"
          alt=""
          className="h-[104px] w-[59px] shrink-0 rounded-md border border-white/10 object-cover"
        />
        <div className="min-w-0">
          <p className="eyebrow text-gold">Para tu historia</p>
          <p className="mt-1 text-[13px] leading-relaxed text-white/70">
            Placa vertical lista para Instagram. Descargala, subila a tu historia
            y sumale el sticker de link para que puedan entrar de una.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 w-full rounded-lg px-4 py-2.5 font-display text-[14px] font-700 leading-snug text-ink transition hover:-translate-y-0.5"
        style={{ background: "#C9A227" }}
      >
        Descargar imagen para publicar en Instagram
      </button>

      {open && (
        <StoryImageViewer imageUrl={imageUrl} fileName={fileName} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
