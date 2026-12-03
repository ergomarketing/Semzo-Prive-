import type { Metadata } from "next"
import type { ReactNode } from "react"

// Solo metadata SEO: la pagina es de cliente y no puede exportarla.
const TITLE = "Gift Card para regalar un bolso de lujo | SEMZO PRIVÉ"
const DESCRIPTION =
  "Regala la experiencia de llevar bolsos de lujo. Gift Cards de 25 € a 500 €, válidas 2 años para cualquier membresía o reserva."

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "https://semzoprive.com/gift-cards" },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "Semzo Privé",
    title: TITLE,
    description: DESCRIPTION,
    url: "https://semzoprive.com/gift-cards",
    images: [{ url: "https://semzoprive.com/images/hero-luxury-bags.jpeg", width: 1200, height: 630, alt: "Bolsos de lujo en alquiler, SEMZO PRIVÉ" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["https://semzoprive.com/images/hero-luxury-bags.jpeg"],
  },
}

export default function GiftCardsLayout({ children }: { children: ReactNode }) {
  return children
}
