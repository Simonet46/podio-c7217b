"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { INTERVIEWS_CHANNEL_URL, type Interview } from "@/config/interviews";

/** Entrevista + a dónde lleva su botón "Apoyá a …" (null si no hay perfil). */
export type InterviewItem = Interview & { href: string | null };

/**
 * Tira de entrevistas de la home ("Cada atleta, una charla").
 * Las tarjetas se deslizan (dedo en el celular, flechas en la compu). Al tocar
 * una miniatura, el video se reproduce ahí mismo, sin salir de Granito.
 */
export function InterviewsRail({ items }: { items: InterviewItem[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const update = () =>
      setEdges({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function slide(dir: 1 | -1) {
    const el = rail.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const step = (card?.offsetWidth ?? 480) + 28;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  return (
    <section id="entrevistas" className="bg-ink text-white">
      <div className="mx-auto flex max-w-container items-end justify-between gap-6 px-4 pt-14 sm:px-6 sm:pt-16">
        <div>
          <p className="eyebrow text-gold">Entrevistas Granito · con Nacho Juliano</p>
          <h2 className="mt-3 font-display text-3xl font-700 uppercase leading-[1.05] tracking-tight sm:text-4xl md:text-5xl">
            Cada atleta, una charla.
          </h2>
        </div>
        <div className="hidden shrink-0 gap-2.5 sm:flex">
          <ArrowButton label="Anterior" disabled={edges.start} onClick={() => slide(-1)}>
            ←
          </ArrowButton>
          <ArrowButton label="Siguiente" disabled={edges.end} onClick={() => slide(1)}>
            →
          </ArrowButton>
        </div>
      </div>

      <div
        ref={rail}
        className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4 pb-14 sm:gap-7 sm:scroll-px-6 sm:px-6 sm:pb-16 xl:scroll-px-[calc((100vw-1200px)/2+1.5rem)] xl:px-[calc((100vw-1200px)/2+1.5rem)]"
      >
        {items.map((it) => (
          <article
            key={it.youtubeId}
            data-card
            className="w-[84vw] max-w-[520px] shrink-0 snap-start sm:w-[520px]"
          >
            <div className="relative aspect-video overflow-hidden rounded-[10px] border border-white/10 bg-black shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
              {playing === it.youtubeId ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${it.youtubeId}?autoplay=1&rel=0`}
                  title={`Entrevista a ${it.name}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlaying(it.youtubeId)}
                  aria-label={`Ver la entrevista a ${it.name}`}
                  className="group absolute inset-0 block h-full w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${it.youtubeId}/maxresdefault.jpg`}
                    alt={`Entrevista a ${it.name}, capítulo ${it.chapter}`}
                    loading="lazy"
                    // Si el video no tiene miniatura grande, YouTube manda un
                    // gris de 120 px: en ese caso pedimos la mediana.
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalWidth <= 120 && !img.src.includes("hqdefault")) {
                        img.src = `https://i.ytimg.com/vi/${it.youtubeId}/hqdefault.jpg`;
                      }
                    }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <span
                    aria-hidden
                    className="absolute left-[54%] top-[86%] grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold shadow-[0_8px_30px_rgba(0,0,0,0.5)] transition-transform group-hover:scale-110 sm:h-16 sm:w-16"
                  >
                    <PlayIcon className="ml-1 h-5 w-5 text-ink sm:h-6 sm:w-6" />
                  </span>
                </button>
              )}
            </div>

            <p className="eyebrow mt-4 text-gold">Capítulo {it.chapter}</p>
            <h3 className="mt-1 font-display text-xl font-600 uppercase sm:text-[22px]">{it.name}</h3>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setPlaying(it.youtubeId)}
                className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2.5 font-display text-[13px] font-700 uppercase tracking-wide text-ink transition-transform hover:scale-[1.03]"
              >
                <PlayIcon className="h-3 w-3" />
                Ver entrevista
              </button>
              {it.href && (
                <Link
                  href={it.href}
                  className="inline-flex items-center rounded-md border border-white/35 px-4 py-2.5 font-display text-[13px] font-700 uppercase tracking-wide text-white transition-colors hover:border-gold hover:text-gold"
                >
                  Apoyá a {it.shortName}
                </Link>
              )}
            </div>
          </article>
        ))}

        {/* Lo que viene: invita a suscribirse al canal. */}
        <article data-card className="w-[84vw] max-w-[520px] shrink-0 snap-start sm:w-[520px]">
          <a
            href={INTERVIEWS_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="grid aspect-video place-items-center rounded-[10px] border border-dashed border-white/30 bg-white/[0.03] text-center transition-colors hover:border-gold"
          >
            <span className="font-display text-base uppercase leading-loose tracking-[0.18em] text-white/55">
              Capítulo {Math.max(0, ...items.map((i) => i.chapter)) + 1}
              <br />
              Próximamente
            </span>
          </a>
          <p className="eyebrow mt-4 text-white/50">Lo que viene</p>
          <h3 className="mt-1 font-display text-xl font-600 uppercase text-white/60 sm:text-[22px]">
            Próximo atleta
          </h3>
          <a
            href={INTERVIEWS_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm text-white/70 underline-offset-4 hover:text-gold hover:underline"
          >
            Suscribite al canal para enterarte →
          </a>
        </article>
      </div>
    </section>
  );
}

function ArrowButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-12 w-12 place-items-center rounded-full border border-gold bg-gold text-xl text-ink transition disabled:border-white/25 disabled:bg-transparent disabled:text-white/40"
    >
      {children}
    </button>
  );
}

function PlayIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M6 3.5v17a1 1 0 0 0 1.52.85l14-8.5a1 1 0 0 0 0-1.7l-14-8.5A1 1 0 0 0 6 3.5Z" />
    </svg>
  );
}
