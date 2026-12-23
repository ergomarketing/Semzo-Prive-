import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { confirmacionReciente, VENTANA_CONFIRMACION_MS, esEnlaceCaducado } from "../lib/confirmacion-reciente.ts"

const ahora = Date.parse("2026-12-23T13:50:00Z")
const hace = (ms: number) => new Date(ahora - ms).toISOString()

test("cuenta sin confirmar con correo enviado hace un minuto: no se genera otro enlace", () => {
  assert.equal(confirmacionReciente({ email_confirmed_at: null, confirmation_sent_at: hace(60_000) }, ahora), true)
})

test("pasada la ventana se puede volver a enviar", () => {
  assert.equal(confirmacionReciente({ email_confirmed_at: null, confirmation_sent_at: hace(VENTANA_CONFIRMACION_MS + 1000) }, ahora), false)
})

test("cuenta ya confirmada, sin usuario o sin envio previo: no aplica", () => {
  assert.equal(confirmacionReciente({ email_confirmed_at: hace(1000), confirmation_sent_at: hace(1000) }, ahora), false)
  assert.equal(confirmacionReciente(null, ahora), false)
  assert.equal(confirmacionReciente({ email_confirmed_at: null, confirmation_sent_at: null }, ahora), false)
  assert.equal(confirmacionReciente({ email_confirmed_at: null, confirmation_sent_at: "no es fecha" }, ahora), false)
})

test("reconoce el enlace caducado o ya usado de Supabase", () => {
  assert.equal(esEnlaceCaducado({ code: "otp_expired", message: "Email link is invalid or has expired" }), true)
  assert.equal(esEnlaceCaducado({ message: "Email link is invalid or has expired" }), true)
  assert.equal(esEnlaceCaducado({ message: "Token has expired or is invalid" }), true)
  assert.equal(esEnlaceCaducado({ message: "Database error saving new user" }), false)
  assert.equal(esEnlaceCaducado(null), false)
})

test("el registro no manda otro correo si el anterior es reciente, y la pantalla de error ya no empuja a registrarse", () => {
  const registro = readFileSync(new URL("../app/api/auth/register/route.ts", import.meta.url), "utf8")
  assert.match(registro, /confirmacionReciente\(/)
  assert.match(registro, /confirmationAlreadySent: true/)
  const callback = readFileSync(new URL("../app/auth/callback/route.ts", import.meta.url), "utf8")
  assert.match(callback, /esEnlaceCaducado\(error\)/)
  assert.match(callback, /error=link_expired/)
  const pagina = readFileSync(new URL("../app/auth/error/page.tsx", import.meta.url), "utf8")
  assert.match(pagina, /link_expired/)
})
