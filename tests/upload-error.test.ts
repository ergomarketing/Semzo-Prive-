import { test } from "node:test"
import assert from "node:assert/strict"
import { describeUploadError } from "../lib/upload-error.ts"

test("sesión caducada", () => {
  assert.match(describeUploadError(401), /sesión ha caducado/)
})

test("foto demasiado grande", () => {
  assert.match(describeUploadError(413), /4,5 MB/)
})

test("fallo del servidor: enseña el motivo y el código", () => {
  assert.equal(describeUploadError(500, "Store suspended"), "No se pudo subir la imagen (error 500): Store suspended")
  assert.equal(describeUploadError(502), "No se pudo subir la imagen (error 502).")
})
