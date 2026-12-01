import { LOGO_BLANCO } from "./logo";

/**
 * Diseño de las placas para redes, en HTML + CSS. Lo dibuja el navegador de
 * Cloudflare (Browser Run), así que se ve igual que la web: fuentes Oswald e
 * Inter reales y fotos en cualquier formato.
 *
 * Basado en la historia que ya genera la web (src/lib/og/story.tsx): foto
 * arriba que se funde en la banda azul, franja de 5 colores, chip del deporte,
 * título en mayúsculas, botón dorado y la marca abajo.
 *
 * Instagram tapa con su interfaz los ~250 px de arriba y de abajo de una
 * historia: el bloque de texto nunca entra en esas zonas.
 */

export const FORMATOS = {
	historia: { w: 1080, h: 1920, foto: 1150, abajo: 270, techo: 520 },
	post: { w: 1080, h: 1350, foto: 760, abajo: 80, techo: 230 },
} as const;
export type Formato = keyof typeof FORMATOS;

const INK = "#0A1A2F";
const GOLD = "#C9A227";
const FLAG = ["#0072CE", "#F4C300", "#111111", "#009F3D", "#DF0024"];

export interface Pieza {
	formato: Formato;
	/** URL pública de la foto (Supabase Storage u otra https). */
	foto?: string | null;
	foco?: "arriba" | "centro" | "abajo";
	/** Color del deporte: chip, monograma y brillo del fondo sin foto. */
	color: string;
	/** Se ven grandes cuando no hay foto (atleta o proyecto). */
	iniciales?: string;
	/** Línea chica dorada arriba del título ("NUEVO EN GRANITO"). */
	antetitulo?: string;
	chip?: string;
	/** Palabra gigante de festejo/agradecimiento ("¡GRACIAS!"). */
	grande?: string;
	titulo: string;
	subtitulo?: string;
	texto?: string;
	progreso?: { pct: number; linea: string; detalle?: string };
	cta?: string;
	/** Sin https://, se muestra al pie ("somosgranito.com/atleta/x"). */
	url: string;
	festejo?: boolean;
}

/** Hacia abajo (99,6% no es 100%) y "<1%" cuando hay algo pero no llega al 1. */
function textoPct(pct: number) {
	if (pct > 0 && pct < 1) return "&lt;1%";
	return `${Math.floor(pct)}%`;
}

