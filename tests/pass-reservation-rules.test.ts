// node --experimental-strip-types --test tests/pass-reservation-rules.test.ts
import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore node --experimental-strip-types necesita la extension .ts
import { reservationsToExtendOnRenewal, reservationsToMarkOverdue } from "../lib/pass-reservation-rules.ts"

const DAY = 86_400_000
const now = new Date("2026-12-03T00:00:00Z")
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString()

test("la cuota Petite no alarga una reserva con pase", () => {
  const ids = reservationsToExtendOnRenewal("petite", [{ id: "con-pase", bag_pass_id: "p1" }])
  assert.deepEqual(ids, [])
})

test("la cuota mensual sigue alargando la reserva del bolso incluido", () => {
  for (const plan of ["essentiel", "signature", "prive"]) {
    assert.deepEqual(reservationsToExtendOnRenewal(plan, [{ id: "mensual", bag_pass_id: null }]), ["mensual"])
  }
})

test("quien subio de Petite a mensual con un bolso de pase conserva la renovacion", () => {
  assert.deepEqual(reservationsToExtendOnRenewal("signature", [{ id: "antigua", bag_pass_id: "p1" }]), ["antigua"])
})

test("con cobro automatico pendiente no se marca vencida", () => {
  const out = reservationsToMarkOverdue([{ id: "r", pass_expires_at: ago(1) }], new Set(["r"]), now)
  assert.deepEqual(out.map((r) => r.id), [])
})

test("sin cobro automatico (o agotados los intentos) pasa a vencida", () => {
  const out = reservationsToMarkOverdue([{ id: "r", pass_expires_at: ago(1) }], new Set(), now)
  assert.deepEqual(out.map((r) => r.id), ["r"])
})

test("si el cobro automatico se atasca mas de 5 dias, pasa a vencida igualmente", () => {
  const out = reservationsToMarkOverdue([{ id: "r", pass_expires_at: ago(6) }], new Set(["r"]), now)
  assert.deepEqual(out.map((r) => r.id), ["r"])
})

test("una reserva mensual sin pase vence como siempre", () => {
  const out = reservationsToMarkOverdue([{ id: "m", pass_expires_at: null }], new Set(["m"]), now)
  assert.deepEqual(out.map((r) => r.id), ["m"])
})
