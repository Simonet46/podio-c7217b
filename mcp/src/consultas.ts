import { env } from "cloudflare:workers";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { db } from "./db";

// Herramientas que solo leen. Todas devuelven JSON con claves en español; el
// modelo (Claude o ChatGPT) lo redacta para el usuario.

const SOLO_LECTURA = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;
const COMISION = 0.07; // igual que PLATFORM_FEE_RATE en supabase/functions/_shared/util.ts

export function ok(data: unknown) {
	return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 1) }] };
}
export function fallo(mensaje: string) {
	return { content: [{ type: "text" as const, text: mensaje }], isError: true };
}

export const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;
const neto = (d: { amount: number | null; net_amount: number | null }) =>
	Number(d.net_amount ?? Number(d.amount ?? 0) * (1 - COMISION));
const linkAtleta = (slug: string | null) => (slug ? `${env.SITE_URL}/atleta/${slug}/` : null);
const linkCampana = (slug: string | null) => (slug ? `${env.SITE_URL}/equipos/${slug}/` : null);
const fecha = (iso: string | null) =>
	iso ? new Date(iso).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" }) : null;

/** Texto del usuario dentro de un filtro `or(...)` de PostgREST: sin , ( ) y con % _ escapados. */
export function textoFiltro(s: string) {
	return s.replace(/[,()]/g, " ").replace(/[\\%_]/g, "\\$&").trim();
}

const PERIODOS = ["semana", "mes", "30d", "anio", "todo"] as const;
type Periodo = (typeof PERIODOS)[number];

/** Inicio del período en hora argentina (UTC-3 fijo, sin horario de verano). */
function inicioPeriodo(p: Periodo): Date | null {
	const ahora = Date.now();
	if (p === "todo") return null;
	if (p === "semana") return new Date(ahora - 7 * 864e5);
	if (p === "30d") return new Date(ahora - 30 * 864e5);
	const ar = new Date(ahora - 3 * 3600e3);
	if (p === "mes") return new Date(Date.UTC(ar.getUTCFullYear(), ar.getUTCMonth(), 1, 3));
	return new Date(Date.UTC(ar.getUTCFullYear(), 0, 1, 3));
}

/** Trae todas las filas paginando de a 1000 (el tope de PostgREST). */
async function todas<T>(
	armar: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
	const out: T[] = [];
	for (let desde = 0; ; desde += 1000) {
		const { data, error } = await armar(desde, desde + 999);
		if (error) throw new Error(error.message);
		out.push(...(data ?? []));
		if (!data || data.length < 1000) return out;
	}
}

type Donacion = {
	amount: number | null;
	net_amount: number | null;
	donor_email: string | null;
	type: string | null;
	created_at: string;
};

