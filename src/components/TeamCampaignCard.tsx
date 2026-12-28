import Link from "next/link";
import { SPORT_LIST } from "@/config/sports";
import { LiveCampaignBar } from "./LiveCampaignBar";
import { foto } from "@/lib/fotos";
import { formatMoney, PCT_VISIBLE_DESDE } from "@/lib/money";
import { apoyosLabel } from "@/lib/supporters";
import {
  campaignDaysLeft,
  campaignEnded,
  type TeamCampaign,
} from "@/lib/data/campaigns";

/** Color del deporte por etiqueta (los equipos guardan el label libre). */
export function sportColorForTeam(label: string): string {
  const found = SPORT_LIST.find(
    (s) => s.label.toLowerCase() === label.toLowerCase(),
  );
  return found?.color ?? "#6CB4E4";
}

function daysLabel(campaign: TeamCampaign): string {
  const days = campaignDaysLeft(campaign);
  if (days === null) return "Campaña abierta";
  if (days < 0) return "Finalizada";
  if (days === 0) return "Último día";
  return `${days} día${days === 1 ? "" : "s"}`;
}

/**
 * Barra de avance de campaña, estilo "medidor con manija":
 *  fila superior  → días restantes · objetivo
 *  barra          → relleno hasta el % con una manija circular en la posición
 *  fila inferior  → % · cantidad de apoyos (el monto recaudado no se publica)
 * El total puede superar el objetivo (manija al 100% + "¡superado!").
 */
/** Porcentaje SIN mentir: con decimales cuando es chico, en vez de
 *  redondear a 0% (ej: $1.000 sobre $8.000.000 → "0,01%"). */
function pctLabel(pct: number): string {
  if (pct <= 0) return "0%";
  if (pct < 1)
    return `${pct.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  if (pct < 10)
    return `${pct.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;
  return `${Math.round(pct)}%`;
}

export function CampaignBar({
  campaign,
  compact,
  previewAmount = 0,
}: {
  campaign: TeamCampaign;
  compact?: boolean;
  /** Aporte que el hincha está eligiendo: se dibuja como tramo extra en la
   *  barra y se dice a qué % llegaría. Solo en el widget de aporte. */
  previewAmount?: number;
}) {
  const { goal_amount: goal, raised_amount: raised, donor_count: apoyos } = campaign;

  // Sin objetivo cargado: mostramos solo los apoyos.
  if (goal <= 0) {
    if (apoyos === 0) {
      return (
        <div className="text-[12px] text-white/55">
          Sé la primera persona en aportar tu granito.
        </div>
      );
    }
    return (
      <div>
        <span className={`font-display font-700 tabular-nums text-gold ${compact ? "text-[20px]" : "text-[26px]"}`}>
          {apoyos}
        </span>
        <span className="ml-1.5 text-[12px] text-white/45">{apoyosLabel(apoyos)}</span>
      </div>
    );
  }

  const pct = (raised / goal) * 100;
  const clamped = Math.min(pct, 100);
  // Piso visual: si ya entró plata, la barra muestra al menos una astillita
  // perceptible (el % de texto dice el número exacto, sin redondeos).
  const visual = raised > 0 ? Math.max(clamped, 1.5) : 0;
  const over = raised > goal;
  // Tramo de vista previa: desde donde está la manija hasta donde llegaría.
  const preview = previewAmount > 0 ? Math.min(((raised + previewAmount) / goal) * 100, 100) : 0;
  const previewPct = previewAmount > 0 ? ((raised + previewAmount) / goal) * 100 : 0;
  const fill = over ? "linear-gradient(90deg,#C9A227,#6CB4E4)" : "#C9A227";
  const accent = over ? "#6CB4E4" : "#C9A227";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className={`font-display font-700 text-white ${compact ? "text-[13px]" : "text-[15px]"}`}>
          {daysLabel(campaign)}
        </span>
        <span className={`font-display font-700 tabular-nums text-white ${compact ? "text-[13px]" : "text-[15px]"}`}>
          {formatMoney(goal)}
        </span>
      </div>

      {/* Barra + manija */}
      <div className="relative mt-2.5 h-2.5 rounded-full" style={{ background: "rgba(255,255,255,.1)" }}>
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700"
          style={{ width: `${visual}%`, background: fill }}
        />
        {preview > visual && (
          <div
            className="absolute inset-y-0 rounded-r-full transition-[width,left] duration-300"
            style={{ left: `calc(${visual}% + 2px)`, width: `calc(${preview - visual}% - 2px)`, background: "rgba(108,180,228,.55)" }}
            aria-hidden
          />
        )}
        <div
          className="absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-700"
          style={{ left: `${visual}%`, background: "#0A1A2F", border: `4px solid ${accent}`, boxShadow: "0 2px 8px rgba(0,0,0,.5)" }}
          aria-hidden
        />
      </div>

      {/* % a la izquierda (desde el 5%), apoyos a la derecha. Sin aportes todavía, nada de
          "0% · 0 apoyos": invitamos a ser el primero. */}
      {raised > 0 ? (
        <div className="mt-2 flex items-baseline justify-between">
          {pct >= PCT_VISIBLE_DESDE && (
            <span className="font-display text-[14px] font-700 tabular-nums" style={{ color: accent }}>
              {pctLabel(pct)}
            </span>
          )}
          <span className="font-display text-[14px] font-700 tabular-nums" style={{ color: accent }}>
            {apoyos} {apoyosLabel(apoyos)}
          </span>
        </div>
      ) : (
        <div className="mt-2 text-[12px] text-white/55">
          Sé la primera persona en aportar tu granito.
        </div>
      )}

      {over && (
        <div className="mt-1.5 text-[11px] font-600 uppercase tracking-wide" style={{ color: "#6CB4E4" }}>
          ¡Objetivo superado!
        </div>
      )}
      {previewPct >= PCT_VISIBLE_DESDE && !over && (
        <div className="mt-1.5 text-[12px]" style={{ color: "#6CB4E4" }}>
          Con tu aporte llegamos al <strong>{pctLabel(previewPct)}</strong>
          {previewPct >= 100 ? " · ¡se completa el objetivo!" : ""}
        </div>
      )}
    </div>
  );
}

