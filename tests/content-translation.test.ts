import { test } from "node:test"
import assert from "node:assert/strict"
import { textKey, translated } from "../lib/content-translation.ts"

const es = "Bolso bucket en cuero verde.\r\nMaterial: piel"
const entry = { src: textKey(es), en: "Green leather bucket bag.\nMaterial: leather" }

test("traducción al día: devuelve el inglés", () => {
  assert.equal(translated(entry, es), entry.en)
})

test("saltos de línea y espacios sobrantes no invalidan la traducción", () => {
  assert.equal(translated(entry, "Bolso bucket en cuero verde. \nMaterial: piel  "), entry.en)
})

test("si cambia el texto en español, no se enseña la traducción antigua", () => {
  assert.equal(translated(entry, "Bolso bucket en cuero rojo.\nMaterial: piel"), null)
})

test("sin traducción o sin texto: null, nunca español", () => {
  assert.equal(translated(undefined, es), null)
  assert.equal(translated(entry, null), null)
})
