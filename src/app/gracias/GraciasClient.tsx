"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Diploma } from "@/components/Diploma";
import {
  diplomaUrl,
  finishMulti,
  listaEs,
  loadMulti,
  markPaid,
  paymentUrl,
  recallDonorName,
  type MultiAporte,
} from "@/lib/multiAporte";
import { SEED_TEAMS } from "@/lib/data/teams";
import { breakdown, formatMoney } from "@/lib/money";
import { DIPLOMA_TIERS, diplomaTier } from "@/config/site";

export function GraciasContent({ names }: { names: Record<string, string> }) {
  const sp = useSearchParams();
  const router = useRouter();
  const kind = sp.get("kind") ?? "athlete";
  const slug = sp.get("slug") ?? "";
  const amount = parseFloat(sp.get("amount") ?? "0") || 0;
  // Los aportes recurrentes están desactivados (MP no permite el split del 7%
  // en suscripciones). Todo aporte es único hasta que se reactive con MP.
  let split = parseInt(sp.get("split") ?? "0", 10) || 0;
  const perMonth = false;
  const { net } = breakdown(amount);

  // Campaña de equipo (crowdfunding de misión): el nombre viene en la URL
  // porque el equipo no está en el seed local.
  const isCampaign = kind === "campaign";
  const campaignName = sp.get("name") ?? "";

  const athlete =
    kind === "athlete" && slug && names[slug]
      ? { slug, full_name: names[slug] }
      : null;

  // Aporte repartido entre varios atletas: al final, la URL trae todos los slugs.
  const isMulti = kind === "multi";
  const multiSlugs = isMulti ? (sp.get("slugs") ?? "").split(",").filter(Boolean) : [];
  const multiNames = multiSlugs.map((s) => names[s]).filter(Boolean);
  if (isMulti) split = multiSlugs.length;

  // ¿Este pago es parte de un aporte a varios atletas que todavía no terminó?
  // Entonces no se entrega el diploma: se muestra el avance y el próximo pago.
  const [enCurso, setEnCurso] = useState<MultiAporte | null>(null);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    setEnCurso(null);
    if (kind === "athlete" && slug) {
      const s = loadMulti();
      if (s && !s.done && s.parte === amount && s.athletes.some((a) => a.slug === slug)) {
        const next = markPaid(s, slug);
        if (next.athletes.every((a) => next.paid.includes(a.slug))) {
          // Era el último: ahora sí, el diploma con todos los nombres.
          finishMulti(next);
          router.replace(diplomaUrl(next));
          return;
        }
        setEnCurso(next);
      }
    }
    setListo(true);
  }, [kind, slug, amount, router]);

  if (!listo) return <div className="min-h-[60vh]" />;
  if (enCurso) {
    return (
      <AporteEnCurso
        sesion={enCurso}
        recienPagado={slug}
        pendiente={sp.get("mp") === "pending"}
        onTerminar={() => {
          finishMulti(enCurso);
          router.replace(diplomaUrl(enCurso));
        }}
      />
    );
  }
  const team =
    kind === "team" && slug ? SEED_TEAMS.find((t) => t.slug === slug) ?? null : null;

  const targetName =
    isMulti
      ? listaEs(multiNames) || null
      : kind === "all"
      ? `los ${split} atletas`
      : isCampaign
        ? campaignName || "el equipo"
        : kind === "team"
          ? team?.name ?? "todo el equipo"
          : athlete?.full_name ?? null;

  // Las selecciones nacionales (kind=team) reparten entre jugadores; una campaña
  // de equipo (kind=campaign) va a una sola cuenta, no se reparte.
  const isSplit = kind === "all" || kind === "team" || (isMulti && split > 1);
  const perEach = split > 0 ? net / split : net;

  const tierKey = amount > 0 ? diplomaTier(amount) : "bronce";
  const tier = DIPLOMA_TIERS[tierKey];
  // A quién nombra el diploma. Sin dato (slug desconocido) queda en null y el
  // diploma dice "por apoyar al deporte argentino".
  const diplomaTarget =
    kind === "all" ? "todos los atletas argentinos" : athlete?.full_name ?? team?.name ?? targetName;

  return (
    <div className="mx-auto max-w-[860px] px-4 pb-20 pt-10 sm:px-6">
      {/* ── Encabezado ── */}
      <div className="mb-8 text-center">
        <div
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full text-3xl"
          style={{
            background: "rgba(34,197,94,.16)",
            border: "1px solid rgba(34,197,94,.5)",
          }}
        >
          ✓
        </div>
        <h1 className="font-display text-[44px] font-700 uppercase leading-none tracking-tight">
          ¡Ya sos parte!
        </h1>
        {targetName && (
          <p className="mx-auto mt-3 max-w-[480px] text-[17px] leading-[1.55] text-white/70">
            Tu aporte{perMonth ? " mensual" : ""} a{" "}
            <strong className="text-white">{targetName}</strong> se registró.
            Te ganaste tu diploma de hincha.
          </p>
        )}
      </div>

      {/* ── Resumen de aporte ── */}
      {amount > 0 && (
        <div
          className="mb-6 rounded-xl p-5"
          style={{
            background: "#0d2238",
            border: "1px solid rgba(255,255,255,.08)",
          }}
        >
          <div className="flex flex-col gap-2.5">
            <Row label="Tu aporte" value={`${formatMoney(amount, { cents: true })}${perMonth ? " / mes" : ""}`} />
            <div className="h-px" style={{ background: "rgba(255,255,255,.07)" }} />
            {isSplit ? (
              <Row
                label={perMonth ? "Cada atleta recibe / mes" : `Cada atleta recibe (entre ${split})`}
                value={formatMoney(perEach, { cents: true })}
                accent
              />
            ) : (
              <Row
                label={isCampaign ? "El equipo recibe (neto del 7%)" : perMonth ? "El atleta recibe / mes" : "El atleta recibe (neto del 7%)"}
                value={formatMoney(net, { cents: true })}
                accent
              />
            )}
            <Row label="Tipo" value={perMonth ? "Mensual" : "Único"} />
          </div>

          {/* Barra 93/7 */}
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-[13px]">
              <span className="text-white/65">Para {isSplit ? "los atletas" : isCampaign ? "el equipo" : "el atleta"} <span className="text-white/45">(93%)</span></span>
              <span className="font-display font-700 text-gold">{formatMoney(net, { cents: true })}</span>
            </div>
            <div
              className="flex h-2 overflow-hidden rounded-full"
              style={{ background: "rgba(255,255,255,.08)" }}
            >
              <div className="h-full rounded-full" style={{ width: "93%", background: "#C9A227" }} />
            </div>
          </div>
        </div>
      )}

      {/* ── Diploma ── */}
      {amount > 0 && (
        <>
          <div className="mb-4 text-center">
            <div
              className="mb-1 inline-flex items-center gap-2 rounded-full px-3 py-1 font-display text-[11px] font-600 uppercase tracking-[.1em]"
              style={{ background: `${tier.color}22`, color: tier.color, border: `1px solid ${tier.color}55` }}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: tier.color }} />
              Nivel {tier.label}
            </div>
          </div>
          <Diploma
            amount={amount}
            monthly={perMonth}
            targetPhrase={diplomaTarget}
          />
        </>
      )}

      {/* ── Acciones ── */}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {athlete && (
          <Link
            href={`/atleta/${athlete.slug}`}
            className="rounded-md border border-white/25 px-6 py-3 font-display text-sm font-600 uppercase tracking-wide text-white transition-colors hover:border-white"
          >
            Volver al perfil
          </Link>
        )}
        {team && (
          <Link
            href={`/equipo/${team.slug}`}
            className="rounded-md border border-white/25 px-6 py-3 font-display text-sm font-600 uppercase tracking-wide text-white transition-colors hover:border-white"
          >
            Volver al equipo
          </Link>
        )}
        {isCampaign && slug && (
          <Link
            href={`/equipos/${slug}`}
            className="rounded-md border border-white/25 px-6 py-3 font-display text-sm font-600 uppercase tracking-wide text-white transition-colors hover:border-white"
          >
            Volver a la campaña
          </Link>
        )}
        <Link
          href="/#atletas"
          className="rounded-md bg-gold px-6 py-3 font-display text-sm font-700 uppercase tracking-wide text-ink transition-transform hover:-translate-y-0.5"
        >
          Apoyar a otro atleta
        </Link>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[13px] text-white/65">{label}</span>
      <span
        className={`font-display text-[15px] tabular-nums ${accent ? "font-700 text-gold" : "font-600 text-white"}`}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * Aporte a varios atletas, a mitad de camino: muestra cuáles ya están hechos y
 * lleva al pago del siguiente. El diploma aparece recién al completar todos.
 */
