import SavingsCalculator from "@/app/components/savings-calculator"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: { absolute: "Calculadora de ahorro en bolsos de lujo | SEMZO PRIVÉ" },
  description:
    "Descubre cuánto puedes ahorrar al rentar bolsos de lujo en lugar de comprarlos. Calcula tu ahorro personalizado con SEMZO Privé.",
  alternates: {
    canonical: "https://semzoprive.com/calculadora-ahorro",
  },
}

export default function CalculadoraAhorroPage() {
  return (
    <main className="min-h-screen bg-white">
      <SavingsCalculator />
    </main>
  )
}
