import { test } from "node:test"
import assert from "node:assert/strict"
import { translateEmailHtml, translateEmailText, emailSegments } from "../lib/email-i18n.ts"
import { readFileSync } from "node:fs"
import { EMAIL_EN } from "../lib/email-dictionary-en.ts"
import { MARKETING_EN } from "../lib/email-dictionary-en-marketing.ts"

const DICT = {
  "Hola, {{nombre}}.": "Hello, {{nombre}}.",
  "Tu pago de <strong>{{importe}} €</strong> está confirmado.": "Your payment of <strong>€{{importe}}</strong> is confirmed.",
  "Fecha de renovación": "Renewal date",
  "Membresía {{tier}}": "{{tier}} membership",
}

test("traduce párrafos enteros conservando los datos y las etiquetas internas", () => {
  const html = '<html lang="es"><body><p style="x">Hola, Ana.</p><p>Tu pago de <strong>59,00 €</strong>\n   está confirmado.</p></body></html>'
  assert.equal(
    translateEmailHtml(html, DICT),
    '<html lang="en"><body><p style="x">Hello, Ana.</p><p>Your payment of <strong>€59,00</strong> is confirmed.</p></body></html>',
  )
})

test("los datos capturados también se traducen: fechas, conceptos y método de pago", () => {
  const html = "<table><tr><td>Fecha de renovación</td><td>19 de diciembre de 2026</td><td>Membresía Signature</td><td>Tarjeta</td></tr></table>"
  assert.equal(
    translateEmailHtml(html, { ...DICT, Tarjeta: "Card" }),
    "<table><tr><td>Renewal date</td><td>19 December 2026</td><td>Signature membership</td><td>Card</td></tr></table>",
  )
})

test("no toca estilos ni comentarios, y lo desconocido se queda igual", () => {
  const html = "<style>p{color:red}</style><!-- Hola, x. --><p>Texto nuevo</p>"
  assert.equal(translateEmailHtml(html, DICT), html)
})

test("traduce asuntos", () => {
  assert.equal(translateEmailText("Membresía Privé", DICT), "Privé membership")
})

test("extrae los textos de una plantilla", () => {
  assert.deepEqual(emailSegments("<td><p>Hola, {{nombre}}.</p><a href='#'>Ir</a></td>"), ["Hola, {{nombre}}.", "Ir"])
})

test("los enlaces y negritas conservan sus atributos; la clave del diccionario va sin ellos", () => {
  const dict = { "Tu factura: <a>ver</a>.": "Your invoice: <a>view</a>.", "Seguir mi pedido": "Track my order" }
  const html = '<p>Tu factura: <a href="https://x/1" style="c:1">ver</a>.</p><td><a href="#t" style="s"> Seguir mi pedido </a></td>'
  assert.equal(
    translateEmailHtml(html, dict),
    '<p>Your invoice: <a href="https://x/1" style="c:1">view</a>.</p><td><a href="#t" style="s"> Track my order </a></td>',
  )
})

test("fechas con día de la semana", () => {
  assert.equal(translateEmailText("viernes, 20 de septiembre", {}), "Friday, 20 September")
})

test("una frase con una fecha dentro se traduce entera, no solo la fecha", () => {
  const dict = { "Tienes hasta el <strong>{{fecha}}</strong>.": "You have until <strong>{{fecha}}</strong>." }
  assert.equal(
    translateEmailHtml('<p>Tienes hasta el <strong style="x">3 de enero de 2027</strong>.</p>', dict),
    '<p>You have until <strong style="x">3 January 2027</strong>.</p>',
  )
})

test("el correo de membresía activada sale entero en inglés", () => {
  const route = readFileSync("app/api/memberships/activate/route.ts", "utf8")
  const template = route.slice(route.indexOf("const html = `") + "const html = `".length, route.indexOf("`.trim()"))
  const html = template.replaceAll("${planLabel}", "Signature").replaceAll("${firstName}", "Ana").replaceAll("${siteUrl}", "https://x.com")
  const dictionary = { ...MARKETING_EN, ...EMAIL_EN }
  const spanish = ["Tu membresia Signature ya esta activa", ...emailSegments(html)].filter(
    (segment) => translateEmailText(segment, dictionary) === segment && !/^SEMZO PRIV/.test(segment),
  )
  assert.deepEqual(spanish, [])
})
