import { test } from "node:test"
import assert from "node:assert/strict"
import { apiEn } from "../lib/api-messages.ts"

test("traduce un aviso fijo del servidor", () => {
  assert.equal(apiEn("Contraseña actual incorrecta"), "Your current password is incorrect")
})

test("traduce un aviso con datos dentro", () => {
  assert.equal(
    apiEn("Ya tienes tu próximo bolso reservado (Dior Saddle). Lo prepararemos en breve."),
    "You've already reserved your next bag (Dior Saddle). We'll prepare it shortly.",
  )
})

test("un aviso desconocido o vacío no se traduce", () => {
  assert.equal(apiEn("algo que no existe"), undefined)
  assert.equal(apiEn(undefined), undefined)
})
