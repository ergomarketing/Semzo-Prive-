import type { Metadata } from "next"
import NavidadClient from "./navidad-client"

export const metadata: Metadata = {
  title: { absolute: "Alquiler de bolsos de lujo en Navidad | SEMZO PRIVÉ" },
  description:
    "Alquiler de bolsos de lujo en Navidad: un bolso de diseñador para cada noche de diciembre, o el regalo que no se queda en el armario. Membresías desde 19,99 €/mes y Gift Cards digitales al momento.",
  alternates: {
    canonical: "https://semzoprive.com/navidad",
  },
}

export default function Page() {
  return <NavidadClient />
}
