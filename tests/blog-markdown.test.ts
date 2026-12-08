import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore - node ejecuta el .ts directamente
import { parseMarkdownPost } from "../lib/blog-markdown.ts"

const now = new Date("2026-12-08T12:00:00")
const file = (date: string) =>
  `---\r\ntitle: "Título: con dos puntos"\r\ndate: "${date}"\r\nauthor: "Ana"\r\nexcerpt: "Resumen."\r\nimage: "/a.jpg"\r\nslug: "mi-slug"\r\n---\r\n\r\nTexto.`

test("lee los datos de la cabecera del archivo", () => {
  const p = parseMarkdownPost(file(""), now)!
  assert.equal(p.title, "Título: con dos puntos")
  assert.equal(p.slug, "mi-slug")
  assert.equal(p.author, "Ana")
  assert.equal(p.excerpt, "Resumen.")
  assert.equal(p.image_url, "/a.jpg")
  assert.equal(p.content, "Texto.")
  assert.equal(p.created_at, undefined)
})

test("una fecha futura programa el articulo a las 9 de ese dia", () => {
  assert.equal(parseMarkdownPost(file("2026-12-15"), now)!.created_at, new Date("2026-12-15T09:00").toISOString())
})

test("con la fecha de hoy se publica ya, y una fecha pasada se respeta", () => {
  assert.equal(parseMarkdownPost(file("2026-12-08"), now)!.created_at, undefined)
  assert.equal(parseMarkdownPost(file("2026-11-01"), now)!.created_at, new Date("2026-11-01T09:00").toISOString())
})

test("sin cabecera usa el primer titulo del texto", () => {
  const p = parseMarkdownPost("# Mi artículo\n\nTexto.", now)!
  assert.equal(p.title, "Mi artículo")
  assert.equal(p.slug, "")
  assert.match(p.content, /Texto\./)
})

test("sin titulo o sin texto no vale", () => {
  assert.equal(parseMarkdownPost("Solo texto", now), null)
  assert.equal(parseMarkdownPost('---\ntitle: "X"\n---\n\n', now), null)
})
