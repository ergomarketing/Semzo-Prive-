import { test } from "node:test"
import assert from "node:assert/strict"
import { colorLabel } from "../lib/color-names.ts"

test("el color del bolso se muestra en el idioma de la web", () => {
  assert.equal(colorLabel("Negro", "en"), "Black")
  assert.equal(colorLabel("Marrón", "en"), "Brown")
  assert.equal(colorLabel("Negro", "es"), "Negro")
})

test("un color desconocido se deja como está", () => {
  assert.equal(colorLabel("Camel", "en"), "Camel")
  assert.equal(colorLabel("Tornasol", "en"), "Tornasol")
})
