import { NextResponse } from "next/server"

/**
 * Ruta retirada (2026-12-03). Solo la usaba una pasarela antigua que ya no se muestra y permitia manipular el
 * saldo. Las tarjetas se canjean al pagar desde el carrito (Stripe + webhook, o /api/bag-passes/purchase).
 */
export async function POST() {
  return NextResponse.json({ error: "El código se canjea al pagar desde el carrito." }, { status: 410 })
}
