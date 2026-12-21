import { test } from "node:test"
import assert from "node:assert/strict"
import { tr, setTrLocale, dateLocale } from "../lib/tr.ts"

test("por defecto se muestra el español", () => {
  assert.equal(tr("Guardar", "Save"), "Guardar")
  assert.equal(dateLocale(), "es-ES")
})

test("en inglés se muestra el texto en inglés y las fechas en formato británico", () => {
  setTrLocale("en")
  assert.equal(tr("Guardar", "Save"), "Save")
  assert.equal(dateLocale(), "en-GB")
  setTrLocale("es")
})
