import type { Metadata } from "next"
import NavidadClient from "./navidad-client"
import { giftCardPrice } from "@/lib/gift-card-rules"
import { navidadPlazo } from "@/lib/navidad-plazos"

// Se regenera cada hora para que los plazos caducados desaparezcan solos.
export const revalidate = 3600

export const metadata: Metadata = {
  title: { absolute: "Alquiler de bolsos de lujo en Navidad | SEMZO PRIVÉ" },
  description:
    "Alquiler de bolsos de lujo en Navidad: un bolso de diseñador para cada noche de diciembre, o el regalo que no se queda en el armario. Membresías desde 19,99 €/mes y Gift Cards digitales al momento.",
  alternates: {
    canonical: "https://semzoprive.com/navidad",
  },
}

export default function Page() {
  const now = new Date()
  return <NavidadClient plazo={navidadPlazo(now)} promoReyes={giftCardPrice(10000, now).promoId !== null} />
}
