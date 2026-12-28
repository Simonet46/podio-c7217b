import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { getAllAthletes } from "@/lib/data/athletes";
import { GraciasContent } from "./GraciasClient";

/**
 * Pantalla a la que vuelve Mercado Pago después de un aporte.
 *
 * Los nombres de los atletas se resuelven acá, en el build: la URL de vuelta
 * solo trae el slug, y el diploma tiene que decir a quién se apoyó.
 */
export default async function GraciasPage() {
  const athletes = await getAllAthletes();
  const names: Record<string, string> = {};
  for (const a of athletes) names[a.slug] = a.full_name;

  return (
    <>
      <Header />
      <main className="bg-ink text-white">
        <Suspense fallback={<div className="min-h-[50vh]" />}>
          <GraciasContent names={names} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
