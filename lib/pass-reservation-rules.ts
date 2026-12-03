/**
 * Reglas de las reservas que consumen un pase semanal. Sin dependencias para poder probarlas solas
 * (tests/pass-reservation-rules.test.ts).
 */

/** Tiempo maximo que una reserva con el pase terminado puede esperar al cobro automatico antes de vencer. */
export const RENEWAL_GRACE_DAYS = 5

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Al cobrarse la cuota, que reservas en curso se alargan hasta el nuevo periodo. La cuota Petite no incluye
 * bolso: una reserva con pase dura lo que dura el pase, aunque la cuota este pagada.
 */
export function reservationsToExtendOnRenewal(
  membershipType: string | null | undefined,
  reservations: { id: string; bag_pass_id: string | null }[],
): string[] {
  const isPetite = String(membershipType || "").toLowerCase() === "petite"
  return reservations.filter((r) => !(isPetite && r.bag_pass_id)).map((r) => r.id)
}

/**
 * De las reservas cuyo plazo ya paso, cuales se marcan como vencidas. Las cubiertas por el cobro automatico
 * del pase esperan al resultado del cobro (como mucho RENEWAL_GRACE_DAYS desde que termino el pase).
 */
export function reservationsToMarkOverdue<T extends { id: string; pass_expires_at: string | null }>(
  reservations: T[],
  coveredByAutoRenewal: Set<string>,
  now: Date,
): T[] {
  return reservations.filter((r) => {
    if (!r.pass_expires_at || !coveredByAutoRenewal.has(r.id)) return true
    return now.getTime() - new Date(r.pass_expires_at).getTime() > RENEWAL_GRACE_DAYS * DAY_MS
  })
}
