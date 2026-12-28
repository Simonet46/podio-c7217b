/**
 * Entrevistas Granito (ciclo con Nacho Juliano) que se muestran en la home,
 * en la tira "Cada atleta, una charla".
 *
 * Para sumar un capítulo: agregar una entrada acá. La miniatura y el video los
 * sirve YouTube a partir del `youtubeId` (lo que va después de youtu.be/), así
 * que si se cambia la miniatura en YouTube Studio, la web la toma sola.
 * El video tiene que estar público u oculto (no listado); privado no se ve.
 */
export interface Interview {
  chapter: number;
  /** Nombre como se lo conoce (no siempre es el nombre legal del perfil). */
  name: string;
  /** Para el botón "Apoyá a …". */
  shortName: string;
  /** Slug del perfil en Granito: a dónde lleva "Apoyá a …". */
  athleteSlug: string;
  youtubeId: string;
}

export const INTERVIEWS: Interview[] = [
  {
    chapter: 2,
    name: "Lucía Montenegro",
    shortName: "Lucía",
    athleteSlug: "lucia-montenegro",
    youtubeId: "ncc_WScc_18",
  },
  {
    chapter: 1,
    name: "Flor Lamboglia",
    shortName: "Flor",
    athleteSlug: "maria-florencia-lamboglia",
    youtubeId: "BIz1a1D9diY",
  },
];

/** Canal de YouTube de Granito (tarjeta "próximo capítulo"). */
export const INTERVIEWS_CHANNEL_URL = "https://www.youtube.com/@Somosgranito";
