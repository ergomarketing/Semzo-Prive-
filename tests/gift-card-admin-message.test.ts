import { test } from "node:test"
import assert from "node:assert/strict"
import { giftCardMessageForEmail, isValidRecipientEmail } from "../lib/gift-card-message.ts"

test("quita la etiqueta interna del panel y deja el texto escrito", () => {
  assert.equal(
    giftCardMessageForEmail("Membresía Signature × 1 mes · Querida Annabel:\nEnhorabuena."),
    "Querida Annabel:\nEnhorabuena.",
  )
  assert.equal(giftCardMessageForEmail("Membresía Petite × 3 meses · Para ti"), "Para ti")
})

test("sin texto propio no queda mensaje", () => {
  assert.equal(giftCardMessageForEmail("Membresía Signature × 1 mes"), "")
  assert.equal(giftCardMessageForEmail(null), "")
  assert.equal(giftCardMessageForEmail("   "), "")
})

test("un mensaje normal se respeta tal cual", () => {
  assert.equal(giftCardMessageForEmail("Feliz Navidad"), "Feliz Navidad")
})

test("detecta correos mal escritos antes de enviar", () => {
  assert.equal(isValidRecipientEmail("belenflo63@gmail.com"), true)
  assert.equal(isValidRecipientEmail("ergomara2@gmailcom"), false)
  assert.equal(isValidRecipientEmail(""), false)
  assert.equal(isValidRecipientEmail(null), false)
})
