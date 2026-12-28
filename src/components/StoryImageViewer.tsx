"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

/**
 * Muestra la placa vertical (1080x1920) en tamaño completo para descargarla.
 *
 * Reemplaza al menú de compartir del teléfono: la persona ve la imagen real,
 * en buena calidad, y la baja. En el celular, además del botón, puede mantener
 * apretada la imagen y elegir "Guardar en Fotos" (en iPhone el botón de
 * descarga la manda a Archivos, no a la galería).
 */
export function StoryImageViewer({
  imageUrl,
  fileName,
  note,
  title = "Imagen para Instagram",
  hint = "En el celular también podés mantener apretada la imagen y elegir «Guardar en Fotos». Después subila a tu historia desde Instagram y sumale el sticker de link.",
  onClose,
}: {
  title?: string;
  /** Instrucciones debajo del botón. */
  hint?: string;
  imageUrl: string;
  fileName: string;
  /** Aviso extra arriba de las instrucciones (p. ej. "el link quedó copiado"). */
  note?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center overflow-y-auto bg-black/85 px-4 py-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="my-auto flex w-full max-w-[400px] flex-col items-center"
      >
        <div className="mb-3 flex w-full items-center justify-between">
          <p className="eyebrow text-gold">{title}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-full p-1 text-white/70 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* La imagen original, sin recomprimir: lo que se ve es lo que se baja. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={title}
          className="block max-h-[62vh] w-auto rounded-xl border border-white/15 shadow-[0_30px_80px_rgba(0,0,0,.6)]"
        />

        <a
          href={imageUrl}
          download={fileName}
          className="mt-4 block w-full rounded-lg px-4 py-3 text-center font-display text-[15px] font-700 text-ink transition hover:-translate-y-0.5"
          style={{ background: "#C9A227" }}
        >
          Descargar imagen
        </a>

        {note && <p className="mt-3 text-center text-[12px] leading-relaxed text-gold/90">{note}</p>}
        <p className="mt-2 text-center text-[12px] leading-relaxed text-white/60">
          {hint}
        </p>
      </div>
    </div>,
    document.body,
  );
}
