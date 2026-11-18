import type { Metadata, Viewport } from "next";
import { BackofficeApp } from "@/components/BackofficeApp";

export const metadata: Metadata = {
  title: "Backoffice",
  robots: { index: false, follow: false },
};

// En el iPhone, tocar un campo con letra chica agranda la pantalla y hay que
// achicarla a mano. En el admin se usa mucho desde el celular: sin zoom al
// escribir.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function BackofficePage() {
  return <BackofficeApp />;
}
