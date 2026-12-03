import type { Metadata } from "next"
import type { ReactNode } from "react"

// Solo metadata SEO: la pagina es de cliente y no puede exportarla.
const TITLE = "Política de privacidad | SEMZO PRIVÉ"
const DESCRIPTION =
  "Cómo trata SEMZO PRIVÉ tus datos personales y qué derechos tienes sobre ellos."

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "https://semzoprive.com/legal/privacy" },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "Semzo Privé",
    title: TITLE,
    description: DESCRIPTION,
    url: "https://semzoprive.com/legal/privacy",
    images: [{ url: "https://semzoprive.com/images/hero-luxury-bags.jpeg", width: 1200, height: 630, alt: "Bolsos de lujo en alquiler, SEMZO PRIVÉ" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["https://semzoprive.com/images/hero-luxury-bags.jpeg"],
  },
}

export default function PrivacyLayout({ children }: { children: ReactNode }) {
  return children
}
