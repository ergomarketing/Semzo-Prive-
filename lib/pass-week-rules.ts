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

/** Pases semanales sin pagar que se acumulan como maximo; con 3 manda el vencimiento normal de la membresia. */
export const MAX_UNPAID_WEEKS = 3

export type PassWeek = { period_end: string; status: string }

const isClosed = (w: PassWeek) => w.status === "succeeded" || w.status === "gave_up"
const startOf = (w: PassWeek) => new Date(w.period_end).getTime()

/**
 * Inicio de la semana que hay que avisar o cobrar ahora, o null si no toca. Las semanas que ya pasaron sin
 * cobrarse no se cargan aqui: se cobran aparte (arrearsToCollect) cuando la tarjeta ya ha funcionado.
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
  // Con 3 pases sin pagar no se acumulan mas: sigue el vencimiento normal de la membresia.
  if (chain.filter((w) => w.status === "gave_up").length >= MAX_UNPAID_WEEKS) return null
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

/** Lo que la socia debe de sus pases: los que se rindieron y los que ya fallaron un cobro (aun reintentandose). */
export function summarizeUnpaidPasses(rows: { status: string; amount_cents: number }[]): { weeks: number; totalCents: number } {
  const owed = rows.filter((r) => r.status === "gave_up" || r.status === "failed")
  return { weeks: owed.length, totalCents: owed.reduce((sum, r) => sum + (r.amount_cents || 0), 0) }
}

/** Pases atrasados que se vuelven a cobrar cuando la tarjeta funciona: del mas antiguo al mas nuevo, hasta 3. */
export function arrearsToCollect<T extends PassWeek>(rows: T[]): T[] {
  return rows
    .filter((r) => r.status === "gave_up")
    .sort((a, b) => startOf(a) - startOf(b))
    .slice(0, MAX_UNPAID_WEEKS)
}

/** La autorizacion v2 en adelante incluye cobrar los pases atrasados; la v1 solo hablaba de cada semana. */
export function consentCoversArrears(version: string | null | undefined): boolean {
  const n = Number(String(version ?? "").replace(/^v/i, ""))
  return Number.isFinite(n) && n >= 2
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

/** Con el bolso a pase semanal, Colecciona exige autorizar el cobro de cada semana. */
export function needsWeeklyAuthorization(input: { membershipType: string | null | undefined; holdsBagByPass: boolean }): boolean {
  return input.holdsBagByPass || String(input.membershipType ?? "").toLowerCase() === "petite"
}

/** Cuando y desde donde la socia marco la autorizacion. */
export type WeeklyAuthorization = { acceptedAt: string; ipAddress: string | null; userAgent: string | null }

// Stripe admite 500 caracteres por valor de metadata.
const STRIPE_VALUE_MAX = 500

/** En el pago con tarjeta el Colecciona lo activa el webhook: la autorizacion viaja en la sesion de Stripe. */
export function authorizationToMetadata(a: WeeklyAuthorization): Record<string, string> {
  return {
    autocharge_at: a.acceptedAt,
    autocharge_ip: (a.ipAddress ?? "").slice(0, STRIPE_VALUE_MAX),
    autocharge_ua: (a.userAgent ?? "").slice(0, STRIPE_VALUE_MAX),
  }
}

export function authorizationFromMetadata(metadata: Record<string, string> | null | undefined): WeeklyAuthorization | null {
  if (!metadata?.autocharge_at) return null
  return { acceptedAt: metadata.autocharge_at, ipAddress: metadata.autocharge_ip || null, userAgent: metadata.autocharge_ua || null }
}
