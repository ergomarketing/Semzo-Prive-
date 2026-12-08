import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore
import { authorizationFromMetadata, authorizationToMetadata, isReturnOnItsWay, needsWeeklyAuthorization, nextRenewalWeek, owesLatestWeek } from "../lib/pass-week-rules.ts"

const d = (iso: string) => new Date(iso)
const EXPIRES = d("2026-11-21T20:30:10.423Z")
const week = (period_end: string, status: string) => ({ period_end, status })
const next = (now: string, weeks: { period_end: string; status: string }[], closedBefore = weeks.length, passExpiresAt = EXPIRES) =>
  nextRenewalWeek({ passExpiresAt, weeks, closedWeeks: closedBefore, maxWeeks: 8, now: d(now) })?.toISOString() ?? null

test("la primera semana se prepara desde dos dias antes de que termine el pase", () => {
  assert.equal(next("2026-11-18T09:00:00Z", []), null)
  assert.equal(next("2026-11-20T09:00:00Z", []), "2026-11-21T20:30:10.423Z")
})

test("un pase que termino hace mas de 14 dias sin ningun intento no se cobra", () => {
  assert.equal(next("2026-12-08T09:00:00Z", []), null)
})

test("mientras una semana esta en curso se sigue con esa", () => {
  const weeks = [week("2026-11-21T20:30:10.423+00:00", "failed")]
  assert.equal(next("2026-11-23T09:00:00Z", weeks, 0), "2026-11-21T20:30:10.423Z")
})

test("tras rendirse una semana, la siguiente se cobra si sigue con el bolso", () => {
  const weeks = [week("2026-11-21T20:30:10.423+00:00", "gave_up")]
  assert.equal(next("2026-11-24T09:00:00Z", weeks), null)
  assert.equal(next("2026-11-27T09:00:00Z", weeks), "2026-11-28T20:30:10.423Z")
})

test("si se retoma con retraso, las semanas pasadas no se cobran y la nueva cuenta 7 dias desde hoy", () => {
  const weeks = [week("2026-11-21T20:30:10.423+00:00", "gave_up")]
  assert.equal(next("2026-12-09T09:00:00Z", weeks), "2026-12-09T09:00:00.000Z")
})

test("una semana en curso posterior a una impagada se mantiene", () => {
  const weeks = [week("2026-11-21T20:30:10.423Z", "gave_up"), week("2026-12-05T20:30:10.423Z", "notified")]
  assert.equal(next("2026-12-10T09:00:00Z", weeks, 1), "2026-12-05T20:30:10.423Z")
})

test("no pasa del maximo de semanas", () => {
  const weeks = [week("2026-11-21T20:30:10.423Z", "gave_up")]
  assert.equal(next("2026-11-27T09:00:00Z", weeks, 8), null)
  assert.equal(next("2026-11-20T09:00:00Z", [], 8), null)
})

test("debe la ultima semana solo si la mas reciente cerrada quedo sin cobrar", () => {
  assert.equal(owesLatestWeek([]), false)
  assert.equal(owesLatestWeek([week("2026-11-21T00:00:00Z", "gave_up")]), true)
  assert.equal(owesLatestWeek([week("2026-11-28T00:00:00Z", "succeeded"), week("2026-11-21T00:00:00Z", "gave_up")]), false)
  assert.equal(owesLatestWeek([week("2026-11-21T00:00:00Z", "gave_up"), week("2026-11-28T00:00:00Z", "notified")]), true)
})

test("con la devolucion ya en camino no se cobra; con la etiqueta sin usar si", () => {
  assert.equal(isReturnOnItsWay("in_transit"), true)
  assert.equal(isReturnOnItsWay("out_for_delivery"), true)
  assert.equal(isReturnOnItsWay("delivered"), true)
  assert.equal(isReturnOnItsWay("pending"), false)
  assert.equal(isReturnOnItsWay(null), false)
})

test("la autorizacion semanal es obligatoria para una Petite o un bolso llevado con pase", () => {
  assert.equal(needsWeeklyAuthorization({ membershipType: "petite", holdsBagByPass: false }), true)
  assert.equal(needsWeeklyAuthorization({ membershipType: "Petite", holdsBagByPass: false }), true)
  assert.equal(needsWeeklyAuthorization({ membershipType: "signature", holdsBagByPass: true }), true)
  assert.equal(needsWeeklyAuthorization({ membershipType: "signature", holdsBagByPass: false }), false)
  assert.equal(needsWeeklyAuthorization({ membershipType: null, holdsBagByPass: false }), false)
})

test("la autorizacion marcada en el carrito llega intacta al webhook a traves de Stripe", () => {
  const authorization = { acceptedAt: "2026-12-08T10:00:00.000Z", ipAddress: "203.0.113.7", userAgent: "x".repeat(900) }
  const metadata = authorizationToMetadata(authorization)
  assert.ok(Object.values(metadata).every((v) => v.length <= 500))
  assert.deepEqual(authorizationFromMetadata(metadata), { ...authorization, userAgent: "x".repeat(500) })
})

test("un pago sin autorizacion marcada no produce ninguna", () => {
  assert.equal(authorizationFromMetadata({ ownership_mode: "collect" }), null)
  assert.equal(authorizationFromMetadata(null), null)
})
