// Plazos de pedido de la campaña de Navidad 2026 (hora de Madrid). Cuando pasa uno, la página deja de anunciarlo.
const PLAZOS = [
  ["nochebuena", "2026-12-18T00:00:00+01:00"],
  ["nochevieja", "2026-12-28T00:00:00+01:00"],
] as const

export type NavidadPlazo = (typeof PLAZOS)[number][0] | null

/** El próximo plazo que todavía se puede cumplir, o null si ya no queda ninguno. */
export function navidadPlazo(now: Date): NavidadPlazo {
  return PLAZOS.find(([, limite]) => now.getTime() < Date.parse(limite))?.[0] ?? null
}
