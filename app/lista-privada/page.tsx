import type { Metadata } from "next"
import ListaPrivadaClient from "./lista-privada-client"

export const metadata: Metadata = {
  title: { absolute: "Lista Privada Marbella | SEMZO PRIVÉ" },
  description: "Acceso prioritario a Semzo Privé en Marbella. Bolsos de diseñador por suscripción, con membresías desde 19,99 €/mes.",
  alternates: {
    canonical: "https://semzoprive.com/lista-privada",
  },
}

export default function ListaPrivadaPage() {
  return <ListaPrivadaClient />
}
