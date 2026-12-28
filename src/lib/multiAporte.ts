/**
 * Aporte repartido entre varios atletas ("Tu aporte").
 *
 * Mercado Pago cobra de a un atleta por vez (cada pago va directo a su cuenta),
 * así que un aporte a 3 atletas son 3 pagos. Para que la persona pueda hacerlos
 * uno atrás del otro —y recibir UN diploma al final con todos los nombres—
 * guardamos el avance en el navegador: qué atletas eligió, cuánto va a cada uno
 * y cuáles ya pagó. Lo leen el panel del home y la pantalla de /gracias, aunque
 * estén en pestañas distintas.
 *
 * Es solo memoria de la interfaz: no prueba ningún pago (eso lo registra el
 * webhook de Mercado Pago).
 */
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

export type MultiAporte = {
  id: string;
  athletes: { slug: string; name: string }[];
  /** Monto bruto que paga por cada atleta. */
  parte: number;
  /** Slugs cuyo pago ya volvió de Mercado Pago. */
  paid: string[];
  /** true cuando ya se entregó el diploma: no se sigue sumando. */
  done: boolean;
  startedAt: number;
};

const KEY = "granito:multi-aporte";
const NAME_KEY = "granito:hincha";
/** Pasado este tiempo, el aporte a medio hacer se olvida. */
const TTL_MS = 12 * 60 * 60 * 1000;

export function loadMulti(): MultiAporte | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as MultiAporte;
    if (!s || !Array.isArray(s.athletes) || !Array.isArray(s.paid)) return null;
    if (Date.now() - s.startedAt > TTL_MS) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveMulti(s: MultiAporte) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* navegación privada sin storage: se pierde el avance, no el pago */
  }
}

export function startMulti(athletes: { slug: string; name: string }[], parte: number): MultiAporte {
  const s: MultiAporte = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    athletes,
    parte,
    paid: [],
    done: false,
    startedAt: Date.now(),
  };
  saveMulti(s);
  return s;
}

/** Marca un atleta como pagado y devuelve el aporte actualizado. */
export function markPaid(s: MultiAporte, slug: string): MultiAporte {
  const next = s.paid.includes(slug) ? s : { ...s, paid: [...s.paid, slug] };
  saveMulti(next);
  return next;
}

export function finishMulti(s: MultiAporte) {
  saveMulti({ ...s, done: true });
}

/** Link a la pantalla final (diploma con todos los atletas ya pagados). */
export function diplomaUrl(s: MultiAporte): string {
  const slugs = s.athletes.filter((a) => s.paid.includes(a.slug)).map((a) => a.slug);
  return `/gracias?kind=multi&slugs=${slugs.map(encodeURIComponent).join(",")}&amount=${s.parte * slugs.length}&type=once`;
}

/** Nombre del hincha, para precargarlo en el diploma. Queda en el navegador. */
export function rememberDonorName(name: string) {
  try {
    const n = name.trim();
    if (n) window.localStorage.setItem(NAME_KEY, n);
  } catch {
    /* sin storage */
  }
}
export function recallDonorName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Link de pago de Mercado Pago para un atleta. Devuelve `null` si no se pudo
 * crear: quien llama tiene que avisar, nunca mostrar "gracias" (no se cobró).
 * Sin Supabase (demo local) devuelve la pantalla de gracias de la demo.
 */
export async function paymentUrl(slug: string, amount: number, donorName?: string): Promise<string | null> {
  if (!isSupabaseConfigured) {
    return `/gracias?kind=athlete&slug=${encodeURIComponent(slug)}&amount=${amount}&type=once`;
  }
  try {
    const supabase = await getSupabase();
    if (!supabase) return null;
    const { data } = await supabase.functions.invoke("mp-create-preference", {
      body: { slug, amount, type: "once", donorName: donorName?.trim() || undefined },
    });
    return data?.init_point ?? data?.sandbox_init_point ?? null;
  } catch {
    return null;
  }
}

/** "A", "A y B", "A, B y C" (con "e" delante de i-/hi-). */
export function listaEs(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  const last = items[items.length - 1];
  const y = /^h?i(?!e)/i.test(last) ? "e" : "y";
  return `${items.slice(0, -1).join(", ")} ${y} ${last}`;
}
