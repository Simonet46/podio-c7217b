import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AthleteGrid } from "@/components/AthleteGrid";
import { InterviewsRail } from "@/components/InterviewsRail";
import { INTERVIEWS } from "@/config/interviews";
import { HomeHero, type HeroAthlete } from "@/components/HomeHero";
import { getAthletes, getTeams } from "@/lib/data/athletes";
import { getTeamCampaigns } from "@/lib/data/campaigns";
import { TeamCampaignCard, sportColorForTeam } from "@/components/TeamCampaignCard";
import { getSport } from "@/config/sports";
import { asset, SITE } from "@/config/site";
import { Reveal } from "@/components/Reveal";
import { Ambassadors } from "@/components/Ambassadors";

export default async function HomePage() {
  const athletes = await getAthletes();
  // Todas las selecciones visibles (las del código y las del backoffice):
  // lo que se ve en el admin, se ve en la web. Se ocultan solo con el tilde
  // "Visible en el sitio" del backoffice.
  const teams = await getTeams();
  const campaigns = await getTeamCampaigns();

  // Desfile del hero: atletas + equipos en campaña. El orden se mezcla en el
  // cliente en cada visita (no siempre el mismo primero).
  const heroAthletes: HeroAthlete[] = athletes.map((a) => ({
    slug: a.slug,
    name: a.full_name,
    firstName: a.first_name,
    sportLabel: getSport(a.sport)?.label ?? a.sport,
    color: getSport(a.sport)?.color ?? "#1E6E8C",
    location: `${a.city}, ${a.province}`,
    nextCompetition: a.next_competition ?? null,
    photo: a.photo_url,
    href: `/atleta/${a.slug}`,
    // Píldora propia del atleta (la escribe el admin). Vacío = sello por defecto.
    badge: a.hero_badge ?? null,
  }));
  const heroTeams: HeroAthlete[] = campaigns.map((c) => ({
    slug: c.slug,
    name: c.team_name,
    firstName: c.team_name.split(" ")[0] || c.team_name,
    sportLabel: c.sport,
    color: sportColorForTeam(c.sport),
    location: c.competition ?? "",
    nextCompetition: c.competition ?? null,
    photo: c.photo_url,
    href: `/equipos/${c.slug}`,
    // Píldora propia del proyecto (la escribe el admin). Vacío = sello default.
    badge: c.hero_badge ?? null,
  }));
  // Desfile completo: TODOS los atletas y TODOS los proyectos deportivos
  // publicados. Sin cupos: el que se da de alta en el backoffice entra solo
  // en el hero, igual que entra en el grid. El orden se mezcla en el cliente,
  // así ninguno queda condenado al final de la fila.
  const featured: HeroAthlete[] = [...heroAthletes, ...heroTeams];

  // Entrevistas del ciclo, del capítulo más nuevo al más viejo. El botón
  // "Apoyá a …" solo aparece si el atleta tiene perfil publicado.
  const interviews = [...INTERVIEWS]
    .sort((a, b) => b.chapter - a.chapter)
    .map((i) => ({
      ...i,
      href: athletes.some((a) => a.slug === i.athleteSlug) ? `/atleta/${i.athleteSlug}` : null,
    }));

  return (
    <>
      <Header />
      <main>
        {/* ───────── Hero inmersivo ───────── */}
        <HomeHero featured={featured} />

        {/* ───────── Sellos de confianza (lo que ya es verdad, visible) ───────── */}
        <section className="bg-ink text-white">
          <div className="mx-auto max-w-container px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-y border-white/10 py-7 sm:grid-cols-2 lg:grid-cols-4">
              <TrustSeal
                icon={<ShieldIcon />}
                title="Identidad verificada"
                text="DNI + biometría, validados vía Mercado Pago"
              />
              <TrustSeal
                icon={<CardIcon />}
                title="Pagos por Mercado Pago"
                text="Tu aporte va directo a la cuenta del atleta"
              />
              <TrustSeal
                icon={<MedalIcon />}
                title="Fundado por 3 atletas olímpicos"
                text="Sabemos lo que cuesta, lo vivimos"
              />
              <TrustSeal
                icon={<HandIcon />}
                title="Cada perfil, revisado a mano"
                text="Nada se publica sin que lo veamos"
              />
            </div>
          </div>
        </section>

        {/* ───────── Entrevistas Granito (tira de capítulos) ───────── */}
        {interviews.length > 0 && <InterviewsRail items={interviews} />}

        {/* ───────── Grid de atletas ───────── */}
        <section id="atletas" className="bg-ink text-white">
          <div className="mx-auto max-w-container px-4 py-16 sm:px-6">
            <Reveal>
              <div className="mb-8 text-center">
                <p className="eyebrow text-gold">Cada uno, una historia</p>
                <h2 className="mt-2 font-display text-3xl font-700 uppercase tracking-tight text-white sm:text-4xl">
                  Conocé a los atletas
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-white/60">
                  Entrá en su día a día, seguí su carrera y elegí a quién acompañar.
                </p>
              </div>
            </Reveal>
            <AthleteGrid athletes={athletes} teams={teams} />
          </div>
        </section>

        {/* ───────── Proyectos deportivos en campaña ───────── */}
        {campaigns.length > 0 && (
          <section id="equipos" className="bg-ink text-white">
            <div className="mx-auto max-w-container px-4 py-16 sm:px-6">
              <Reveal>
                <div className="mb-3 text-center">
                  <p className="eyebrow text-celeste">Una misión concreta</p>
                  <h2 className="mt-2 font-display text-3xl font-700 uppercase tracking-tight text-white sm:text-4xl">
                    Proyectos deportivos
                  </h2>
                  <p className="mx-auto mt-3 max-w-2xl text-white/60">
                    Equipos y proyectos que necesitan llegar a un torneo, viajar
                    o equiparse. Tu aporte va{" "}
                    <strong className="text-white/80">
                      directo al proyecto
                    </strong>
                    , al instante. El objetivo es una referencia: aunque no se
                    llegue, reciben todo lo recaudado.
                  </p>
                </div>
              </Reveal>
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {campaigns.map((c, i) => (
                  <Reveal key={c.id} delay={i * 90}>
                    <TeamCampaignCard campaign={c} />
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ───────── Embajadores (banda discreta) ───────── */}
        <Reveal>
          <Ambassadors />
        </Reveal>

        {/* ───────── Cómo funciona ───────── */}
        <section id="como-funciona" className="bg-ink text-white">
          <div className="mx-auto max-w-[1180px] px-4 py-20 sm:px-6">
            <Reveal>
              <div className="mb-14 text-center">
                <p className="eyebrow text-gold">Sin vueltas</p>
                <h2 className="mt-2 font-display text-4xl font-700 uppercase tracking-tight sm:text-5xl">
                  Cómo funciona
                </h2>
              </div>
            </Reveal>
            <div className="mb-16 grid gap-6 md:grid-cols-3">
              <Reveal delay={0}>
                <Step
                  n="01"
                  numColor="text-gold"
                  title="Elegí un atleta o un proyecto"
                  body="Buscá por deporte, mirá su historia y su próxima competencia. Cada atleta y cada proyecto fue revisado y aprobado por nosotros."
                />
              </Reveal>
              <Reveal delay={110}>
                <Step
                  n="02"
                  numColor="text-celeste"
                  title="Aportá tu granito cuando quieras"
                  body="Un aporte directo, cuando quieras apoyarlo. Sin metas ni barras: lo que importa es estar en el día a día."
                />
              </Reveal>
              <Reveal delay={220}>
                <Step
                  n="03"
                  numColor="text-[#009F3D]"
                  title="Directo, sin intermediarios"
                  body="El aporte no pasa por organismos: va directo a la cuenta de Mercado Pago del atleta o del equipo, al instante."
                />
              </Reveal>
            </div>

            {/* Fundadores */}
            <Reveal>
              <div
                className="flex flex-col gap-10 rounded-2xl border border-gold/25 p-10 md:flex-row md:items-center"
                style={{ background: "linear-gradient(135deg,#0d2238,#0A1A2F)" }}
              >
                <div className="flex-1">
                  <p className="eyebrow text-gold">Fundada por atletas</p>
                  <h3 className="mt-3 font-display text-3xl font-700 uppercase leading-none">
                    De atletas para atletas.
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-white/70">
                    Somos atletas olímpicos y sabemos lo que cuesta. Por eso
                    revisamos cada postulación a mano, una por una. Nuestra misión
                    es tener una plataforma segura para los atletas y para quienes
                    quieran apoyarlos.
                  </p>
                </div>
                <div className="flex gap-7">
                  <Founder name="Diego Simonet" sport="Handball" photo="/founders/diego-simonet.webp" />
                  <Founder name="Pablo Simonet" sport="Handball" photo="/founders/pablo-simonet.webp" />
                  <Founder name="Pilar Campoy" sport="Hockey" photo="/founders/pilar-campoy.webp" />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ───────── Empresas impulsoras ───────── */}
        <section id="empresas-impulsoras" style={{ background: "#f5f8fb" }}>
          <div className="mx-auto max-w-[1180px] px-4 py-20 sm:px-6">
            <Reveal>
              <div className="mb-12 text-center">
                <p className="eyebrow text-gold">Empresas impulsoras</p>
                <h2 className="mt-2 font-display text-4xl font-700 uppercase tracking-tight text-ink sm:text-5xl">
                  Marcas que juegan de local
                </h2>
                <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-ink/60">
                  Empresas que ponen el hombro para que los atletas argentinos
                  lleguen más lejos. Con el apoyo de las marcas, cada granito pesa
                  más.
                </p>
              </div>
            </Reveal>

            <div className="grid gap-6 md:grid-cols-3">
              {/* Impulsora fundadora: iDisko */}
              <Reveal>
                <div className="flex h-full flex-col rounded-2xl border border-gold/40 bg-white p-8 shadow-[0_10px_40px_rgba(10,26,47,.08)]">
                  <span className="self-start rounded-full bg-gold/15 px-3 py-1 font-display text-[11px] font-700 uppercase tracking-wide text-[#8a6e15]">
                    Impulsora fundadora
                  </span>
                  <div className="my-9 flex flex-1 items-center justify-center">
                    <a
                      href="https://www.idisko.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Ir al sitio de iDisko"
                      className="block w-full max-w-[320px] transition hover:opacity-90"
                    >
                      <Image
                        src={asset("/logos/idisko.png")}
                        alt="iDisko"
                        width={1140}
                        height={480}
                        className="h-auto w-full rounded-xl object-contain"
                      />
                    </a>
                  </div>
                  <p className="text-[15px] leading-relaxed text-ink/70">
                    La primera empresa que impulsa al deporte argentino con{" "}
                    {SITE.brand}.
                  </p>
                </div>
              </Reveal>

              {/* Casilleros libres: "Tu marca acá" */}
              {[0, 1].map((i) => (
                <Reveal key={i} delay={(i + 1) * 100}>
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 p-8 text-center">
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-ink/20 font-display text-2xl text-ink/30">
                      +
                    </div>
                    <p className="font-display text-lg font-700 uppercase tracking-wide text-ink/50">
                      Tu marca acá
                    </p>
                    <p className="mt-1.5 text-[13px] text-ink/40">Lugar disponible</p>
                  </div>
                </Reveal>
              ))}
            </div>

            {/* Cierre + CTA */}
            <Reveal>
              <div className="mt-12 flex flex-col items-center gap-5 text-center sm:flex-row sm:justify-between sm:text-left">
                <p className="font-display text-xl font-600 uppercase leading-tight text-ink sm:text-2xl">
                  El próximo lugar puede ser el de tu marca.
                </p>
                <Link
                  href="/empresas"
                  className="shrink-0 rounded-md bg-gold px-7 py-3.5 font-display text-base font-700 uppercase tracking-wide text-ink transition-transform hover:-translate-y-0.5"
                >
                  Quiero impulsar el deporte
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer logos={false} />
    </>
  );
}

function TrustSeal({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gold"
        style={{ background: "rgba(201,162,39,.12)", border: "1px solid rgba(201,162,39,.3)" }}
      >
        {icon}
      </span>
      <div>
        <p className="font-display text-[14px] font-600 uppercase tracking-wide text-white">
          {title}
        </p>
        <p className="mt-0.5 text-[13px] leading-snug text-white/50">{text}</p>
      </div>
    </div>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z" />
      <path d="M9.2 12.2l2 2 3.8-3.9" />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 10.5h18" />
      <path d="M7 15.5h4" />
    </svg>
  );
}

function MedalIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="14.5" r="5.5" />
      <path d="M12 12.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8z" fill="currentColor" stroke="none" />
      <path d="M8.5 9.5L5.5 3.5M15.5 9.5l3-6M9.8 3.5h4.4" />
    </svg>
  );
}

function HandIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 11V6.5a1.5 1.5 0 013 0V11m0-5.5v-1a1.5 1.5 0 013 0V11m0-5a1.5 1.5 0 013 0V13" />
      <path d="M16 12.5a1.5 1.5 0 013 0V15a7 7 0 01-7 7h-1a7 7 0 01-7-7v-2.5a1.5 1.5 0 013 0" />
    </svg>
  );
}

function Step({
  n,
  title,
  body,
  numColor = "text-gold",
}: {
  n: string;
  title: string;
  body: string;
  numColor?: string;
}) {
  return (
    <div
      className="rounded-[10px] border border-white/10 p-8"
      style={{ background: "#0d2238" }}
    >
      <div className={`font-display text-[40px] font-700 leading-none ${numColor}`}>{n}</div>
      <h3 className="mt-3.5 font-display text-xl font-600 uppercase text-white">{title}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-white/65">{body}</p>
    </div>
  );
}

function Founder({ name, sport, photo }: { name: string; sport: string; photo: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-2.5 h-20 w-20 overflow-hidden rounded-full border-2 border-gold/60">
        <Image
          src={asset(photo)}
          alt={name}
          width={80}
          height={80}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="font-display text-[15px] font-600 uppercase leading-none text-white">
        {name}
      </div>
      <div className="mt-1 text-[12px] text-white/55">{sport}</div>
    </div>
  );
}
