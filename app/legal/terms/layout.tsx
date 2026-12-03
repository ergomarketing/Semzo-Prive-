import type { Metadata } from "next"
import type { ReactNode } from "react"

// Solo metadata SEO: la pagina es de cliente y no puede exportarla.
const TITLE = "Términos y condiciones del servicio | SEMZO PRIVÉ"
const DESCRIPTION =
  "Condiciones del servicio de alquiler de bolsos de lujo por membresía de SEMZO PRIVÉ."

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "https://semzoprive.com/legal/terms" },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "Semzo Privé",
    title: TITLE,
    description: DESCRIPTION,
    url: "https://semzoprive.com/legal/terms",
    images: [{ url: "https://semzoprive.com/images/hero-luxury-bags.jpeg", width: 1200, height: 630, alt: "Bolsos de lujo en alquiler, SEMZO PRIVÉ" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["https://semzoprive.com/images/hero-luxury-bags.jpeg"],
  },
}

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children
}