export function registrarConsultas(server: McpServer) {
	server.registerTool(
		"resumen",
		{
			title: "Resumen de Granito",
			description:
				"Cómo viene Granito en un período: aportes a atletas (bruto, neto para atletas, comisión), aportes a proyectos/equipos, donantes, visitas a la web y pendientes (postulaciones sin revisar, atletas sin Mercado Pago). Usala para preguntas generales tipo '¿cómo venimos este mes?'.",
			inputSchema: z.object({
				periodo: z
					.enum(PERIODOS)
					.default("mes")
					.describe("semana = últimos 7 días; mes = mes calendario actual; 30d; anio = año calendario; todo = desde el inicio"),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ periodo }) => {
			const desde = inicioPeriodo(periodo);
			const iso = desde?.toISOString();
			const s = db();

			const [donaciones, pledges, postAtletas, postEquipos, sinMp, bloqueados] = await Promise.all([
				todas<Donacion>((a, b) => {
					let q = s.from("donations").select("amount, net_amount, donor_email, type, created_at").eq("status", "completed");
					if (iso) q = q.gte("created_at", iso);
					return q.range(a, b);
				}),
				todas<{ amount: number | null; donor_email: string | null }>((a, b) => {
					let q = s.from("team_pledges").select("amount, donor_email").eq("status", "completed");
					if (iso) q = q.or(`paid_at.gte.${iso},and(paid_at.is.null,created_at.gte.${iso})`);
					return q.range(a, b);
				}),
				s.from("athlete_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
				s.from("team_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
				s.from("athletes").select("id", { count: "exact", head: true }).not("mp_connected", "is", true),
				s.from("athletes").select("id", { count: "exact", head: true }).not("mp_blocked_reason", "is", null),
			]);

			const bruto = donaciones.reduce((t, d) => t + Number(d.amount ?? 0), 0);
			const netoAtletas = donaciones.reduce((t, d) => t + neto(d), 0);
			const brutoProyectos = pledges.reduce((t, p) => t + Number(p.amount ?? 0), 0);
			const donantes = new Set(
				[...donaciones, ...pledges].map((d) => d.donor_email?.toLowerCase()).filter(Boolean),
			).size;

			const dias =
				periodo === "todo" ? 365 : Math.max(1, Math.ceil((Date.now() - (desde?.getTime() ?? 0)) / 864e5));
			const { data: trafico } = await s.rpc("dashboard_traffic", { p_days: Math.min(dias, 366) });

			return ok({
				periodo,
				desde: fecha(iso ?? null),
				aportes_a_atletas: {
					cantidad: donaciones.length,
					mensuales: donaciones.filter((d) => d.type === "monthly").length,
					bruto: pesos(bruto),
					neto_para_atletas: pesos(netoAtletas),
					comision_granito: pesos(bruto - netoAtletas),
					ticket_promedio: donaciones.length ? pesos(bruto / donaciones.length) : null,
				},
				aportes_a_proyectos: { cantidad: pledges.length, total: pesos(brutoProyectos) },
				donantes_distintos: donantes,
				visitas: trafico?.totals ?? null,
				pendientes: {
					postulaciones_atletas: postAtletas.count ?? 0,
					postulaciones_equipos: postEquipos.count ?? 0,
					atletas_sin_mercado_pago: sinMp.count ?? 0,
					atletas_bloqueados_por_mp: bloqueados.count ?? 0,
				},
				nota: "Solo cuentan aportes confirmados (completed). Neto = lo que recibe el atleta (93%).",
			});
		},
	);

	server.registerTool(
		"postulaciones",
		{
			title: "Postulaciones",
			description:
				"Lista postulaciones de atletas y/o de equipos (proyectos), por defecto las pendientes de revisar, con contacto y si ya conectaron Mercado Pago. Devuelve el id que piden las acciones (pedir_mas_info).",
			inputSchema: z.object({
				tipo: z.enum(["atletas", "equipos", "todas"]).default("todas"),
				estado: z.enum(["pending", "approved", "rejected", "todas"]).default("pending"),
				limite: z.number().int().min(1).max(100).default(30),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ tipo, estado, limite }) => {
			const s = db();
			const out: Record<string, unknown> = { estado };
			if (tipo !== "equipos") {
				let q = s
					.from("athlete_applications")
					.select("id, full_name, sport, discipline, location, email, phone, status, mp_connected, created_at")
					.order("created_at", { ascending: false })
					.limit(limite);
				if (estado !== "todas") q = q.eq("status", estado);
				const { data, error } = await q;
				if (error) return fallo(error.message);
				out.atletas = (data ?? []).map((a) => ({
					id: a.id,
					nombre: a.full_name,
					deporte: [a.sport, a.discipline].filter(Boolean).join(" · "),
					ciudad: a.location,
					email: a.email,
					telefono: a.phone,
					estado: a.status,
					mercado_pago_conectado: !!a.mp_connected,
					recibida: fecha(a.created_at),
				}));
			}
			if (tipo !== "atletas") {
				let q = s
					.from("team_applications")
					.select("id, team_name, sport, competition, contact_name, email, phone, status, mp_connected, goal_amount, created_at")
					.order("created_at", { ascending: false })
					.limit(limite);
				if (estado !== "todas") q = q.eq("status", estado);
				const { data, error } = await q;
				if (error) return fallo(error.message);
				out.equipos = (data ?? []).map((t) => ({
					id: t.id,
					equipo: t.team_name,
					deporte: t.sport,
					competencia: t.competition,
					contacto: t.contact_name,
					email: t.email,
					telefono: t.phone,
					objetivo: t.goal_amount ? pesos(Number(t.goal_amount)) : null,
					estado: t.status,
					mercado_pago_conectado: !!t.mp_connected,
					recibida: fecha(t.created_at),
				}));
			}
			return ok(out);
		},
	);

	server.registerTool(
		"atletas",
		{
			title: "Atletas",
			description:
				"Busca atletas dados de alta. Filtros: sin_mp (no conectaron Mercado Pago), bloqueados (MP no les deja cobrar), ocultos (no publicados en la web), publicados. Incluye recaudado neto y link público.",
			inputSchema: z.object({
				buscar: z.string().optional().describe("Parte del nombre, deporte o slug"),
				filtro: z.enum(["todos", "sin_mp", "bloqueados", "ocultos", "publicados"]).default("todos"),
				limite: z.number().int().min(1).max(200).default(50),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ buscar, filtro, limite }) => {
			const s = db();
			let q = s
				.from("athletes")
				.select("id, slug, full_name, sport, discipline, city, province, verified, mp_connected, mp_blocked_reason, email, goal_amount, created_at")
				.order("full_name")
				.limit(limite);
			if (filtro === "sin_mp") q = q.not("mp_connected", "is", true);
			if (filtro === "bloqueados") q = q.not("mp_blocked_reason", "is", null);
			if (filtro === "ocultos") q = q.eq("verified", false);
			if (filtro === "publicados") q = q.eq("verified", true);
			if (buscar?.trim()) {
				const t = textoFiltro(buscar);
				q = q.or(`full_name.ilike.%${t}%,sport.ilike.%${t}%,slug.ilike.%${t}%`);
			}
			const { data, error } = await q;
			if (error) return fallo(error.message);
			const ids = (data ?? []).map((a) => a.id);
			const { data: rec } = ids.length
				? await s.from("public_athlete_raised").select("athlete_id, raised_net, donor_count").in("athlete_id", ids)
				: { data: [] };
			const porId = new Map((rec ?? []).map((r) => [r.athlete_id, r]));
			return ok({
				filtro,
				cantidad: data?.length ?? 0,
				atletas: (data ?? []).map((a) => {
					const r = porId.get(a.id);
					return {
						id: a.id,
						nombre: a.full_name,
						deporte: [a.sport, a.discipline].filter(Boolean).join(" · "),
						lugar: [a.city, a.province].filter(Boolean).join(", "),
						publicado: !!a.verified,
						mercado_pago: a.mp_blocked_reason
							? `bloqueado (${a.mp_blocked_reason})`
							: a.mp_connected
								? "conectado"
								: "sin conectar",
						email: a.email,
						recaudado_neto: pesos(Number(r?.raised_net ?? 0)),
						donantes: Number(r?.donor_count ?? 0),
						objetivo: a.goal_amount ? pesos(Number(a.goal_amount)) : null,
						link: a.verified ? linkAtleta(a.slug) : null,
					};
				}),
			});
		},
	);

	server.registerTool(
		"atleta",
		{
			title: "Ficha de un atleta",
			description:
				"Todo sobre un atleta: datos, estado de Mercado Pago, recaudado neto, donantes, últimos aportes, contacto y link público. Si el nombre coincide con varios, devuelve la lista para elegir.",
			inputSchema: z.object({
				cual: z.string().describe("Slug, nombre o parte del nombre"),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ cual }) => {
			const s = db();
			const campos =
				"id, slug, full_name, sport, discipline, city, province, bio, next_competition, socials, verified, mp_connected, mp_blocked_reason, mp_checked_at, email, goal_amount, show_goal, photo_url, created_at";
			let { data: lista } = await s.from("athletes").select(campos).eq("slug", cual.trim().toLowerCase()).limit(1);
			if (!lista?.length) {
				const r = await s.from("athletes").select(campos).ilike("full_name", `%${textoFiltro(cual)}%`).limit(10);
				lista = r.data;
			}
			if (!lista?.length) return fallo(`No encontré ningún atleta con "${cual}".`);
			if (lista.length > 1)
				return ok({
					varios: lista.map((a) => ({ nombre: a.full_name, slug: a.slug, deporte: a.sport })),
					nota: "Hay varios; pedí uno por su slug.",
				});

			const a = lista[0];
			const [rec, ultimos, postulacion] = await Promise.all([
				s.from("public_athlete_raised").select("raised_net, donor_count").eq("athlete_id", a.id).maybeSingle(),
				s
					.from("donations")
					.select("amount, net_amount, donor_name, type, created_at")
					.eq("athlete_id", a.id)
					.eq("status", "completed")
					.order("created_at", { ascending: false })
					.limit(5),
				s.from("athlete_applications").select("phone").eq("athlete_id", a.id).maybeSingle(),
			]);
			const recaudado = Number(rec.data?.raised_net ?? 0);
			return ok({
				id: a.id,
				nombre: a.full_name,
				slug: a.slug,
				deporte: [a.sport, a.discipline].filter(Boolean).join(" · "),
				lugar: [a.city, a.province].filter(Boolean).join(", "),
				publicado: !!a.verified,
				link: linkAtleta(a.slug),
				foto: a.photo_url,
				mercado_pago: {
					conectado: !!a.mp_connected,
					bloqueado: a.mp_blocked_reason,
					revisado: fecha(a.mp_checked_at),
				},
				recaudado_neto: pesos(recaudado),
				objetivo: a.goal_amount ? pesos(Number(a.goal_amount)) : null,
				porcentaje: a.goal_amount ? Math.round((recaudado / Number(a.goal_amount)) * 100) : null,
				donantes: Number(rec.data?.donor_count ?? 0),
				ultimos_aportes: (ultimos.data ?? []).map((d) => ({
					fecha: fecha(d.created_at),
					de: d.donor_name || "Anónimo",
					monto: pesos(Number(d.amount ?? 0)),
					neto: pesos(neto(d)),
					mensual: d.type === "monthly",
				})),
				proxima_competencia: a.next_competition,
				redes: a.socials,
				bio: a.bio,
				contacto: { email: a.email, telefono: postulacion.data?.phone ?? null },
				alta: fecha(a.created_at),
			});
		},
	);

	server.registerTool(
		"campanas",
		{
			title: "Campañas de proyectos",
			description:
				"Proyectos/equipos aprobados con su campaña: objetivo, recaudado, porcentaje, aportes, días que faltan, estado de Mercado Pago y link.",
			inputSchema: z.object({
				estado: z.enum(["activas", "todas"]).default("activas"),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ estado }) => {
			const s = db();
			let q = s
				.from("team_applications")
				.select("id, team_name, slug, sport, competition, goal_amount, fundraising_start, fundraising_end, active, mp_connected, mp_blocked_reason")
				.eq("status", "approved")
				.order("fundraising_end", { ascending: true, nullsFirst: false });
			if (estado === "activas") q = q.eq("active", true);
			const { data, error } = await q;
			if (error) return fallo(error.message);
			const ids = (data ?? []).map((t) => t.id);
			const pledges = ids.length
				? await todas<{ team_id: string; amount: number | null }>((a, b) =>
						s.from("team_pledges").select("team_id, amount").eq("status", "completed").in("team_id", ids).range(a, b),
					)
				: [];
			const porEquipo = new Map<string, { total: number; n: number }>();
			for (const p of pledges) {
				const acc = porEquipo.get(p.team_id) ?? { total: 0, n: 0 };
				acc.total += Number(p.amount ?? 0);
				acc.n += 1;
				porEquipo.set(p.team_id, acc);
			}
			const hoy = Date.now();
			return ok({
				estado,
				campanas: (data ?? []).map((t) => {
					const r = porEquipo.get(t.id) ?? { total: 0, n: 0 };
					const fin = t.fundraising_end ? new Date(`${t.fundraising_end}T23:59:59-03:00`).getTime() : null;
					return {
						id: t.id,
						equipo: t.team_name,
						slug: t.slug,
						deporte: t.sport,
						competencia: t.competition,
						objetivo: t.goal_amount ? pesos(Number(t.goal_amount)) : null,
						recaudado: pesos(r.total),
						porcentaje: t.goal_amount ? Math.round((r.total / Number(t.goal_amount)) * 100) : null,
						aportes: r.n,
						termina: t.fundraising_end,
						dias_que_faltan: fin ? Math.max(0, Math.ceil((fin - hoy) / 864e5)) : null,
						activa: !!t.active,
						mercado_pago: t.mp_blocked_reason
							? `bloqueado (${t.mp_blocked_reason})`
							: t.mp_connected
								? "conectado"
								: "sin conectar",
						link: linkCampana(t.slug),
					};
				}),
			});
		},
	);

	server.registerTool(
		"aportes",
		{
			title: "Últimos aportes",
			description:
				"Los aportes más recientes a atletas y a proyectos, con quién, cuánto, a quién y cuándo. Los emails de los donantes solo se incluyen si se piden explícitamente.",
			inputSchema: z.object({
				periodo: z.enum(PERIODOS).default("30d"),
				a_quien: z.string().optional().describe("Filtrar por nombre de atleta o equipo"),
				limite: z.number().int().min(1).max(200).default(25),
				incluir_emails: z.boolean().default(false),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ periodo, a_quien, limite, incluir_emails }) => {
			const s = db();
			const iso = inicioPeriodo(periodo)?.toISOString();
			let qd = s
				.from("donations")
				.select("amount, net_amount, donor_name, donor_email, type, created_at, athletes!inner(full_name)")
				.eq("status", "completed")
				.order("created_at", { ascending: false })
				.limit(limite);
			let qp = s
				.from("team_pledges")
				.select("amount, donor_name, donor_email, created_at, paid_at, team_applications!inner(team_name)")
				.eq("status", "completed")
				.order("created_at", { ascending: false })
				.limit(limite);
			if (iso) {
				qd = qd.gte("created_at", iso);
				qp = qp.gte("created_at", iso);
			}
			if (a_quien?.trim()) {
				const t = `%${textoFiltro(a_quien)}%`;
				qd = qd.ilike("athletes.full_name", t);
				qp = qp.ilike("team_applications.team_name", t);
			}
			const [d, p] = await Promise.all([qd, qp]);
			if (d.error) return fallo(d.error.message);
			if (p.error) return fallo(p.error.message);
			type Fila = { cuando: string; de: string; email?: string | null; a: string; monto: string; neto?: string; tipo: string };
			const filas: Fila[] = [
				...(d.data ?? []).map((x: any) => ({
					cuando: x.created_at,
					de: x.donor_name || "Anónimo",
					email: incluir_emails ? x.donor_email : undefined,
					a: x.athletes?.full_name ?? "?",
					monto: pesos(Number(x.amount ?? 0)),
					neto: pesos(neto(x)),
					tipo: x.type === "monthly" ? "atleta (mensual)" : "atleta",
				})),
				...(p.data ?? []).map((x: any) => ({
					cuando: x.paid_at ?? x.created_at,
					de: x.donor_name || "Anónimo",
					email: incluir_emails ? x.donor_email : undefined,
					a: x.team_applications?.team_name ?? "?",
					monto: pesos(Number(x.amount ?? 0)),
					tipo: "proyecto",
				})),
			];
			filas.sort((x, y) => y.cuando.localeCompare(x.cuando));
			return ok({
				periodo,
				aportes: filas.slice(0, limite).map((f) => ({ ...f, cuando: fecha(f.cuando) })),
			});
		},
	);

	server.registerTool(
		"visitas",
		{
			title: "Visitas a la web",
			description:
				"Tráfico de somosgranito.com: visitas y visitantes, de dónde vienen (Instagram, WhatsApp, Google…), qué atletas y proyectos se miran más, celular vs computadora, y el embudo hasta el aporte.",
			inputSchema: z.object({
				dias: z.number().int().min(1).max(366).default(30),
			}),
			annotations: SOLO_LECTURA,
		},
		async ({ dias }) => {
			const { data, error } = await db().rpc("dashboard_traffic", { p_days: dias });
			if (error) return fallo(error.message);
			const t = data as Record<string, any>;
			const top = (xs: unknown) => (Array.isArray(xs) ? xs.slice(0, 10) : xs);
			return ok({
				dias,
				totales: t.totals,
				fuentes: top(t.sources),
				secciones: top(t.kinds),
				atletas_mas_vistos: top(t.athletes),
				proyectos_mas_vistos: top(t.teams),
				paginas: top(t.paths),
				embudo: t.funnel,
				por_dia: dias <= 14 ? t.daily : undefined,
			});
		},
	);

	server.registerTool(
		"equipo",
		{
			title: "Equipo de Granito",
			description: "Quiénes son admins de Granito y cuándo entraron por última vez al admin.",
			inputSchema: z.object({}),
			annotations: SOLO_LECTURA,
		},
		async () => {
			const { data, error } = await db().rpc("admin_team");
			if (error) return fallo(error.message);
			return ok(
				(data ?? []).map((m: any) => ({
					nombre: m.display_name ?? m.email,
					email: m.email,
					ultimo_ingreso: fecha(m.last_sign_in_at) ?? "nunca entró",
				})),
			);
		},
	);
}
