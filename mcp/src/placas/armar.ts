import type { Formato, Pieza } from "./plantilla";
import type { Quien } from "./quien";
import { iniciales, personas, pesos, recortar, textoDias } from "./textos";

export const PLANTILLAS = ["presentacion", "progreso", "meta", "gracias", "libre"] as const;
export type Plantilla = (typeof PLANTILLAS)[number];

export type Opciones = {
	titulo?: string;
	texto?: string;
	antetitulo?: string;
	cta?: string;
	foto_url?: string;
	sin_foto?: boolean;
	/** Usar la segunda foto del perfil en vez de la principal. */
	foto_secundaria?: boolean;
	foco?: "arriba" | "centro" | "abajo";
	/**
	 * Quién publica la placa: "granito" (la cuenta de Granito, habla del atleta)
	 * o "atleta" (la sube el propio atleta en su Instagram, habla en primera persona).
	 */
	voz?: "granito" | "atleta";
	/** Para "gracias" sin atleta ni proyecto: personas que apoyan en todo Granito. */
	donantesGranito?: number;
};

export type Resultado = { ok: true; pieza: Pieza; avisos: string[] } | { ok: false; error: string };

/**
 * Arma el contenido de una placa a partir de datos reales. Las mismas reglas
 * valen para el conector de admins y para Mi perfil: nunca festeja una meta
 * que no se cumplió ni agradece aportes que no existen.
 */
export function armarPieza(plantilla: Plantilla, formato: Formato, quien: Quien | null, o: Opciones = {}): Resultado {
	const atleta = o.voz === "atleta";
	if (plantilla === "libre" && !o.titulo) return { ok: false, error: "La plantilla libre necesita un título." };
	if ((plantilla === "presentacion" || plantilla === "progreso" || plantilla === "meta") && !quien)
		return { ok: false, error: `La plantilla ${plantilla} necesita un atleta o un proyecto.` };

	const largo = formato === "post" ? 130 : 175;
	const avisos: string[] = [];
	const foto = o.sin_foto ? null : (o.foto_url ?? (o.foto_secundaria ? quien?.fotoSecundaria : null) ?? quien?.foto ?? null);
	const base: Pieza = {
		formato,
		foto,
		foco: o.foco,
		color: quien?.color ?? "#C9A227",
		iniciales: quien ? iniciales(quien.nombre) : undefined,
		chip: quien?.chip,
		titulo: quien?.nombre ?? "",
		url: `somosgranito.com${quien ? `/${quien.ruta}` : ""}`,
	};
	let pieza: Pieza;

	switch (plantilla) {
		case "presentacion": {
			const q = quien!;
			pieza = {
				...base,
				antetitulo: atleta ? "Estoy en Granito" : "Nuevo en Granito",
				subtitulo: q.subtitulo,
				texto: q.historia ? recortar(q.historia, largo) : atleta ? "Cada aporte llega directo a mi cuenta." : q.que,
				cta: "Sumá tu granito",
			};
			break;
		}
		case "progreso": {
			const q = quien!;
			if (q.recaudado <= 0)
				avisos.push("Todavía no hay aportes acreditados: la placa muestra $0. Quizás conviene la plantilla de presentación.");
			const det = [q.donantes ? `${personas(q.donantes)} ya ${q.donantes === 1 ? "aportó" : "aportaron"}` : null, textoDias(q.dias)]
				.filter(Boolean)
				.join(" · ");
			pieza = q.meta
				? {
						...base,
						subtitulo: q.subtitulo,
						progreso: { pct: (q.recaudado / q.meta) * 100, linea: `${pesos(q.recaudado)} de ${pesos(q.meta)}`, detalle: det || undefined },
						cta: "Sumá tu granito",
					}
				: {
						// Sin meta pública (el atleta la ocultó): solo lo juntado.
						...base,
						antetitulo: atleta ? "Ya junté" : "Ya juntó",
						grande: pesos(q.recaudado),
						subtitulo: det || q.subtitulo,
						cta: "Sumá tu granito",
					};
			break;
		}
		case "meta": {
			const q = quien!;
			if (!q.meta) return { ok: false, error: `${q.nombre} no tiene una meta pública, así que no hay meta para festejar.` };
			const pct = (q.recaudado / q.meta) * 100;
			if (pct < 100)
				return {
					ok: false,
					error: `Todavía no se llegó a la meta: va ${Math.floor(pct)}% (${pesos(q.recaudado)} de ${pesos(q.meta)}).`,
				};
			pieza = {
				...base,
				grande: "¡Llegamos!",
				festejo: true,
				progreso: {
					pct,
					linea: `${pesos(q.recaudado)} de ${pesos(q.meta)}`,
					detalle: q.donantes ? `Gracias a las ${q.donantes} personas que aportaron` : undefined,
				},
			};
			break;
		}
		case "gracias": {
			const n = quien ? quien.donantes : (o.donantesGranito ?? 0);
			if (n <= 0) return { ok: false, error: `${quien?.nombre ?? "Granito"} todavía no tiene aportes para agradecer.` };
			pieza = {
				...base,
				grande: "¡Gracias!",
				titulo: `${personas(n)} ya ${n === 1 ? "sumó su" : "sumaron su"} granito`,
				subtitulo: quien ? `para ${quien.nombre}` : "para atletas y proyectos de todo el país",
				texto: atleta
					? "Cada aporte llega directo a mi cuenta y me acerca a mi próxima competencia."
					: (quien?.que ?? "Cada aporte llega directo a la cuenta de cada atleta."),
				cta: "Sumá el tuyo",
			};
			break;
		}
		case "libre": {
			pieza = { ...base, cta: quien ? "Sumá tu granito" : undefined };
			if (!quien) pieza.iniciales = undefined;
			break;
		}
	}

	// Textos a mano (solo los usa el conector de admins).
	if (o.titulo) pieza.titulo = o.titulo;
	if (o.texto !== undefined) pieza.texto = o.texto || undefined;
	if (o.antetitulo !== undefined) pieza.antetitulo = o.antetitulo || undefined;
	if (o.cta !== undefined) pieza.cta = o.cta || undefined;
	if (!pieza.titulo) return { ok: false, error: "Falta el título." };

	return { ok: true, pieza, avisos };
}
