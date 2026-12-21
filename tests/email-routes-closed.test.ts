import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const routes = readdirSync("app/api", { recursive: true, encoding: "utf8" })
  .filter((file) => /(^|\/)route\.tsx?$/.test(file))
  .map((file) => join("app/api", file))

test("ninguna ruta envía a quien diga el que llama sin exigir sesión de administración", () => {
  const open = routes.filter((file) => {
    const source = readFileSync(file, "utf8")
    const sends = /api\.resend\.com|emails\.send\(|sendWithResend\(/.test(source)
    const callerChoosesRecipient = /const \{[^}]*\bto\b[^}]*\}\s*=\s*await \w+\.json\(\)|\bto = data\.to\b/.test(source)
    return sends && callerChoosesRecipient && !source.includes("requireAdminAuth")
  })
  assert.deepEqual(open, [])
})
