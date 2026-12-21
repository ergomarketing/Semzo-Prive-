import { test } from "node:test"
import assert from "node:assert/strict"
import { resolveEmailLocale, htmlToText, localeFromCookie, type LocaleLookups } from "../lib/email-locale-core.ts"

const lookups = (members: Record<string, string> = {}, subscribers: Record<string, string> = {}): LocaleLookups => ({
  internal: ["gestion@example.com"],
  member: async (email) => members[email],
  subscriber: async (email) => subscribers[email],
})

test("los avisos internos salen siempre en español", async () => {
  const data = lookups({ "mailbox@semzoprive.com": "en", "gestion@example.com": "en" })
  assert.equal(await resolveEmailLocale({ to: "mailbox@semzoprive.com" }, data), "es")
  assert.equal(await resolveEmailLocale({ to: "Gestion@Example.com", locale: "en" }, data), "es")
})

test("el idioma indicado al enviar manda sobre el guardado", async () => {
  assert.equal(await resolveEmailLocale({ to: "ana@x.com", locale: "en" }, lookups({ "ana@x.com": "es" })), "en")
})

test("usa el idioma de la cuenta de la socia, sin distinguir mayúsculas", async () => {
  assert.equal(await resolveEmailLocale({ to: " Ana@X.com " }, lookups({ "ana@x.com": "en" })), "en")
})

test("sin cuenta, usa el de la lista de contactos", async () => {
  assert.equal(await resolveEmailLocale({ to: "ana@x.com" }, lookups({}, { "ana@x.com": "en" })), "en")
})

test("quien recibe una gift card sin idioma guardado la recibe en el de quien la compra", async () => {
  const data = lookups({ "compra@x.com": "en" })
  assert.equal(await resolveEmailLocale({ to: "regalo@x.com", fallbackEmail: "compra@x.com" }, data), "en")
})

test("un idioma propio guardado no se sustituye por el de quien compra", async () => {
  const data = lookups({ "compra@x.com": "en", "regalo@x.com": "es" })
  assert.equal(await resolveEmailLocale({ to: "regalo@x.com", fallbackEmail: "compra@x.com" }, data), "es")
})

test("si la consulta falla, el correo sale en español", async () => {
  const broken: LocaleLookups = {
    internal: [],
    member: async () => {
      throw new Error("sin conexión")
    },
    subscriber: async () => "en",
  }
  assert.equal(await resolveEmailLocale({ to: "ana@x.com" }, broken), "es")
})

test("la versión en texto conserva los enlaces", () => {
  const html = '<html><head><style>p{}</style></head><body><p>Hi Ana,</p><p><a href="https://x.com/a?b=1&amp;c=2">Confirm my account</a></p></body></html>'
  assert.equal(htmlToText(html), "Hi Ana,\nConfirm my account: https://x.com/a?b=1&c=2")
})

test("lee el idioma elegido en la web desde las cookies", () => {
  assert.equal(localeFromCookie("a=1; semzo_locale=en; b=2"), "en")
  assert.equal(localeFromCookie("semzo_locale=es"), "es")
  assert.equal(localeFromCookie("otro_semzo_locale=en"), undefined)
  assert.equal(localeFromCookie("semzo_locale=fr"), undefined)
  assert.equal(localeFromCookie(null), undefined)
})
