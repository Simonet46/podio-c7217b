import type { SupabaseClient } from "@supabase/supabase-js";
import { deporte } from "./deportes";
import { diasQueFaltan, lugar } from "./textos";

/**
 * El "protagonista" de una placa (atleta o proyecto), armado SOLO con datos de
 * las vistas públicas (public_athletes, public_teams, public_athlete_raised):
 * en una imagen nunca puede aparecer un dato que no esté ya en la web.
 *
 * Las consultas reciben el cliente de Supabase de afuera: el conector de admins
 * usa la clave de servicio y el servidor de los atletas, la sesión del atleta.
 */
export type Quien = {
	tipo: "atleta" | "proyecto";
	slug: string;
	nombre: string;
	corto: string;
	chip: string;
	color: string;
	foto: string | null;
	fotoSecundaria: string | null;
	subtitulo?: string;
	historia?: string;
	recaudado: number;
	donantes: number;
	meta: number | null;
	dias: number | null;
	/** "atleta/slug" o "equipos/slug" */
	ruta: string;
	/** Para "Cada aporte …" */
	que: string;
};

const CAMPOS_ATLETA =
	"id, slug, full_name, first_name, sport, discipline, city, province, bio, goal_amount, show_goal, photo_url, photo_secondary_url";
const CAMPOS_PROYECTO =
	"id, slug, team_name, sport, competition, goal_amount, goal_purpose, fundraising_end, photo_url, photo_secondary_url, raised_amount, donor_count";

type FilaAtleta = {
	id: string;
	slug: string;
	full_name: string;
	first_name: string | null;
	sport: string | null;
	discipline: string | null;
	city: string | null;
	province: string | null;
	bio: string | null;
	goal_amount: number | null;
	show_goal: boolean | null;
	photo_url: string | null;
	photo_secondary_url: string | null;
};
type FilaProyecto = {
	id: string;
	slug: string;
	team_name: string;
	sport: string | null;
	competition: string | null;
	goal_amount: number | null;
	goal_purpose: string | null;
	fundraising_end: string | null;
	photo_url: string | null;
	photo_secondary_url: string | null;
	raised_amount: number | null;
	donor_count: number | null;
};

/** Texto del usuario dentro de un ilike: con % _ \ escapados. */
const paraIlike = (s: string) => s.replace(/[,()]/g, " ").replace(/[\\%_]/g, "\\$&").trim();

async function aQuienAtleta(s: SupabaseClient, x: FilaAtleta): Promise<Quien> {
	const { data: r } = await s
		.from("public_athlete_raised")
		.select("raised_net, donor_count")
		.eq("athlete_id", x.id)
		.maybeSingle();
	const dep = deporte(x.sport);
	return {
		tipo: "atleta",
		slug: x.slug,
		nombre: x.full_name,
		corto: x.first_name?.trim() || x.full_name.split(" ")[0],
		chip: dep.nombre,
		color: dep.color,
		foto: x.photo_url,
		fotoSecundaria: x.photo_secondary_url,
		subtitulo: [x.discipline, lugar(x.city, x.province)].filter(Boolean).join(" · ") || undefined,
		historia: x.bio?.trim() || undefined,
		recaudado: Number(r?.raised_net ?? 0),
		donantes: Number(r?.donor_count ?? 0),
		meta: x.show_goal && x.goal_amount ? Number(x.goal_amount) : null,
		dias: null,
		ruta: `atleta/${x.slug}`,
		que: "Cada aporte llega directo a su cuenta.",
	};
}

function aQuienProyecto(x: FilaProyecto): Quien {
	const dep = deporte(x.sport);
	return {
		tipo: "proyecto",
		slug: x.slug,
		nombre: x.team_name,
		corto: x.team_name,
		chip: dep.nombre,
		color: dep.color,
		foto: x.photo_url ?? x.photo_secondary_url,
		fotoSecundaria: x.photo_url ? x.photo_secondary_url : null,
		subtitulo: x.competition ? `Quieren llegar a ${x.competition}` : undefined,
		historia: x.goal_purpose?.trim() || undefined,
		recaudado: Number(x.raised_amount ?? 0),
		donantes: Number(x.donor_count ?? 0),
		meta: x.goal_amount ? Number(x.goal_amount) : null,
		dias: diasQueFaltan(x.fundraising_end),
		ruta: `equipos/${x.slug}`,
		que: x.competition ? `Cada aporte los acerca a ${x.competition}.` : "Cada aporte los acerca a su próxima competencia.",
	};
}

/** Busca por slug exacto y, si no, por parte del nombre. Devuelve la lista para desambiguar. */
export async function buscarAtletas(s: SupabaseClient, q: string): Promise<{ lista: { nombre: string; slug: string }[]; quien: Quien | null }> {
	let { data } = await s.from("public_athletes").select(CAMPOS_ATLETA).eq("slug", q.trim().toLowerCase()).limit(1);
	if (!data?.length) ({ data } = await s.from("public_athletes").select(CAMPOS_ATLETA).ilike("full_name", `%${paraIlike(q)}%`).limit(10));
	const filas = (data ?? []) as FilaAtleta[];
	return {
		lista: filas.map((x) => ({ nombre: x.full_name, slug: x.slug })),
		quien: filas.length === 1 ? await aQuienAtleta(s, filas[0]) : null,
	};
}

export async function buscarProyectos(s: SupabaseClient, q: string): Promise<{ lista: { nombre: string; slug: string }[]; quien: Quien | null }> {
	let { data } = await s.from("public_teams").select(CAMPOS_PROYECTO).eq("slug", q.trim().toLowerCase()).limit(1);
	if (!data?.length) ({ data } = await s.from("public_teams").select(CAMPOS_PROYECTO).ilike("team_name", `%${paraIlike(q)}%`).limit(10));
	const filas = (data ?? []) as FilaProyecto[];
	return {
		lista: filas.map((x) => ({ nombre: x.team_name, slug: x.slug })),
		quien: filas.length === 1 ? aQuienProyecto(filas[0]) : null,
	};
}

/** El atleta publicado con este id (null si no existe o no está publicado). */
export async function atletaPorId(s: SupabaseClient, id: string): Promise<Quien | null> {
	const { data } = await s.from("public_athletes").select(CAMPOS_ATLETA).eq("id", id).maybeSingle();
	return data ? aQuienAtleta(s, data as FilaAtleta) : null;
}

/** Personas que apoyan, sumadas en todos los perfiles públicos (para "gracias" a nivel Granito). */
export async function donantesTotales(s: SupabaseClient): Promise<number> {
	const [ra, rt] = await Promise.all([
		s.from("public_athlete_raised").select("donor_count"),
		s.from("public_teams").select("donor_count"),
	]);
	return [...(ra.data ?? []), ...(rt.data ?? [])].reduce((t, r) => t + Number(r.donor_count ?? 0), 0);
}
