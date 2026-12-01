import { db } from "../db";

const BUCKET = "redes";

/**
 * Sube la placa al bucket público `redes` de Supabase Storage y devuelve el
 * link de descarga. Nombre con parte al azar: nadie puede adivinar los links.
 * Si el bucket no existe (primera vez), lo crea.
 */
export async function guardar(alta: Uint8Array, nombre: string): Promise<string> {
	const s = db();
	const limpio = nombre
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60);
	const ruta = `${new Date().toISOString().slice(0, 7)}/${limpio || "placa"}-${crypto.randomUUID().slice(0, 8)}.jpg`;
	const subir = () =>
		s.storage.from(BUCKET).upload(ruta, alta, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });

	let { error } = await subir();
	if (error && /not found/i.test(error.message)) {
		const c = await s.storage.createBucket(BUCKET, {
			public: true,
			fileSizeLimit: "10MB",
			allowedMimeTypes: ["image/jpeg", "image/png"],
		});
		if (c.error && !/exist/i.test(c.error.message)) throw new Error(c.error.message);
		({ error } = await subir());
	}
	if (error) throw new Error(error.message);
	return s.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
}
