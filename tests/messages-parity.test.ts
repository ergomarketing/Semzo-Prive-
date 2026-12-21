import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const load = (lang: string) => JSON.parse(readFileSync(new URL(`../messages/${lang}.json`, import.meta.url), "utf8"))
const keys = (obj: Record<string, unknown>, prefix = ""): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [prefix + k],
  )

test("es.json y en.json tienen las mismas claves", () => {
  assert.deepEqual(keys(load("en")).sort(), keys(load("es")).sort())
})
