import { env } from "cloudflare:workers";
import puppeteer, { type Browser } from "@cloudflare/puppeteer";
import { FORMATOS, html, type Pieza } from "./plantilla";

/** Se terminó el cupo diario de navegador (plan gratis: 10 minutos por día). */
export class SinCupo extends Error {}

/** Cuánto queda vivo el navegador después de una placa, por si piden otra enseguida. */
const VIVO_MS = 20_000;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Abre un navegador de Cloudflare. Primero intenta reusar uno que quedó vivo:
 * el plan gratis deja abrir uno nuevo cada 20 segundos.
 */
async function abrir(): Promise<Browser> {
	// Si recién se usó uno, puede tardar un par de segundos en figurar libre:
	// mientras tanto Cloudflare no deja abrir otro (429). Reintentamos ~25 s.
	const hasta = Date.now() + 25_000;
	for (;;) {
		const reusado = await reusar();
		if (reusado) return reusado;
		try {
			return await puppeteer.launch(env.BROWSER, { keep_alive: VIVO_MS });
		} catch (e) {
			const msg = String((e as Error)?.message ?? e);
			if (/time limit exceeded|today/i.test(msg)) throw new SinCupo(msg);
			if (!/429/.test(msg) || Date.now() > hasta) throw e;
			await esperar(2_000);
		}
	}
}

async function reusar(): Promise<Browser | null> {
	try {
		const libres = (await puppeteer.sessions(env.BROWSER)).filter((s) => !s.connectionId);
		for (const s of libres) {
			try {
				return await puppeteer.connect(env.BROWSER, s.sessionId);
			} catch {
				// Se cerró justo; probamos la siguiente.
			}
		}
	} catch {
		// Si falla la lista de sesiones, se abre uno nuevo.
	}
	return null;
}

/** Dibuja la pieza: JPEG en alta para descargar y una vista previa chica (base64) para el chat. */
export async function dibujar(p: Pieza): Promise<{ alta: Uint8Array; vista: string }>;
export async function dibujar(p: Pieza, o: { vista: false }): Promise<{ alta: Uint8Array; vista: null }>;
export async function dibujar(p: Pieza, o: { vista?: boolean } = {}): Promise<{ alta: Uint8Array; vista: string | null }> {
	const { w, h } = FORMATOS[p.formato];
	const browser = await abrir();
	try {
		const page = await browser.newPage();
		try {
			await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
			await page.setContent(html(p), { waitUntil: "load", timeout: 25_000 });
			await page.waitForFunction("window.__listo === true", { timeout: 12_000 });
			const alta = (await page.screenshot({ type: "jpeg", quality: 90 })) as Uint8Array;
			// La vista previa chica es para el chat del conector; la web no la necesita.
			const vista =
				o.vista === false
					? null
					: ((await page.screenshot({
							type: "jpeg",
							quality: 72,
							encoding: "base64",
							clip: { x: 0, y: 0, width: w, height: h, scale: 0.5 },
						})) as string);
			return { alta, vista };
		} finally {
			await page.close().catch(() => {});
		}
	} finally {
		// disconnect y no close: el navegador sigue vivo VIVO_MS por si piden otra.
		await browser.disconnect();
	}
}
