import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore - node ejecuta el .ts directamente
import { cleanArticle, splitTables } from "../lib/blog-content.ts"

test("quita el titulo con # del principio (ya sale en la portada)", () => {
  assert.equal(cleanArticle("# Coco Chanel\n\nHay diseñadores.", "Coco Chanel"), "Hay diseñadores.")
})

test("quita el titulo con # aunque la redaccion cambie un poco", () => {
  assert.equal(cleanArticle("\n# El Lujo que ya no se Estrena\n\nTexto.", "Otro titulo distinto"), "Texto.")
})

test("quita el titulo escrito como texto normal, con o sin punto final", () => {
  assert.equal(cleanArticle("Christian Dior: el arquitecto\n\nHay creadores.", "Christian Dior: el arquitecto."), "Hay creadores.")
})

test("quita un # pegado a la palabra", () => {
  assert.equal(cleanArticle("#Mejores bolsos para boda\nElegir el bolso.", "Bolsos para Boda"), "Elegir el bolso.")
})

test("quita la firma de la revista y la linea que le sigue", () => {
  assert.equal(
    cleanArticle("# Poseer Menos\n\n*Luxury Intelligence — SEMZO Privé Magazine*\n\n---\n\nHubo un tiempo.", "Poseer Menos"),
    "Hubo un tiempo.",
  )
})

test("quita un ## que repite el titulo y su ### de apoyo se conserva", () => {
  assert.equal(
    cleanArticle("## El bolso adecuado no depende de la ocasión  \n### Depende de ti\n\nTexto.", "El Bolso Perfecto no Depende de la Ocasión — Depende de Ti"),
    "### Depende de ti\n\nTexto.",
  )
})

test("conserva un primer apartado que no repite el titulo", () => {
  const c = "## En este artículo\n\nTexto."
  assert.equal(cleanArticle(c, "Matthieu Blazy y Chanel"), c)
})

test("conserva un primer parrafo normal", () => {
  const c = "No todos los bolsos se convierten en iconos.\n\nMás texto."
  assert.equal(cleanArticle(c, "La Anatomía de un Icono"), c)
})

test("separa las tablas del resto del texto", () => {
  assert.deepEqual(splitTables("Antes.\n\n| Bolso | Símbolo |\n|---|:--:|\n| **Chanel** | Cierre |\n\nDespués."), [
    { type: "text", text: "Antes.\n" },
    { type: "table", head: ["Bolso", "Símbolo"], rows: [["**Chanel**", "Cierre"]] },
    { type: "text", text: "\nDespués." },
  ])
})

test("sin tablas devuelve el texto tal cual", () => {
  assert.deepEqual(splitTables("Uno | dos.\n\nTres."), [{ type: "text", text: "Uno | dos.\n\nTres." }])
})

test("entiende la tabla sin linea de guiones y con lineas en blanco (como esta publicada)", () => {
  assert.deepEqual(splitTables("| Bolso | Símbolo |\n\n\n| Chanel | Cierre |\n\n| Gucci | Jackie |\n\nNinguno."), [
    { type: "table", head: ["Bolso", "Símbolo"], rows: [["Chanel", "Cierre"], ["Gucci", "Jackie"]] },
    { type: "text", text: "\nNinguno." },
  ])
})
