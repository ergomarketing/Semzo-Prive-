import type { Metadata } from "next"
import MembershipSection from "../components/membership-section"
import ColeccionaSection from "../components/colecciona-section"
import HowItWorks from "../components/how-it-works"
import ExitIntentPopup from "../components/exit-intent-popup"

// ISR: contenido casi estatico (planes). Revalida cada hora.
export const revalidate = 3600

// title.absolute: el titulo ya termina en "SEMZO PRIVÉ", evitamos el template
// "%s | Semzo Privé" del layout.
const MEMBRESIAS_TITLE =
  "Membresía de bolsos de lujo desde 19,99 €/mes | SEMZO PRIVÉ"
const MEMBRESIAS_DESCRIPTION =
  "Alquila bolsos Chanel, Louis Vuitton, Dior y más con una membresía mensual. 4 planes desde 19,99 €/mes, envío gratis y sin permanencia."

export const metadata: Metadata = {
  title: {
    absolute: MEMBRESIAS_TITLE,
  },
  description: MEMBRESIAS_DESCRIPTION,
  alternates: {
    canonical: "https://semzoprive.com/membresias",
  },
  openGraph: {
    type: "website",
    locale: "es_ES",
    title: MEMBRESIAS_TITLE,
    description: MEMBRESIAS_DESCRIPTION,
    url: "https://semzoprive.com/membresias",
    siteName: "Semzo Privé",
    images: [
      {
        url: "https://semzoprive.com/images/hero-luxury-bags.jpeg",
        width: 1200,
        height: 630,
        alt: "Membresías Semzo Privé — Petite, Essentiel, Signature y Privé",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: MEMBRESIAS_TITLE,
    description: MEMBRESIAS_DESCRIPTION,
    images: ["https://semzoprive.com/images/hero-luxury-bags.jpeg"],
  },
}

export default function MembresiasPage() {
  return (
    <main className="min-h-screen pt-20">
      <MembershipSection />
      <ColeccionaSection />
      <HowItWorks />
      <ExitIntentPopup />
    </main>
  )
}
