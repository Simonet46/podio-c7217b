import { createClient } from "@supabase/supabase-js";
import { armarPieza } from "./placas/armar";
import { dibujar, SinCupo } from "./placas/dibujar";
import { html, type Formato } from "./placas/plantilla";
import { atletaPorId } from "./placas/quien";

/**
 * Servidor de placas para los atletas (Worker `granito-placas`, config en
 * wrangler.placas.jsonc). Lo usa la sección "Tus placas para redes" de
 * Mi perfil (src/app/mi-perfil).
 *
 * Seguridad:
 * - No tiene la clave de servicio de Supabase: consulta con la sesión del
 *   propio atleta, así que las reglas de la base solo le dejan leer lo suyo.
 * - El atleta no elige de quién es la placa: siempre es la suya.
 * - Tope de placas por atleta por día, para no gastar el cupo gratis de
 *   navegador de Cloudflare (10 minutos por día para toda la cuenta).
 */

interface EnvPlacas {
	BROWSER: BrowserRun;
	PLACAS_KV: KVNamespace;
	SUPABASE_URL: string;
	SUPABASE_ANON_KEY: string;
}

const ORIGENES = ["https://somosgranito.com", "https://www.somosgranito.com", "http://localhost:3000"];
const PLANTILLAS_ATLETA = ["presentacion", "progreso", "gracias", "meta"] as const;
type PlantillaAtleta = (typeof PLANTILLAS_ATLETA)[number];
const TOPE_DIARIO = 15;
/** Una placa idéntica (mismos datos y diseño) se devuelve guardada y no gasta cupo. */
const GUARDADA_SEG = 2 * 86400;

function cors(origin: string | null): Record<string, string> {
	return {
		"Access-Control-Allow-Origin": origin && ORIGENES.includes(origin) ? origin : ORIGENES[0],
		"Access-Control-Allow-Methods": "POST, OPTIONS",
		"Access-Control-Allow-Headers": "Authorization, Content-Type",
		"Access-Control-Expose-Headers": "X-Placa-Aviso, X-Placa-Restantes",
		"Access-Control-Max-Age": "86400",
		Vary: "Origin",
	};
}

async function sha256(texto: string) {
	const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
	async fetch(req: Request, env: EnvPlacas, ctx: ExecutionContext): Promise<Response> {
		const h = cors(req.headers.get("Origin"));
		const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status, headers: h });
		if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
		if (new URL(req.url).pathname !== "/placa" || req.method !== "POST") return error(404, "No existe.");

		// 1) ¿Quién pide? La sesión de Supabase del atleta (la misma de Mi perfil).
		const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
		if (!token) return error(401, "Tenés que entrar a tu perfil.");
		const s = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
			auth: { persistSession: false, autoRefreshToken: false },
			global: { headers: { Authorization: `Bearer ${token}` } },
		});
		const { data: u, error: eu } = await s.auth.getUser(token);
		if (eu || !u.user) return error(401, "Tu sesión venció. Volvé a entrar a tu perfil.");

		// 2) Su perfil. Las reglas de la base solo le dejan leer el propio.
		const { data: propio } = await s.from("athletes").select("id").eq("user_id", u.user.id).maybeSingle();
		if (!propio) return error(403, "Tu cuenta no tiene un perfil de atleta.");
		const quien = await atletaPorId(s, propio.id);
		if (!quien) return error(409, "Tu perfil todavía no está publicado en la web. Cuando esté publicado vas a poder armar tus placas.");

		// 3) Qué placa quiere.
		const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
		const plantilla = PLANTILLAS_ATLETA.find((p) => p === body.plantilla) as PlantillaAtleta | undefined;
		const formato = (body.formato === "post" ? "post" : body.formato === "historia" ? "historia" : null) as Formato | null;
		if (!plantilla || !formato) return error(400, "Elegí una plantilla y un formato.");
		const foco = body.foco === "centro" || body.foco === "abajo" ? body.foco : "arriba";
		const r = armarPieza(plantilla, formato, quien, { voz: "atleta", foto_secundaria: body.foto === "secundaria", foco });
		if (!r.ok) return error(409, r.error);

		const imagen = (bytes: ArrayBuffer | Uint8Array, restantes?: number) =>
			new Response(bytes, {
				headers: {
					...h,
					"Content-Type": "image/jpeg",
					"Cache-Control": "no-store",
					...(r.avisos.length ? { "X-Placa-Aviso": encodeURIComponent(r.avisos.join(" ")) } : {}),
					...(restantes !== undefined ? { "X-Placa-Restantes": String(restantes) } : {}),
				},
			});

		// 4) ¿Ya está dibujada igual? Mismo HTML = misma imagen: no gasta cupo.
		const claveImg = `img:${await sha256(html(r.pieza))}`;
		const guardada = await env.PLACAS_KV.get(claveImg, "arrayBuffer");
		if (guardada) return imagen(guardada);

		// 5) Tope por atleta por día (día argentino).
		const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
		const claveCupo = `cupo:${propio.id}:${dia}`;
		const usadas = Number(await env.PLACAS_KV.get(claveCupo)) || 0;
		if (usadas >= TOPE_DIARIO) return error(429, `Llegaste al máximo de ${TOPE_DIARIO} placas por día. Mañana podés armar más.`);

		// 6) Dibujar.
		let alta: Uint8Array;
		try {
			({ alta } = await dibujar(r.pieza, { vista: false }));
		} catch (e) {
			if (e instanceof SinCupo) return error(503, "Hoy ya se armaron muchas placas en Granito. Probá de nuevo mañana.");
			console.error("placa", e);
			return error(502, "No pudimos armar la placa. Probá de nuevo en un rato.");
		}

		ctx.waitUntil(
			Promise.all([
				env.PLACAS_KV.put(claveCupo, String(usadas + 1), { expirationTtl: 2 * 86400 }),
				env.PLACAS_KV.put(claveImg, alta, { expirationTtl: GUARDADA_SEG }),
			]),
		);
		return imagen(alta, TOPE_DIARIO - usadas - 1);
	},
} satisfies ExportedHandler<EnvPlacas>;
