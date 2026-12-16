// node --experimental-strip-types --test tests/gift-card-rules.test.ts
import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore node --experimental-strip-types necesita la extension .ts
import { giftCardWebhookAction, giftCardEmailPlan, giftCardPrice, isValidGiftCardAmount } from "../lib/gift-card-rules.ts"
// @ts-ignore
import { GIFT_CARD_RECIPIENT_HTML, giftCardBuyerTemplate } from "../lib/service-emails/gift-card-recipient.ts"

test("pago confirmado de una tarjeta pendiente: se activa", () => {
  assert.equal(giftCardWebhookAction("pending", false), "activate")
})
test("reintento tras activar pero sin haber enviado correos: solo se envian", () => {
  assert.equal(giftCardWebhookAction("active", false), "notify_only")
})
test("reintento de un cobro ya completado: no se hace nada", () => {
  assert.equal(giftCardWebhookAction("active", true), "ignore")
  assert.equal(giftCardWebhookAction("used", false), "ignore")
  assert.equal(giftCardWebhookAction("disabled", false), "ignore")
})

test("sin destinatario: un solo correo, a quien compra y escrito para quien compra", () => {
  assert.deepEqual(giftCardEmailPlan(null, "compra@x.es"), [{ to: "compra@x.es", kind: "buyer" }])
})
test("con destinatario: regalo al destinatario y confirmacion a quien compra", () => {
  assert.deepEqual(giftCardEmailPlan("rosa@x.es", "compra@x.es"), [
    { to: "rosa@x.es", kind: "recipient" },
    { to: "compra@x.es", kind: "buyer_sent" },
  ])
})
test("si se la regala a su propio correo no recibe dos", () => {
  assert.deepEqual(giftCardEmailPlan("Compra@x.es ", "compra@x.es"), [{ to: "Compra@x.es", kind: "recipient" }])
})

test("el correo de quien compra no dice que alguien ha pensado en ti", () => {
  const t = giftCardBuyerTemplate()
  assert.match(t, /Tu tarjeta regalo está lista/)
  assert.doesNotMatch(t, /ha pensado en ti|Alguien quiere que disfrutes|Canjear mi regalo|nombre_comprador/)
  assert.match(t, /\{\{texto_intro\}\}/)
  assert.match(t, /\{\{codigo_gift_card\}\}/)
})
test("el diseño de quien recibe el regalo conserva sus textos", () => {
  assert.match(GIFT_CARD_RECIPIENT_HTML, /Alguien quiere que disfrutes del lujo/)
  assert.match(GIFT_CARD_RECIPIENT_HTML, /ha pensado en ti/)
  assert.match(GIFT_CARD_RECIPIENT_HTML, /Canjear mi regalo/)
})

const EN_PROMO = new Date("2026-12-14T12:00:00+01:00")

test("Navidad: la tarjeta conserva su valor y se cobra un 20 % menos", () => {
  assert.deepEqual(giftCardPrice(10000, EN_PROMO), { chargeCents: 8000, discountCents: 2000, percent: 20, promoId: "navidad2026" })
  assert.equal(giftCardPrice(2500, EN_PROMO).chargeCents, 2000)
  assert.equal(giftCardPrice(5900, EN_PROMO).chargeCents, 4720)
  assert.equal(giftCardPrice(27900, EN_PROMO).chargeCents, 22320)
})
test("la promocion sigue en Navidad y vale todo el dia de Reyes (hora de Madrid)", () => {
  assert.equal(giftCardPrice(10000, new Date("2026-12-25T10:00:00+01:00")).chargeCents, 8000)
  assert.equal(giftCardPrice(10000, new Date("2027-01-05T12:00:00+01:00")).chargeCents, 8000)
  assert.equal(giftCardPrice(10000, new Date("2027-01-06T23:59:59+01:00")).chargeCents, 8000)
})
test("desde el 7 de enero se cobra el valor completo", () => {
  assert.deepEqual(giftCardPrice(10000, new Date("2027-01-07T00:00:00+01:00")), { chargeCents: 10000, discountCents: 0, percent: 0, promoId: null })
})
test("solo se venden tarjetas de 25 a 500 euros", () => {
  assert.equal(isValidGiftCardAmount(2500), true)
  assert.equal(isValidGiftCardAmount(50000), true)
  assert.equal(isValidGiftCardAmount(2499), false)
  assert.equal(isValidGiftCardAmount(50001), false)
  assert.equal(isValidGiftCardAmount(Number.NaN), false)
})
