"use client";

import { useEffect, useRef, useState } from "react";
import { DIPLOMA_TIERS, diplomaTier, SITE } from "@/config/site";
import { formatMoney } from "@/lib/money";
import { recallDonorName } from "@/lib/multiAporte";
import { StoryImageViewer } from "./StoryImageViewer";

const W = 1600;
const H = 1131;
const RIBBON = ["#0072CE", "#F4C300", "#1A1A1A", "#009F3D", "#DF0024"];

/**
 * Diploma de apoyo descargable. Se dibuja en un canvas (fuentes de la marca) y
 * se exporta como PNG para compartir o imprimir. Nivel bronce/plata/oro según
 * el monto del aporte.
 */
export function Diploma({
  defaultName = "",
  targetPhrase,
  amount,
  monthly = false,
}: {
  defaultName?: string;
  /** A quién se apoyó: un atleta, varios ("A, B y C") o un equipo. Sin dato,
   *  el diploma dice "por apoyar al deporte argentino". */
  targetPhrase?: string | null;
  amount: number;
  monthly?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(defaultName);
  // Si dejó su nombre al aportar, viene precargado (queda en su navegador).
  useEffect(() => {
    if (!defaultName) setName((prev) => prev || recallDonorName());
  }, [defaultName]);
  /** Diploma vertical ya dibujado (URL temporal), abierto para descargar. */
  const [story, setStory] = useState<string | null>(null);
  const [armando, setArmando] = useState(false);
  const tierKey = diplomaTier(amount);
  const tier = DIPLOMA_TIERS[tierKey];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const root = getComputedStyle(document.documentElement);
    const display =
      root.getPropertyValue("--font-oswald").trim() || "Impact, sans-serif";
    const body = root.getPropertyValue("--font-inter").trim() || "Arial, sans-serif";

    const draw = () => {
      // letterSpacing es una API reciente del canvas; casteamos para los tipos.
      const cany = ctx as CanvasRenderingContext2D & { letterSpacing: string };
      const displayName = (name.trim() || "Hincha del deporte argentino").toUpperCase();
      const date = new Date().toLocaleDateString("es-AR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      // Fondo
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0F2440");
      bg.addColorStop(1, "#0A1A2F");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Bordes
      ctx.strokeStyle = tier.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(36, 36, W - 72, H - 72);
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 2;
      ctx.strokeRect(52, 52, W - 104, H - 104);

      // Franja de 5 colores (arriba y abajo)
      const drawRibbon = (y: number) => {
        const x0 = 72;
        const w = (W - 144) / 5;
        RIBBON.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(x0 + i * w, y, w, 12);
        });
      };
      drawRibbon(76);
      drawRibbon(H - 88);

      ctx.textAlign = "center";

      // Marca
      ctx.textAlign = "left";
      ctx.fillStyle = "#C9A227";
      ctx.font = `700 44px ${display}`;
      ctx.fillText(SITE.brand, 80, 158);
      // El lema arranca donde termina el logo (medido): con una posición fija
      // quedaba pisado por "GRANITO".
      const brandW = ctx.measureText(SITE.brand).width;
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.font = `600 18px ${display}`;
      cany.letterSpacing = "3px";
      ctx.fillText("APOYO AL DEPORTE", 80 + brandW + 22, 156);
      cany.letterSpacing = "0px";

      ctx.textAlign = "center";
      const cx = W / 2;

      // Título
      ctx.fillStyle = "#C9A227";
      ctx.font = `600 30px ${display}`;
      cany.letterSpacing = "8px";
      ctx.fillText("DIPLOMA DE", cx, 290);
      cany.letterSpacing = "0px";

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 96px ${display}`;
      ctx.fillText("APOYO AL DEPORTE", cx, 390);
      ctx.fillText("ARGENTINO", cx, 488);

      // Otorgado a
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = `italic 30px Georgia, serif`;
      ctx.fillText("Otorgado con orgullo a", cx, 588);

      // Nombre
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 78px ${display}`;
      ctx.fillText(displayName, cx, 668);

      // Línea decorativa
      ctx.strokeStyle = tier.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 180, 692);
      ctx.lineTo(cx + 180, 692);
      ctx.stroke();

      // Frase del aporte: a quién apoyó, con el nombre bien visible.
      const target = (targetPhrase ?? "").trim();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = `26px ${body}`;
      if (target) {
        ctx.fillText("por apoyar el camino de", cx, 742);
        ctx.fillStyle = tier.accent;
        // Con varios atletas el renglón se achica y, si hace falta, baja a dos.
        const size = target.length > 60 ? 32 : 40;
        ctx.font = `600 ${size}px ${display}`;
        cany.letterSpacing = "1px";
        wrapText(ctx, target.toUpperCase(), cx, 794, 1280, size + 6);
        cany.letterSpacing = "0px";
      } else {
        ctx.fillText("por apoyar al deporte argentino", cx, 760);
      }

      // Sello del nivel (medalla)
      const sx = cx;
      const sy = 922;
      const r = 70;
      const grad = ctx.createRadialGradient(sx - 20, sy - 20, 8, sx, sy, r);
      grad.addColorStop(0, tier.accent);
      grad.addColorStop(1, tier.color);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#0A1A2F";
      ctx.font = `600 16px ${display}`;
      cany.letterSpacing = "2px";
      ctx.fillText("NIVEL", sx, sy - 14);
      ctx.font = `700 32px ${display}`;
      ctx.fillText(tier.label.toUpperCase(), sx, sy + 22);
      cany.letterSpacing = "0px";

      // Pie: aporte + fecha
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = `20px ${body}`;
      ctx.textAlign = "left";
      ctx.fillText(
        `Aporte: ${formatMoney(amount)}${monthly ? " / mes" : ""}`,
        90,
        H - 130,
      );
      ctx.textAlign = "right";
      ctx.fillText(date, W - 90, H - 130);
      ctx.textAlign = "center";
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw);
    } else {
      draw();
    }
  }, [name, targetPhrase, amount, monthly, tier]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `diploma-granito-${tierKey}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  /** Arma el diploma en vertical (1080x1920) y lo abre para descargarlo. */
  async function openStory() {
    if (armando) return;
    setArmando(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const root = getComputedStyle(document.documentElement);
      const canvas = document.createElement("canvas");
      canvas.width = SW;
      canvas.height = SH;
      drawStory(canvas, {
        display: root.getPropertyValue("--font-oswald").trim() || "Impact, sans-serif",
        body: root.getPropertyValue("--font-inter").trim() || "Arial, sans-serif",
        name,
        target: (targetPhrase ?? "").trim(),
        amount,
        monthly,
        tier,
      });
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      if (blob) setStory(URL.createObjectURL(blob));
    } finally {
      setArmando(false);
    }
  }

  function closeStory() {
    if (story) URL.revokeObjectURL(story);
    setStory(null);
  }

  return (
    <div
      className="mt-8 overflow-hidden rounded-2xl p-5 text-left sm:p-6"
      style={{
        background: "#0d2238",
        border: `2px solid ${tier.color}55`,
        boxShadow: `0 0 40px ${tier.color}18`,
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-3 w-3 rounded-full"
          style={{ backgroundColor: tier.color }}
          aria-hidden
        />
        <h2 className="font-display text-xl font-700 uppercase tracking-wide text-white">
          Tu diploma de apoyo · Nivel {tier.label}
        </h2>
      </div>
      <p className="mt-1 text-sm text-white/55">
        Sos parte de los que apoyan al deporte argentino. Descargá tu diploma y
        compartilo.
      </p>

      <label className="mt-4 block">
        <span className="eyebrow text-white/45">Tu nombre (para el diploma)</span>
        <input
          type="text"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          placeholder="Escribí tu nombre"
          className="mt-1 w-full rounded-lg px-3 py-2.5 font-display text-lg text-white outline-none transition-colors"
          style={{
            background: "rgba(255,255,255,.06)",
            border: "1px solid rgba(255,255,255,.14)",
          }}
        />
      </label>

      {/* Vista previa del diploma */}
      <div
        className="mt-4 overflow-hidden rounded-xl"
        style={{ border: `1px solid ${tier.color}44` }}
      >
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block h-auto w-full"
          aria-label="Vista previa del diploma de apoyo"
        />
      </div>

      <button
        onClick={download}
        className="mt-4 w-full rounded-lg py-3.5 font-display text-base font-700 uppercase tracking-wide text-ink transition-all hover:-translate-y-0.5"
        style={{ background: tier.color }}
      >
        Descargar diploma
      </button>
      <button
        onClick={openStory}
        disabled={armando}
        className="mt-2.5 w-full rounded-lg border px-3 py-3.5 font-display text-base font-700 uppercase leading-snug tracking-wide text-white transition-all hover:-translate-y-0.5 disabled:opacity-60"
        style={{ borderColor: `${tier.color}aa`, background: `${tier.color}1f` }}
      >
        {armando ? "Preparando…" : "Descargar en vertical para tu historia de Instagram"}
      </button>

      {story && (
        <StoryImageViewer
          imageUrl={story}
          fileName={`diploma-granito-${tierKey}-historia.png`}
          title="Tu diploma para Instagram"
          hint="En el celular también podés mantener apretada la imagen y elegir «Guardar en Fotos». Después subila a tu historia desde Instagram."
          onClose={closeStory}
        />
      )}
    </div>
  );
}

const SW = 1080;
const SH = 1920;

/**
 * Diploma en vertical para historias de Instagram (1080x1920). Mismo contenido
 * que el horizontal, reacomodado; arriba y abajo queda aire porque Instagram
 * tapa esas franjas con su propia interfaz.
 */
function drawStory(
  canvas: HTMLCanvasElement,
  o: {
    display: string;
    body: string;
    name: string;
    target: string;
    amount: number;
    monthly: boolean;
    tier: { color: string; accent: string; label: string };
  },
) {
  const ctx = canvas.getContext("2d") as
    | (CanvasRenderingContext2D & { letterSpacing: string })
    | null;
  if (!ctx) return;
  const { display, body, tier } = o;
  const cx = SW / 2;

  const bg = ctx.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, "#0F2440");
  bg.addColorStop(1, "#0A1A2F");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SW, SH);

  ctx.strokeStyle = tier.accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, SW - 72, SH - 72);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, SW - 108, SH - 108);

  const ribbon = (y: number) => {
    const w = (SW - 152) / 5;
    RIBBON.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(76 + i * w, y, w, 14);
    });
  };
  ribbon(84);
  ribbon(SH - 98);

  ctx.textAlign = "center";

  // Marca
  ctx.fillStyle = "#C9A227";
  ctx.font = `700 68px ${display}`;
  ctx.fillText(SITE.brand, cx, 340);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = `600 22px ${display}`;
  ctx.letterSpacing = "5px";
  ctx.fillText("APOYO AL DEPORTE", cx, 384);

  // Título
  ctx.fillStyle = "#C9A227";
  ctx.font = `600 34px ${display}`;
  ctx.letterSpacing = "9px";
  ctx.fillText("DIPLOMA DE", cx, 560);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 122px ${display}`;
  ctx.fillText("APOYO AL", cx, 690);
  ctx.fillText("DEPORTE", cx, 814);
  ctx.fillText("ARGENTINO", cx, 938);

  // Otorgado a
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = `italic 36px Georgia, serif`;
  ctx.fillText("Otorgado con orgullo a", cx, 1066);

  // Nombre: se achica hasta entrar en el ancho.
  const displayName = (o.name.trim() || "Hincha del deporte argentino").toUpperCase();
  let size = 96;
  ctx.fillStyle = "#FFFFFF";
  do {
    ctx.font = `700 ${size}px ${display}`;
    size -= 4;
  } while (ctx.measureText(displayName).width > SW - 190 && size > 40);
  ctx.fillText(displayName, cx, 1170);

  ctx.strokeStyle = tier.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 200, 1202);
  ctx.lineTo(cx + 200, 1202);
  ctx.stroke();

  // A quién apoyó
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `30px ${body}`;
  if (o.target) {
    ctx.fillText("por apoyar el camino de", cx, 1274);
    ctx.fillStyle = tier.accent;
    const t = o.target.length > 44 ? 40 : 48;
    ctx.font = `600 ${t}px ${display}`;
    ctx.letterSpacing = "1px";
    // Varios atletas ("A, B y C"): un nombre por renglón, para que ningún
    // apellido quede colgando solo.
    const partes = o.target.toUpperCase().split(", ");
    if (partes.length > 1) {
      const m = partes[partes.length - 1].match(/^(.*) ([YE] .*)$/);
      const lineas = m
        ? [...partes.slice(0, -1).map((p) => `${p},`), m[1], m[2]]
        : partes.map((p, i) => (i < partes.length - 1 ? `${p},` : p));
      lineas.forEach((l, i) => ctx.fillText(l, cx, 1340 + i * (t + 8)));
    } else {
      wrapText(ctx, o.target.toUpperCase(), cx, 1340, SW - 200, t + 8);
    }
    ctx.letterSpacing = "0px";
  } else {
    ctx.fillText("por apoyar al deporte argentino", cx, 1290);
  }

  // Medalla del nivel
  const sy = 1580;
  const r = 84;
  const grad = ctx.createRadialGradient(cx - 24, sy - 24, 10, cx, sy, r);
  grad.addColorStop(0, tier.accent);
  grad.addColorStop(1, tier.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#0A1A2F";
  ctx.font = `600 19px ${display}`;
  ctx.letterSpacing = "2px";
  ctx.fillText("NIVEL", cx, sy - 16);
  ctx.font = `700 38px ${display}`;
  ctx.fillText(tier.label.toUpperCase(), cx, sy + 26);
  ctx.letterSpacing = "0px";

  // Pie
  const date = new Date().toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = `24px ${body}`;
  ctx.fillText(`Aporte: ${formatMoney(o.amount)}${o.monthly ? " / mes" : ""}  ·  ${date}`, cx, 1724);
  ctx.fillStyle = "#C9A227";
  ctx.font = `600 26px ${display}`;
  ctx.letterSpacing = "2px";
  ctx.fillText("SOMOSGRANITO.COM", cx, 1772);
  ctx.letterSpacing = "0px";
}

/** Dibuja texto centrado con salto de línea por ancho máximo. */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(" ");
  let line = "";
  let curY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = word;
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, curY);
}
