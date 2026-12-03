// node --experimental-strip-types --test tests/non-return-charge-rules.test.ts
import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore node --experimental-strip-types necesita la extension .ts
import { mustChargeIfNotReturned } from "../lib/non-return-rules.ts"

test("cancela voluntariamente sin impagos y no devuelve: se cobra", () => {
  for (const status of ["cancelled", "canceled", "expired"]) {
    assert.equal(mustChargeIfNotReturned({ status, failed_payment_count: 0 }), true, status)
  }
})

test("sin ninguna membresia y con el bolso: se cobra", () => {
  assert.equal(mustChargeIfNotReturned(undefined), true)
})

test("con tres impagos de la cuota: se cobra", () => {
  assert.equal(mustChargeIfNotReturned({ status: "past_due", failed_payment_count: 3 }), true)
})

test("con menos de tres impagos y la membresia viva: no se cobra todavia", () => {
  assert.equal(mustChargeIfNotReturned({ status: "past_due", failed_payment_count: 2 }), false)
})

test("socia al dia (aunque deba un pase semanal): no se cobra", () => {
  assert.equal(mustChargeIfNotReturned({ status: "active", failed_payment_count: 0 }), false)
})

test("cancelada pero aun dentro del periodo pagado: no se cobra", () => {
  assert.equal(mustChargeIfNotReturned({ status: "cancelled_active", failed_payment_count: 0 }), false)
})

const now = new Date("2026-12-03T00:00:00Z")

test("cancelada desde la web con el periodo pagado aun en curso: todavia no se cobra", () => {
  assert.equal(mustChargeIfNotReturned({ status: "cancelled", failed_payment_count: 0, end_date: "2026-12-20T00:00:00Z" }, now), false)
})

test("cancelada y terminado el periodo pagado: se cobra", () => {
  assert.equal(mustChargeIfNotReturned({ status: "cancelled", failed_payment_count: 0, end_date: "2026-12-01T00:00:00Z" }, now), true)
})
