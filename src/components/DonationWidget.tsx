"use client";

import { rememberDonorName } from "@/lib/multiAporte";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PRESET_AMOUNTS, PLATFORM_FEE_RATE } from "@/config/site";
import { breakdown, formatMoney } from "@/lib/money";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { recordAcceptance } from "@/lib/legal";
import { Ribbon } from "./Ribbon";
import { AmountSlider } from "./AmountSlider";
import { track } from "@/lib/track";

/** A quién va el aporte. */
export interface DonationTarget {
  kind: "athlete" | "team" | "all";
  /** slug del atleta o equipo (no aplica a 'all'). */
  slug?: string;
  /** Título del widget, ej. "Apoyá a Lucía". */
  title: string;
  /** Para 'team' y 'all': entre cuántos atletas se reparte el aporte. */
  splitCount?: number;
}

export function DonationWidget({
  target,
  canReceive = true,
}: {
  target: DonationTarget;
  /** false cuando el beneficiario todavía no tiene vía de cobro (sin Mercado
   *  Pago conectado). El perfil se ve, pero no se puede aportar: si dejáramos
   *  el botón activo, el aporte caería al modo demo y el hincha se iría
   *  creyendo que donó, sin que se cobre nada. */
  canReceive?: boolean;
}) {
  const [amount, setAmount] = useState<number>(PRESET_AMOUNTS.once[1]);
  const [custom, setCustom] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [donorName, setDonorName] = useState("");
  /** Falló la creación del pago. Se dice, no se disimula. */
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const presets = PRESET_AMOUNTS.once;
  const { fee, net } = breakdown(amount);
  const feePct = Math.round(PLATFORM_FEE_RATE * 100);
  const split = target.splitCount && target.splitCount > 0 ? target.splitCount : null;
  const perEach = split ? net / split : net;

  const cta = useMemo(() => {
    if (amount <= 0) return "Ingresá un monto";
    return `Aportar ${formatMoney(amount)}`;
  }, [amount]);

  function selectPreset(value: number) {
    setAmount(value);
    setCustom("");
  }

  function onCustom(raw: string) {
    setCustom(raw);
    const parsed = parseFloat(raw);
    setAmount(Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
  }

  async function handleSubmit() {
    if (amount <= 0 || loading || !canReceive) return;
    setLoading(true);
    setError(null);

    // Registrar evidencia de aceptación de los Términos del Donante (Kahale
    // secc. 10). Best-effort: no bloquea el aporte si falla.
    void recordAcceptance({
      actorType: "donante",
      context: "donacion",
      docTypes: ["terminos-donante"],
      relatedId: target.slug ?? target.kind,
      meta: { amount, kind: target.kind, split },
    });

    // Sin Supabase configurado no existe cobro posible: es la demo local, y la
    // pantalla de gracias es parte de la demo. En producción NUNCA se llega
    // acá.
    if (!isSupabaseConfigured) {
      irAGracias();
      return;
    }

    // Aporte a un atleta con Mercado Pago conectado → checkout real (split
    // 93/7). Si no conseguimos el link, se avisa: antes esto caía en la
    // pantalla de "¡Gracias!" y el hincha se iba creyendo que había donado
    // sin que se cobrara nada.
    if (target.kind === "athlete" && target.slug) {
      track("apoyar_click", `/atleta/${target.slug}/`);
      try {
        const supabase = await getSupabase();
        if (supabase) {
          const { data, error: fnError } = await supabase.functions.invoke(
            "mp-create-preference",
            { body: { slug: target.slug, amount, type: "once", donorName: donorName.trim() || undefined } },
          );
          const url = data?.init_point ?? data?.sandbox_init_point;
          if (url) {
            track("checkout", `/atleta/${target.slug}/`);
            rememberDonorName(donorName);
            window.location.href = url;
            return;
          }
          console.error("mp-create-preference sin link de pago:", fnError ?? data);
        }
      } catch (e) {
        console.error("mp-create-preference falló:", e);
      }
    }

    setLoading(false);
    setError(
      "No pudimos abrir el pago y no se te cobró nada. Probá de nuevo en un momento; si sigue igual, escribinos a hola@somosgranito.com.",
    );
  }

  /** Pantalla de gracias de la demo local (sin Supabase). */
  function irAGracias() {
    const params = new URLSearchParams({
      kind: target.kind,
      amount: String(amount),
      type: "once",
    });
    if (target.slug) params.set("slug", target.slug);
    if (split) params.set("split", String(split));
    router.push(`/gracias?${params.toString()}`);
  }

  // Sin vía de cobro: mostramos el perfil igual, pero decimos la verdad en
  // lugar de simular un aporte que no se cobraría.
  if (!canReceive) {
    return (
      <div
        className="overflow-hidden rounded-xl"
        style={{
          background: "#0d2238",
          border: "1px solid rgba(255,255,255,.12)",
          boxShadow: "0 24px 60px rgba(0,0,0,.45)",
        }}
      >
        <Ribbon tall />
        <div className="p-5 sm:p-6">
          <h2 className="font-display text-xl font-600 uppercase tracking-wide text-white">
            {target.title}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Todavía no puede recibir aportes: está terminando de conectar su
            cuenta de cobro. En cuanto la conecte, vas a poder apoyar desde acá.
          </p>
          <button
            disabled
            className="mt-5 w-full cursor-not-allowed rounded-lg py-3.5 font-display text-base font-700 uppercase tracking-wide"
            style={{ background: "rgba(255,255,255,.07)", color: "rgba(255,255,255,.45)" }}
          >
            Aportes no disponibles todavía
          </button>
          <p className="mt-3 text-center text-xs leading-relaxed text-white/35">
            Mientras tanto, podés seguir su historia y compartirla.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded-xl"
      style={{
        background: "#0d2238",
        border: "1px solid rgba(201,162,39,.28)",
        boxShadow: "0 24px 60px rgba(0,0,0,.45)",
      }}
    >
      <Ribbon tall />
      <div className="p-5 sm:p-6">
        <h2 className="font-display text-xl font-600 uppercase tracking-wide text-white">
          {target.title}
        </h2>

        {/* Montos preset */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          {presets.map((value) => {
            const selected = !custom && amount === value;
            return (
              <button
                key={value}
                onClick={() => selectPreset(value)}
                aria-pressed={selected}
                className="rounded-lg py-3 font-display text-lg font-600 transition-all"
                style={
                  selected
                    ? {
                        background: "rgba(201,162,39,.15)",
                        border: "1px solid rgba(201,162,39,.7)",
                        color: "#C9A227",
                      }
                    : {
                        background: "rgba(255,255,255,.05)",
                        border: "1px solid rgba(255,255,255,.1)",
                        color: "rgba(255,255,255,.8)",
                      }
                }
              >
                {formatMoney(value)}
              </button>
            );
          })}
        </div>

        {/* Deslizador: arrastrás y el monto se escribe solo */}
        <div className="mt-4">
          <AmountSlider
            value={amount}
            min={1000}
            max={100_000}
            step={500}
            onChange={(v) => { setAmount(v); setCustom(""); setError(null); }}
          />
        </div>

        {/* Monto libre */}
        <label className="mt-4 block">
          <span className="eyebrow text-white/40">Otro monto</span>
          <div
            className="mt-1 flex items-center rounded-lg px-3 transition-colors focus-within:border-celeste"
            style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.12)" }}
          >
            <span className="font-display text-lg text-white/40">$</span>
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step="1"
              value={custom}
              onChange={(e) => onCustom(e.target.value)}
              placeholder="0"
              aria-label="Monto personalizado en pesos"
              className="w-full bg-transparent px-2 py-2.5 font-display text-lg text-white outline-none placeholder:text-white/25"
            />
          </div>
        </label>

        {/* Nombre para el muro de hinchas (opcional) */}
        <input
          type="text"
          value={donorName}
          onChange={(e) => setDonorName(e.target.value)}
          placeholder="Tu nombre (opcional, aparece en el muro de hinchas)"
          autoComplete="name"
          maxLength={60}
          className="mt-3 w-full rounded-lg px-3 py-2.5 text-[14px] text-white outline-none placeholder:text-white/35"
          style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.12)" }}
        />

        {/* Desglose transparente en vivo */}
        <dl
          className="mt-5 space-y-1.5 rounded-lg p-4 text-sm"
          style={{ background: "rgba(0,0,0,.25)", border: "1px solid rgba(255,255,255,.07)" }}
        >
          <Row label="Tu aporte" value={formatMoney(amount, { cents: true })} />
          <Row
            label={`Comisión plataforma (${feePct}%)`}
            value={`–${formatMoney(fee, { cents: true })}`}
            muted
          />
          <div className="my-1" style={{ borderTop: "1px solid rgba(255,255,255,.08)" }} />
          {split ? (
            <>
              <Row
                label={`Se reparte entre ${split} ${target.kind === "team" ? "jugadores" : "atletas"}`}
                value={formatMoney(net, { cents: true })}
              />
              <Row
                label="Cada uno recibe"
                value={formatMoney(perEach, { cents: true })}
                strong
              />
            </>
          ) : (
            <Row
              label="El atleta recibe"
              value={formatMoney(net, { cents: true })}
              strong
            />
          )}
        </dl>

        {/* Declaración de donación (naturaleza del aporte) */}
        <p className="mt-3 text-[12px] leading-relaxed text-white/45">
          Tu aporte es una <strong className="text-white/70">donación</strong>, sin
          contraprestación económica. No es una inversión ni genera derechos sobre
          resultados{split ? " deportivos" : ""}. El aporte llega directo a la cuenta
          del {target.kind === "team" ? "equipo" : "atleta"}; {" "}
          la plataforma no retiene los fondos.
        </p>

        {/* CTA */}
        <button
          onClick={handleSubmit}
          disabled={amount <= 0 || loading}
          className="mt-4 w-full rounded-lg bg-gold py-3.5 font-display text-base font-700 uppercase tracking-wide text-ink transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
          style={{ boxShadow: amount > 0 ? "0 12px 28px rgba(201,162,39,.28)" : "none" }}
        >
          {loading ? "Redirigiendo…" : cta}
        </button>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg px-3.5 py-3 text-[13px] leading-relaxed"
            style={{ background: "rgba(223,0,36,.12)", border: "1px solid rgba(223,0,36,.35)", color: "#ff9aa7" }}
          >
            {error}
          </p>
        )}

        <p className="mt-3 text-center text-xs leading-relaxed text-white/35">
          Pago seguro · procesado vía Mercado Pago.
          <br />
          Al aportar aceptás los{" "}
          <Link href="/legal/donantes" target="_blank" className="text-gold/80 underline hover:text-gold">
            Términos del Donante
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  muted,
  strong,
}: {
  label: string;
  value: string;
  muted?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={muted ? "text-white/35" : "text-white/65"}>{label}</dt>
      <dd
        className={`shrink-0 font-display tabular-nums ${
          strong
            ? "text-lg font-700 text-gold"
            : muted
              ? "text-white/35"
              : "font-600 text-white"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
