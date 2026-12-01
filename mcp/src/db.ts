import { env } from "cloudflare:workers";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente con la clave de servicio: salta RLS, así que cada herramienta elige
// a mano qué columnas devuelve (nunca DNI ni tokens de MP).
let _db: SupabaseClient | null = null;
export function db(): SupabaseClient {
	if (!_db) {
		_db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
			auth: { persistSession: false, autoRefreshToken: false },
		});
	}
	return _db;
}

export type Admin = { email: string; display_name: string | null; access_email: string };

// Segundo candado: además de la política de Access, el email con el que entró
// tiene que estar en public.admins.access_email. Cache corto por isolate para
// no consultar en cada llamada, pero sacar a alguien de admins corta en minutos.
const cache = new Map<string, { admin: Admin | null; at: number }>();
const TTL_MS = 5 * 60 * 1000;

export async function findAdmin(accessEmail: string | undefined): Promise<Admin | null> {
	if (!accessEmail) return null;
	const key = accessEmail.trim().toLowerCase();
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < TTL_MS) return hit.admin;

	const { data, error } = await db()
		.from("admins")
		.select("email, display_name, access_email")
		// ilike para ignorar mayúsculas; escapamos _ y % (pilu_campoy tiene un _).
		.ilike("access_email", key.replace(/[\\%_]/g, "\\$&"))
		.maybeSingle();
	if (error) throw new Error(`No se pudo validar el admin: ${error.message}`);
	const admin = (data as Admin | null) ?? null;
	cache.set(key, { admin, at: Date.now() });
	return admin;
}
