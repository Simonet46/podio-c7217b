import { env } from "cloudflare:workers";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { fallo } from "../consultas";
import { db } from "../db";
import { armarPieza, PLANTILLAS } from "./armar";
import { dibujar, SinCupo } from "./dibujar";
import { guardar } from "./guardar";
import type { Formato } from "./plantilla";
import { buscarAtletas, buscarProyectos, donantesTotales, type Quien } from "./quien";

// Herramienta crear_placa del conector de admins. El contenido lo arma
// armar.ts (lo comparte con Mi perfil de los atletas, ver mcp/src/web.ts).
//
// deportes.ts y logo.ts son copias de src/config/sports.ts y
// design/marca/granito-logo-podio-blanco.svg.

export function registrarPlacas(server: McpServer) {
	server.registerTool(
		"crear_placa",
		{
			title: "Crear placa para redes",
			description: `Arma una imagen con la marca de Granito y datos reales de la web, lista para subir a Instagram: historia (1080×1920) o post (1080×1350). Plantillas:
- presentacion: presenta a un atleta o proyecto (foto, deporte, su historia, "Sumá tu granito").
- progreso: cuánto lleva recaudado, con barra y % de la meta.
- meta: festejo de meta cumplida (solo si de verdad llegó).
- gracias: agradece a quienes aportaron. Sin atleta ni proyecto, agradece a nivel Granito.
- libre: título y texto a elección (obligatorio "titulo"); opcionalmente con la foto de un atleta/proyecto o una foto_url.
Los textos se pueden cambiar con titulo, texto, antetitulo y cta. Devuelve una vista previa y el link para bajarla en alta.`,
			inputSchema: z.object({
				plantilla: z.enum(PLANTILLAS),
				formato: z.enum(["historia", "post"]).default("historia"),
				atleta: z.string().optional().describe("Nombre o slug del atleta"),
				proyecto: z.string().optional().describe("Nombre o slug del proyecto/equipo"),
				titulo: z.string().max(80).optional().describe("Reemplaza el título (va en mayúsculas grandes)"),
				texto: z.string().max(260).optional().describe("Reemplaza el párrafo de abajo del título"),
				antetitulo: z.string().max(40).optional().describe("Línea chica dorada arriba, ej. 'Nuevo en Granito'"),
				cta: z.string().max(32).optional().describe("Texto del botón dorado. Vacío = sin botón"),
				foto_url: z.string().url().optional().describe("Foto pública (https) para usar en vez de la del perfil"),
				foto_secundaria: z.boolean().default(false).describe("Usar la segunda foto del perfil"),
				sin_foto: z.boolean().default(false).describe("Placa sin foto, solo fondo de marca"),
				foco: z
					.enum(["arriba", "centro", "abajo"])
					.default("arriba")
					.describe("Qué parte de la foto priorizar al recortarla (arriba = caras)"),
			}),
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
		},
		async (a) => {
			const formato = a.formato as Formato;
			if (a.atleta && a.proyecto) return fallo("Elegí un atleta o un proyecto, no los dos.");
			const s = db();

			let quien: Quien | null = null;
			if (a.atleta || a.proyecto) {
				const q = (a.atleta ?? a.proyecto)!;
				const r = a.atleta ? await buscarAtletas(s, q) : await buscarProyectos(s, q);
				const que = a.atleta ? "atleta" : "proyecto";
				if (!r.lista.length) return fallo(`No encontré ningún ${que} publicado con "${q}".`);
				if (!r.quien)
					return fallo(`Hay varios con "${q}": ${r.lista.map((x) => `${x.nombre} (${x.slug})`).join(", ")}. Pedí uno por su slug.`);
				quien = r.quien;
			}

			const avisosExtra: string[] = [];
			let donantesGranito: number | undefined;
			if (a.plantilla === "gracias" && !quien) {
				donantesGranito = await donantesTotales(s);
				avisosExtra.push("El total suma los apoyos de cada perfil: si alguien apoyó a dos atletas cuenta dos veces.");
			}

			const r = armarPieza(a.plantilla, formato, quien, { ...a, voz: "granito", donantesGranito });
			if (!r.ok) return fallo(r.error);

			let vista: string, link: string;
			try {
				const d = await dibujar(r.pieza);
				vista = d.vista;
				link = await guardar(d.alta, `${a.plantilla}-${quien?.slug ?? "granito"}-${formato}`);
			} catch (e) {
				if (e instanceof SinCupo)
					return fallo("Se terminó el cupo gratis de hoy para dibujar placas (10 minutos de navegador por día). Se renueva a las 21 h, hora argentina.");
				console.error("crear_placa", e);
				return fallo(`No pude dibujar la placa: ${(e as Error)?.message ?? e}`);
			}

			const perfil = `${env.SITE_URL}${quien ? `/${quien.ruta}/` : "/"}?utm_source=instagram&utm_medium=${formato}`;
			const medidas = formato === "historia" ? "historia 1080×1920" : "post 1080×1350";
			const texto = [
				`Placa lista (${medidas}).`,
				`Bajala en alta: ${link}`,
				formato === "historia"
					? `En la historia de Instagram agregá el sticker de link con: ${perfil}`
					: `Link para la bio o el texto del posteo: ${perfil}`,
				...[...r.avisos, ...avisosExtra].map((x) => `Ojo: ${x}`),
			].join("\n");

			return {
				content: [
					{ type: "image" as const, data: vista, mimeType: "image/jpeg" },
					{ type: "text" as const, text: texto },
				],
			};
		},
	);
}
