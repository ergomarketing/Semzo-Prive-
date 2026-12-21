import { test } from "node:test"
import assert from "node:assert/strict"
import { bagSpecs } from "../lib/bag-specs.ts"

test("lee material y medidas de una descripción en inglés", () => {
  const description = "A compact bag.\nMaterial: leather.\nApproximate dimensions: 21 x 15 x 8 cm"
  assert.deepEqual(bagSpecs({ description }), { material: "Leather", dimensions: "21 x 15 x 8 cm" })
})
