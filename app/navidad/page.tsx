import type { Metadata } from "next"
import NavidadClient from "./navidad-client"

export const metadata: Metadata = {
  title: "Diciembre, sin elegir | SEMZO PRIVÉ",
  description:
    "Un bolso para cada noche de diciembre. O el regalo que no se queda en el armario. Membresías desde 59 €/mes y Gift Cards digitales al momento.",
  alternates: {
    canonical: "https://semzoprive.com/navidad",
  },
}

export default function Page() {
  return <NavidadClient />
}
