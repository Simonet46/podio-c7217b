// Copia de src/config/sports.ts (clave → [nombre, color]). Si se suma un deporte
// allá, regenerarlo acá (ver comentario en placas/index.ts).
export const DEPORTES: Record<string, [string, string]> = {
	"atletismo": ["Atletismo", "#7A4FB0"],
	"badminton": ["Bádminton", "#5E8C3A"],
	"bmx": ["BMX", "#C24A3A"],
	"boxeo": ["Boxeo", "#8C2F2F"],
	"canotaje": ["Canotaje", "#1E6E8C"],
	"ciclismo": ["Ciclismo", "#D9822B"],
	"equitacion": ["Equitación", "#6B4F2A"],
	"escalada": ["Escalada", "#B5532A"],
	"esgrima": ["Esgrima", "#4A5A8C"],
	"gimnasia": ["Gimnasia", "#B03A7A"],
	"golf": ["Golf", "#3A7A3A"],
	"judo": ["Judo", "#3A4A5C"],
	"lucha": ["Lucha", "#7A3A2A"],
	"natacion": ["Natación", "#1C7BB0"],
	"paralimpico": ["Paralímpico", "#8A1C7C"],
	"pentatlon": ["Pentatlón moderno", "#5A6E3A"],
	"pesas": ["Pesas", "#4A4A4A"],
	"remo": ["Remo", "#2C6E63"],
	"skate": ["Skateboarding", "#8C6E2A"],
	"squash": ["Squash", "#2A6E8C"],
	"surf": ["Surf", "#1C8CA0"],
	"taekwondo": ["Taekwondo", "#2A4A8C"],
	"tenis": ["Tenis", "#A2B43A"],
	"tenis-de-mesa": ["Tenis de mesa", "#8C3A5A"],
	"tiro": ["Tiro deportivo", "#5C5A3A"],
	"tiro-con-arco": ["Tiro con arco", "#6E3A8C"],
	"triatlon": ["Triatlón", "#C2602A"],
	"vela": ["Vela / Kite", "#0E8C7B"],
	"basquet": ["Básquet", "#C25A28"],
	"beach-voley": ["Beach vóley", "#C2A23A"],
	"futbol": ["Fútbol", "#2E7D32"],
	"handball": ["Handball", "#9C3B5A"],
	"hockey": ["Hockey", "#1B7A4B"],
	"rugby": ["Rugby", "#1F4E79"],
	"softbol": ["Sóftbol / Béisbol", "#8C4A2A"],
	"voley": ["Vóley", "#B5882A"],
};

export const COLOR_GENERICO = "#6CB4E4";

/** Atletas guardan la clave ("handball"); los proyectos, texto libre ("BEACH HANDBALL"). */
export function deporte(valor: string | null | undefined): { nombre: string; color: string } {
	const v = (valor ?? "").trim();
	const porClave = DEPORTES[v.toLowerCase()];
	if (porClave) return { nombre: porClave[0], color: porClave[1] };
	const porNombre = Object.values(DEPORTES).find(([n]) => n.toLowerCase() === v.toLowerCase());
	return { nombre: porNombre?.[0] ?? v, color: porNombre?.[1] ?? COLOR_GENERICO };
}