/** Chip con los días restantes (usado en la página de campaña). */
export function CampaignDaysChip({ campaign }: { campaign: TeamCampaign }) {
  const days = campaignDaysLeft(campaign);
  if (days === null) return null;
  const ended = days < 0;
  const label = ended ? "Campaña finalizada" : days === 0 ? "Último día" : `Quedan ${days} día${days === 1 ? "" : "s"}`;
  const color = ended ? "rgba(255,255,255,.45)" : days <= 7 ? "#f87171" : "#6CB4E4";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-display text-[11px] font-600 uppercase tracking-wide"
      style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.12)", color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {label}
    </span>
  );
}

/**
 * Tarjeta de campaña de equipo para el home: foto arriba, misión, y el medidor
 * de avance. Espejo del diseño de referencia adaptado al estilo de GRANITO.
 */
export function TeamCampaignCard({ campaign }: { campaign: TeamCampaign }) {
  const color = sportColorForTeam(campaign.sport);
  const initials = campaign.team_name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const ended = campaignEnded(campaign);
  const photo = campaign.photo_url;

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-2xl transition-transform hover:-translate-y-1"
      style={{
        background: "#0d2238",
        border: "1px solid rgba(255,255,255,.08)",
        boxShadow: "0 10px 30px rgba(0,0,0,.35)",
      }}
    >
      {/* Foto */}
      <div className="relative h-[200px] w-full shrink-0" style={{ background: `${color}22` }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img {...foto(photo, "(max-width: 640px) 100vw, 400px")} loading="lazy" alt={campaign.team_name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-[56px] font-700" style={{ color }}>
            {initials}
          </div>
        )}
        <span
          className="absolute left-4 top-4 rounded-[4px] px-2.5 py-1 font-display text-[11px] font-600 uppercase tracking-[0.1em] text-white"
          style={{ backgroundColor: color }}
        >
          {campaign.sport}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-display text-[22px] font-700 uppercase leading-none text-white">
          {campaign.team_name}
        </h3>
        {campaign.competition && (
          <p className="mt-1.5 truncate text-[13px] text-white/55">🎯 {campaign.competition}</p>
        )}
        {campaign.goal_purpose && (
          <p className="mt-3 text-[14px] leading-relaxed text-white/65 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden">
            {campaign.goal_purpose}
          </p>
        )}

        <div className="mt-5">
          <LiveCampaignBar campaign={campaign} compact />
        </div>

        <Link
          href={`/equipos/${campaign.slug}`}
          className="mt-5 block rounded-md px-4 py-3 text-center font-display text-[13px] font-700 uppercase tracking-wide transition-transform hover:scale-[1.02]"
          style={
            ended
              ? { border: "1px solid rgba(255,255,255,.25)", color: "rgba(255,255,255,.7)" }
              : { background: "#C9A227", color: "#0A1A2F" }
          }
        >
          {ended ? "Ver campaña" : "Sumá tu granito"}
        </Link>
      </div>
    </article>
  );
}
