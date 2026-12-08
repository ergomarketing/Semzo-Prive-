/**
 * Que semana del pase toca cobrar en Modo Colecciona. La regla: mientras la socia conserve el bolso se cobra
 * cada semana, aunque una anterior no se pudiera cobrar y aunque la cuota este pagada. Sin dependencias para
 * poder probarlas solas (tests/pass-week-rules.test.ts).
 *
 * Cada semana se identifica por el momento en que empieza (`period_end` = fin de la semana anterior).
 */

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

/** Con cuanta antelacion se avisa. */
export const NOTICE_LEAD_DAYS = 2
/** Si nunca se intento cobrar y el pase termino hace mas de esto, no se empieza ahora. */
const FIRST_WEEK_LOOKBACK_DAYS = 14

export type PassWeek = { period_end: string; status: string }

const isClosed = (w: PassWeek) => w.status === "succeeded" || w.status === "gave_up"
const startOf = (w: PassWeek) => new Date(w.period_end).getTime()

/**
 * Inicio de la semana que hay que avisar o cobrar ahora, o null si no toca. Las semanas que ya pasaron sin
 * cobrarse no se cargan despues de golpe.
 */
export function nextRenewalWeek(input: {
  passExpiresAt: Date
  /** Filas de esta reserva. */
  weeks: PassWeek[]
  /** Semanas ya cerradas (cobradas o no) en este Modo Colecciona; cuentan para el maximo autorizado. */
  closedWeeks: number
  maxWeeks: number
  now: Date
}): Date | null {
  const now = input.now.getTime()
  const expires = input.passExpiresAt.getTime()
  const horizon = now + NOTICE_LEAD_DAYS * DAY_MS
  // Solo las semanas desde el ultimo pase pagado.
  const chain = input.weeks.filter((w) => startOf(w) >= expires).sort((a, b) => startOf(a) - startOf(b))
  const last = chain[chain.length - 1]

  if (last && !isClosed(last)) return new Date(startOf(last))
  if (input.closedWeeks >= input.maxWeeks) return null

  if (!last) {
    if (expires > horizon || expires < now - FIRST_WEEK_LOOKBACK_DAYS * DAY_MS) return null
    return new Date(expires)
  }

  let start = startOf(last) + WEEK_MS
  // Si se retoma tarde, la semana cuenta desde hoy: cada cobro da 7 dias completos.
  if (start < now - NOTICE_LEAD_DAYS * DAY_MS) start = now
  return start <= horizon ? new Date(start) : null
}

/** La ultima semana cerrada quedo sin cobrar: la reserva vuelve al circuito normal de devolucion. */
export function owesLatestWeek(weeks: PassWeek[]): boolean {
  const closed = weeks.filter(isClosed).sort((a, b) => startOf(a) - startOf(b))
  return closed[closed.length - 1]?.status === "gave_up"
}

/** Correos ya tiene el paquete de vuelta. Con la etiqueta generada pero sin escanear (`pending`) aun no. */
export function isReturnOnItsWay(returnStatus: string | null | undefined): boolean {
  return returnStatus === "in_transit" || returnStatus === "out_for_delivery" || returnStatus === "delivered"
}
