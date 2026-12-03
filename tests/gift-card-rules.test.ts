// node --experimental-strip-types --test tests/gift-card-rules.test.ts
import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore node --experimental-strip-types necesita la extension .ts
import { giftCardWebhookAction, giftCardEmailPlan } from "../lib/gift-card-rules.ts"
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
