import { test } from "node:test"
import assert from "node:assert/strict"
import { navidadPlazo } from "../lib/navidad-plazos.ts"

const plazo = (iso: string) => navidadPlazo(new Date(iso))

test("antes del viernes 18 se anuncia el plazo de Nochebuena", () => {
  assert.equal(plazo("2026-12-17T23:59:00+01:00"), "nochebuena")
})

test("desde el día 18 ya no se pide 'antes del 18': pasa a Nochevieja", () => {
  assert.equal(plazo("2026-12-18T00:00:00+01:00"), "nochevieja")
  assert.equal(plazo("2026-12-21T15:00:00+01:00"), "nochevieja")
})

test("desde el lunes 28 no queda ningún plazo que anunciar", () => {
  assert.equal(plazo("2026-12-27T23:59:00+01:00"), "nochevieja")
  assert.equal(plazo("2026-12-28T00:00:00+01:00"), null)
})
