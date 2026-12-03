/**
 * Cargo por no devolucion (mandato SEPA). Regla de Erika (2026-12-03): todo bolso que no se devuelve se cobra.
 * La usan a la vez el aviso previo (check-overdue-returns) y el cargo (execute-sepa-charges), para que quien
 * recibe el aviso y no devuelve sea exactamente a quien se cobra. Los plazos (8 dias vencida y el preaviso)
 * los controlan esos crons. Sin dependencias para poder probarla sola (tests/non-return-charge-rules.test.ts).
 */
export const MIN_FAILED_PAYMENTS = 3

/** Estados en los que la membresia sigue cobrando o esta dentro del periodo ya pagado. */
const STILL_PAYING_STATUSES = new Set(["active", "cancelled_active", "past_due", "limited_access"])

export function mustChargeIfNotReturned(
  membership: { status?: string | null; failed_payment_count?: number | null; end_date?: string | null } | null | undefined,
  now = new Date(),
): boolean {
  // Sin membresia no hay nada que seguir cobrando y el bolso sigue sin ser suyo.
  if (!membership) return true
  if ((membership.failed_payment_count || 0) >= MIN_FAILED_PAYMENTS) return true
  if (STILL_PAYING_STATUSES.has(String(membership.status || ""))) return false
  // Cancelada (tambien voluntariamente), caducada o en otro estado sin cobro. Al cancelar desde la web la
  // membresia figura cancelada al instante: hasta que no termina el periodo ya pagado no se cobra nada.
  return !membership.end_date || new Date(membership.end_date).getTime() <= now.getTime()
}