function esc(s: string) {
	return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function html(p: Pieza): string {
	const f = FORMATOS[p.formato];
	const k = p.formato === "post" ? 0.86 : 1; // escala de tipografías
	const px = (n: number) => `${Math.round(n * k)}px`;
	const foco = p.foco === "centro" ? "50%" : p.foco === "abajo" ? "85%" : "22%";
	const hayFoto = Boolean(p.foto);
	const pct = p.progreso ? Math.max(0, Math.min(100, p.progreso.pct)) : 0;

	const franja = FLAG.map((c) => `<i style="background:${c}"></i>`).join("");
	// Papel picado solo sobre la banda azul, nunca sobre la foto: no tapa caras.
	const confeti = p.festejo
		? Array.from({ length: 30 }, (_, i) => {
				// Posiciones fijas (no al azar) para que dos placas iguales salgan iguales.
				const desde = f.foto - 140;
				const x = (i * 197) % 1060;
				const y = desde + ((i * 131) % (f.h - desde - 40));
				const c = [GOLD, ...FLAG.filter((x) => x !== "#111111")][i % 5];
				const r = (i * 37) % 180;
				return `<b style="left:${x}px;top:${y}px;background:${c};transform:rotate(${r}deg)"></b>`;
			}).join("")
		: "";

	return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Oswald:wght@500;600;700&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${f.w}px;height:${f.h}px;overflow:hidden}
body{background:${INK};font-family:Inter,sans-serif;color:#fff;position:relative;-webkit-font-smoothing:antialiased}
.fondo{position:absolute;inset:0;background:
  radial-gradient(900px 700px at 85% 8%, ${p.color}66 0%, transparent 65%),
  radial-gradient(800px 600px at 0% 45%, ${GOLD}26 0%, transparent 60%), ${INK}}
.mono{position:absolute;left:0;right:0;top:${Math.round(f.foto * 0.3)}px;display:flex;justify-content:center}
.mono div{width:${px(300)};height:${px(300)};border-radius:${px(64)};border:${px(8)} solid ${p.color};background:${p.color}22;color:${p.color};
  font:700 ${px(124)}/1 Oswald,sans-serif;display:flex;align-items:center;justify-content:center;letter-spacing:2px}
.foto{position:absolute;left:0;top:0;width:${f.w}px;height:${f.foto}px;overflow:hidden}
.foto img{width:100%;height:100%;object-fit:cover;object-position:50% ${foco};display:block}
.fade{position:absolute;left:0;right:0;top:${f.foto - 460}px;height:461px;
  background:linear-gradient(180deg,rgba(10,26,47,0) 0%,rgba(10,26,47,.55) 45%,rgba(10,26,47,.92) 80%,${INK} 100%)}
.sin-foto .foto,.sin-foto .fade{display:none}
.franja{position:absolute;left:0;top:0;width:100%;height:18px;display:flex;z-index:3}
.franja i{flex:1}
.confeti b{position:absolute;width:22px;height:10px;border-radius:3px;opacity:.55;z-index:2}
.bloque{position:absolute;left:80px;right:80px;bottom:${f.abajo}px;display:flex;flex-direction:column;align-items:flex-start;z-index:4}
.ante{font:600 ${px(32)}/1 Oswald,sans-serif;letter-spacing:6px;text-transform:uppercase;color:${GOLD};margin-bottom:${px(18)};text-shadow:0 2px 12px rgba(10,26,47,.6)}
.chip{background:${p.color};color:#fff;font:700 ${px(28)}/1 Inter,sans-serif;letter-spacing:3px;text-transform:uppercase;padding:${px(12)} ${px(24)};border-radius:8px}
.grande{font:700 ${px(150)}/.95 Oswald,sans-serif;text-transform:uppercase;color:${GOLD};margin-top:${px(10)};letter-spacing:1px}
.titulo{font:700 ${px(118)}/1.0 Oswald,sans-serif;text-transform:uppercase;margin-top:${px(22)};max-width:100%;overflow-wrap:break-word;text-shadow:0 2px 24px rgba(10,26,47,.35)}
.grande+.titulo{font-size:${px(74)};margin-top:${px(18)}}
.sub{font:500 ${px(38)}/1.3 Inter,sans-serif;color:rgba(255,255,255,.68);margin-top:${px(14)}}
.texto{display:flex;margin-top:${px(30)};max-width:100%}
.texto i{flex:none;width:6px;border-radius:6px;background:${GOLD};margin-right:${px(26)}}
.texto p{font:400 ${px(36)}/1.4 Inter,sans-serif;color:rgba(255,255,255,.86);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${p.formato === "post" ? 3 : 4};overflow:hidden}
.prog{width:100%;margin-top:${px(34)}}
.prog .fila{display:flex;align-items:baseline;gap:${px(22)}}
.prog .pct{font:700 ${px(96)}/1 Oswald,sans-serif;color:${GOLD}}
.prog .linea{font:600 ${px(34)}/1.25 Inter,sans-serif;color:#fff}
.prog .barra{height:${px(26)};border-radius:99px;background:rgba(255,255,255,.14);margin-top:${px(18)};overflow:hidden}
.prog .barra i{display:block;height:100%;width:${pct}%;min-width:${pct > 0 ? 26 : 0}px;border-radius:99px;background:linear-gradient(90deg,${GOLD},#E8C766)}
.prog .det{font:500 ${px(30)}/1.3 Inter,sans-serif;color:rgba(255,255,255,.6);margin-top:${px(14)}}
.cta{background:${GOLD};color:${INK};font:800 ${px(44)}/1 Inter,sans-serif;padding:${px(26)} ${px(48)};border-radius:${px(18)};margin-top:${px(44)}}
.pie{display:flex;flex-wrap:wrap;align-items:center;gap:${px(16)} ${px(28)};margin-top:${px(44)};width:100%}
.pie svg{height:${px(66)};width:auto;flex:none}
.pie span{font:500 ${px(30)}/1.2 Inter,sans-serif;color:rgba(255,255,255,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
</style></head><body${hayFoto ? "" : ' class="sin-foto"'}>
<div class="fondo"></div>
${!hayFoto && p.iniciales ? `<div class="mono"><div>${esc(p.iniciales)}</div></div>` : ""}
${hayFoto ? `<div class="foto"><img src="${esc(p.foto!)}" alt="" onerror="document.body.classList.add('sin-foto')"></div><div class="fade"></div>` : ""}
<div class="confeti">${confeti}</div>
<div class="franja">${franja}</div>
<div class="bloque">
  ${p.antetitulo ? `<div class="ante">${esc(p.antetitulo)}</div>` : ""}
  ${p.chip ? `<div class="chip">${esc(p.chip)}</div>` : ""}
  ${p.grande ? `<div class="grande">${esc(p.grande)}</div>` : ""}
  <div class="titulo">${esc(p.titulo)}</div>
  ${p.subtitulo ? `<div class="sub">${esc(p.subtitulo)}</div>` : ""}
  ${p.texto ? `<div class="texto"><i></i><p>${esc(p.texto)}</p></div>` : ""}
  ${
		p.progreso
			? `<div class="prog"><div class="fila"><span class="pct">${textoPct(p.progreso.pct)}</span><span class="linea">${esc(p.progreso.linea)}</span></div><div class="barra"><i></i></div>${p.progreso.detalle ? `<div class="det">${esc(p.progreso.detalle)}</div>` : ""}</div>`
			: ""
	}
  ${p.cta ? `<div class="cta">${esc(p.cta)}</div>` : ""}
  <div class="pie">${LOGO_BLANCO}<span>${esc(p.url)}</span></div>
</div>
<script>
// Achica el título (y si hace falta el texto) hasta que el bloque no se meta
// en la zona que tapa Instagram ni se coma toda la foto.
(async () => {
  await document.fonts.ready;
  const img = document.querySelector('.foto img');
  if (img && !img.complete) await new Promise((r) => { img.onload = r; img.addEventListener('error', r); setTimeout(r, 8000); });
  const bloque = document.querySelector('.bloque');
  const titulo = document.querySelector('.titulo');
  const grande = document.querySelector('.grande');
  const texto = document.querySelector('.texto p');
  const techo = ${f.techo};
  const ancho = ${f.w - 160};
  for (const el of [grande, titulo]) {
    if (!el) continue;
    let s = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > ancho && s > 40) { s -= 2; el.style.fontSize = s + 'px'; }
  }
  for (let i = 0; i < 60 && bloque.getBoundingClientRect().top < techo; i++) {
    const s = parseFloat(getComputedStyle(titulo).fontSize);
    if (s > ${Math.round(60 * k)}) { titulo.style.fontSize = (s - 4) + 'px'; continue; }
    if (texto) {
      const t = parseFloat(getComputedStyle(texto).fontSize);
      if (t > 26) { texto.style.fontSize = (t - 1) + 'px'; continue; }
    }
    break;
  }
  // El fundido de la foto arranca bien arriba del texto: si el bloque quedó
  // alto (nombre largo, foto clara), el dorado igual se lee.
  const fade = document.querySelector('.fade');
  if (fade) {
    const arriba = Math.max(0, Math.min(${f.foto - 460}, bloque.getBoundingClientRect().top - 320));
    const alto = ${f.foto} - arriba + 1;
    fade.style.top = arriba + 'px';
    fade.style.height = alto + 'px';
    fade.style.background = 'linear-gradient(180deg, rgba(10,26,47,0) 0px, rgba(10,26,47,.82) 300px, rgba(10,26,47,.95) '
      + Math.max(alto - 100, 301) + 'px, ${INK} ' + alto + 'px)';
  }
  window.__listo = true;
})();
</script>
</body></html>`;
}