function AporteEnCurso({
  sesion,
  recienPagado,
  pendiente,
  onTerminar,
}: {
  sesion: MultiAporte;
  recienPagado: string;
  pendiente: boolean;
  onTerminar: () => void;
}) {
  const router = useRouter();
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const total = sesion.athletes.length;
  const hechos = sesion.athletes.filter((a) => sesion.paid.includes(a.slug));
  const faltan = sesion.athletes.filter((a) => !sesion.paid.includes(a.slug));
  const siguiente = faltan[0];
  const primerNombre = (n: string) => n.split(" ")[0];
  const recien = sesion.athletes.find((a) => a.slug === recienPagado);

  async function pagar(a: { slug: string; name: string }) {
    if (abriendo) return;
    setAbriendo(a.slug);
    setError(null);
    // El nombre para el muro es el mismo que dejó en el primer aporte.
    const url = await paymentUrl(a.slug, sesion.parte, recallDonorName());
    if (!url) {
      setAbriendo(null);
      setError(
        `No pudimos abrir el pago a ${primerNombre(a.name)} y no se te cobró nada. Probá de nuevo en un momento.`,
      );
      return;
    }
    // Misma pestaña: al terminar, Mercado Pago vuelve acá con el avance al día.
    if (url.startsWith("/")) {
      router.push(url);
      setAbriendo(null);
    } else {
      window.location.href = url;
    }
  }

  return (
    <div className="mx-auto max-w-[620px] px-4 pb-20 pt-10 sm:px-6">
      <div className="mb-7 text-center">
        <div
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full text-3xl"
          style={{ background: "rgba(34,197,94,.16)", border: "1px solid rgba(34,197,94,.5)" }}
        >
          ✓
        </div>
        <p className="eyebrow text-gold">
          Paso {hechos.length} de {total}
        </p>
        <h1 className="mt-2 font-display text-[34px] font-700 uppercase leading-[1.05] tracking-tight sm:text-[40px]">
          ¡Aporte a {primerNombre(recien?.name ?? "tu atleta")} hecho!
        </h1>
        <p className="mx-auto mt-3 max-w-[460px] text-[16px] leading-[1.55] text-white/70">
          {pendiente && "Mercado Pago lo está terminando de acreditar. "}
          {faltan.length === 1 ? "Te falta" : "Te faltan"}{" "}
          <strong className="text-white">{listaEs(faltan.map((a) => primerNombre(a.name)))}</strong>{" "}
          para completar tu aporte.
        </p>
      </div>

      {/* Barra de avance */}
      <div className="mb-5 flex gap-1.5" aria-hidden>
        {sesion.athletes.map((a) => (
          <div
            key={a.slug}
            className="h-1.5 flex-1 rounded-full"
            style={{ background: sesion.paid.includes(a.slug) ? "#34d399" : "rgba(255,255,255,.14)" }}
          />
        ))}
      </div>

      <ul className="space-y-2.5">
        {sesion.athletes.map((a, i) => {
          const hecho = sesion.paid.includes(a.slug);
          const esSiguiente = siguiente?.slug === a.slug;
          return (
            <li
              key={a.slug}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl px-4 py-3"
              style={{
                background: hecho ? "rgba(52,211,153,.08)" : "#0d2238",
                border: `1px solid ${hecho ? "rgba(52,211,153,.45)" : esSiguiente ? "rgba(201,162,39,.55)" : "rgba(255,255,255,.1)"}`,
              }}
            >
              <div className="min-w-0">
                <div className="font-display text-[11px] font-600 uppercase tracking-[.1em] text-white/45">
                  {i + 1} de {total}
                </div>
                <div className="truncate font-display text-[17px] font-600 uppercase leading-tight">
                  {a.name}
                </div>
              </div>
              {hecho ? (
                <span className="font-display text-[13px] font-700 uppercase tracking-wide text-emerald-300">
                  ✓ Hecho · {formatMoney(sesion.parte)}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => pagar(a)}
                  disabled={abriendo !== null}
                  className={`rounded-md px-4 py-2.5 font-display text-[13px] font-700 uppercase tracking-wide transition-transform hover:-translate-y-0.5 disabled:opacity-50 ${
                    esSiguiente ? "bg-gold text-ink" : "border border-white/25 text-white"
                  }`}
                >
                  {abriendo === a.slug
                    ? "Abriendo…"
                    : `${esSiguiente ? "Seguir con" : "Aportar a"} ${primerNombre(a.name)} · ${formatMoney(sesion.parte)} →`}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {error && <p className="mt-3 text-[13px] leading-relaxed text-red-300">{error}</p>}

      <p className="mt-6 text-center text-[13px] leading-relaxed text-white/55">
        Tu diploma se descarga al final, cuando completes los {total} aportes, y va
        a llevar el nombre de cada atleta que apoyaste.
      </p>
      <p className="mt-3 text-center">
        <button
          type="button"
          onClick={onTerminar}
          className="text-[13px] text-white/45 underline underline-offset-2 hover:text-white"
        >
          Terminar acá y ver mi diploma con {hechos.length === 1 ? "este aporte" : `estos ${hechos.length} aportes`}
        </button>
      </p>
    </div>
  );
}
