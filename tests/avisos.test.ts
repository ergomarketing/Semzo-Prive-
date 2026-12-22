import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { correoBolsoDisponible, correoVerificacion, pendientesDeRecordar } from "../lib/avisos.ts"
import { renderBrandEmail } from "../app/lib/email-layout.ts"
import { emailSegments, translateEmailText } from "../lib/email-i18n.ts"
import { EMAIL_EN } from "../lib/email-dictionary-en.ts"
import { MARKETING_EN } from "../lib/email-dictionary-en-marketing.ts"

const sources = ["app", "lib"].flatMap((root) =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => ({ file: join(root, file), source: readFileSync(join(root, file), "utf8") })),
)

test("el servidor no se llama a sí mismo para enviar: esa ruta exige sesión de admin y lo rechaza", () => {
  const callers = sources.filter(({ source }) => /\}\/api\/admin\/send-email/.test(source)).map((s) => s.file)
  assert.deepEqual(callers, [])
})

test("apuntarse a la lista de espera solo guarda columnas que existen y siempre el correo", () => {
  const columns = ["id", "user_id", "bag_id", "email", "notified", "created_at", "notified_at"]
  const inserts = sources.flatMap(({ file, source }) =>
    [...source.matchAll(/from\("waitlist"\)\s*\.insert\(\{([^}]*)\}/g)].map((m) => ({
      file,
      keys: [...m[1].matchAll(/^\s*(\w+)\s*[:,]/gm)].map((k) => k[1]),
    })),
  )
  assert.ok(inserts.length >= 2)
  for (const { file, keys } of inserts) {
    assert.deepEqual(keys.filter((key) => !columns.includes(key)), [], file)
    assert.ok(keys.includes("email"), `${file} no guarda el correo`)
  }
})

const spanishLeft = (subject: string, html: string) => {
  const dictionary = { ...MARKETING_EN, ...EMAIL_EN }
  return [subject, ...emailSegments(html)].filter(
    (segment) => translateEmailText(segment, dictionary) === segment && !/SEMZO|Semzo|semzoprive|Ricardo Soriano|^Ana|^<a>\S+@/i.test(segment),
  )
}

test("el aviso de bolso disponible enlaza al bolso y sale entero en inglés", () => {
  const url = "https://semzoprive.com/catalog/gucci-jackie"
  const mail = correoBolsoDisponible("Gucci Jackie", url)
  const html = renderBrandEmail(mail.email)
  assert.ok(html.includes(url) && mail.text.includes(url))
  assert.deepEqual(spanishLeft(mail.subject, html), [])
})

test("el recordatorio de verificación sale entero en inglés y no amenaza con limitar nada", () => {
  const mail = correoVerificacion("Ana", "https://semzoprive.com/dashboard")
  const html = renderBrandEmail(mail.email)
  assert.ok(!/limitad/i.test(html + mail.text))
  assert.deepEqual(spanishLeft(mail.subject, html), [])
})

test("un nombre con símbolos no rompe el correo", () => {
  assert.ok(!renderBrandEmail(correoVerificacion("<b>x", "https://semzoprive.com").email).includes("<b>x"))
})

test("se recuerda a quien lleva más de 72 horas pendiente, una sola vez por persona", () => {
  const now = new Date("2026-12-21T12:00:00Z")
  const row = (user_id: string, created_at: string) => ({ user_id, created_at })
  assert.deepEqual(
    pendientesDeRecordar(
      [row("vieja", "2026-12-10T00:00:00Z"), row("vieja", "2026-12-11T00:00:00Z"), row("reciente", "2026-12-20T00:00:00Z")],
      now,
    ),
    ["vieja"],
  )
})
