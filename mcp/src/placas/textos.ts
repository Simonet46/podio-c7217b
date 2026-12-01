// Ayudantes de texto de las placas. Sin dependencias: los usan el conector de
// admins (mcp/src/index.ts) y el servidor de placas de los atletas (mcp/src/web.ts).

export const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

/** Recorta sin cortar palabras al medio (igual que clamp de src/lib/share.ts). */
export function recortar(text: string, max: number): string {
	// Las bios se escriben en el celular: "condiciones , jamás" → "condiciones, jamás".
	const clean = text.replace(/\s+/g, " ").replace(/ ([,.;:!?])/g, "$1").trim();
	if (clean.length <= max) return clean;
	const cut = clean.slice(0, max);
	const sp = cut.lastIndexOf(" ");
	return `${cut.slice(0, sp > max * 0.6 ? sp : max).replace(/[.,;:]$/, "")}…`;
}

/** Ciudad + provincia sin repetir (Buenos Aires, Buenos Aires → Buenos Aires). */
export const lugar = (c?: string | null, p?: string | null) => [...new Set([c, p].filter(Boolean))].join(", ");

export const iniciales = (n: string) =>
	n
		.split(/\s+/)
		.filter(Boolean)
		.map((w) => w[0])
		.slice(0, 2)
		.join("")
		.toUpperCase();

export const personas = (n: number) => `${n} ${n === 1 ? "persona" : "personas"}`;

/** Días que faltan, igual que campaignDaysLeft de la web. */
export function diasQueFaltan(fin: string | null): number | null {
	if (!fin) return null;
	return Math.ceil((new Date(`${fin}T23:59:59-03:00`).getTime() - Date.now()) / 864e5);
}

export function textoDias(d: number | null): string | null {
	if (d === null) return null;
	if (d < 0) return "campaña cerrada";
	if (d === 0) return "último día";
	return `faltan ${d} día${d === 1 ? "" : "s"}`;
}
