import type { SportKey } from "@/config/sports";

/** Par [valor, label] para la fila de stats del atleta. */
export type StatPair = [value: string, label: string];

/** Par [título, descripción] para "Tu aporte financia". */
export type FundItem = [title: string, description: string];

export interface Athlete {
  id: string;
  slug: string;
  full_name: string;
  first_name: string;
  sport: SportKey;
  discipline: string;
  city: string;
  province: string;
  bio: string;
  goal_amount: number;
  /** Opt-in: si es true, el perfil muestra una barra de meta de recaudación. */
  show_goal?: boolean;
  raised_amount: number;
  /** Aportes acreditados. Es lo que se muestra en público, en vez del monto. */
  donor_count?: number;
  photo_url: string | null;
  /** Foto secundaria (en acción) opcional, mostrada en el perfil. */
  photo_secondary_url?: string | null;
  /** Quién sacó las fotos (opcional). Se muestra como "Foto: …" en el perfil:
   *  el derecho de imagen es del atleta pero la foto es del fotógrafo. */
  photo_credit?: string | null;
  /** Próxima competencia (texto libre), opcional. */
  next_competition?: string | null;
  /** Género para los copys ("la/lo apoyan", "Conocela/Conocelo"). Lo carga el admin. */
  gender?: "f" | "m" | null;
  /** Pill de la card del grid, personalizable desde el admin (reemplaza al
   *  monto cuando la recaudación todavía es chica). */
  card_tag?: string | null;
  /** Píldora que flota sobre la card grande del hero. Vacío = la frase por
   *  defecto ("Historia real, revisada a mano"). La edita el admin. */
  hero_badge?: string | null;
  stats: StatPair[];
  fund_items: FundItem[];
  verified: boolean;
  stripe_account_id: string | null;
  created_at: string;
  /** ¿Conectó su Mercado Pago? Sin esto no hay vía de cobro: el perfil puede
   *  estar publicado, pero los aportes quedan deshabilitados. */
  mp_connected?: boolean | null;
  /** Slug del equipo al que pertenece (solo jugadores de deportes de equipo). */
  team?: string;
  /** Posición/rol dentro del equipo (ej. "Arquera", "Lateral izquierdo"). */
  role?: string;
  /**
   * Alcance de la campaña:
   * - "la2028" (default): foco rumbo a Los Ángeles 2028.
   * - "otros": cualquier atleta argentino (juvenil del barrio, regional, amateur…).
   */
  scope?: "la2028" | "otros";
}

/** Campaña de un equipo (deportes de equipo). Se puede apoyar entero o por jugador. */
export interface Team {
  id: string;
  slug: string;
  name: string;
  sport: SportKey;
  discipline: string;
  city: string;
  province: string;
  bio: string;
  goal_amount: number;
  raised_amount: number;
  /** Aportes acreditados. Es lo que se muestra en público, en vez del monto. */
  donor_count?: number;
  photo_url: string | null;
  /** Foto "en acción" del hero de la página de la selección (opcional). */
  photo_secondary_url?: string | null;
  stats: StatPair[];
  fund_items: FundItem[];
  verified: boolean;
  /** Selección nacional: se muestra como distintivo del país. */
  national?: boolean;
  /** Color del equipo (para el escudo/acentos). */
  color?: string;
  /**
   * Slugs de jugadores fijos (legacy/demo). En las selecciones nacionales la
   * membresía es dinámica: los jugadores son los atletas con `team === slug`.
   */
  member_slugs?: string[];
  /** true si la selección fue creada/adoptada desde el backoffice (tabla teams). */
  fromDb?: boolean;
  created_at: string;
}

export type DonationType = "once" | "monthly";

export interface Donation {
  id: string;
  athlete_id: string;
  amount: number;
  type: DonationType;
  platform_fee: number;
  net_amount: number;
  donor_email: string | null;
  stripe_payment_id: string | null;
  status: string;
  created_at: string;
}
