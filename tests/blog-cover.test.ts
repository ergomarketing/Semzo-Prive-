import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore - node ejecuta el .ts directamente
import { readImageSize, coverLayout, coverSubtitle } from "../lib/blog-cover.ts"

const png = (w: number, h: number) => {
  const b = Buffer.alloc(33)
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  b.writeUInt32BE(13, 8)
  b.write("IHDR", 12, "ascii")
  b.writeUInt32BE(w, 16)
  b.writeUInt32BE(h, 20)
  return new Uint8Array(b)
}

// JPEG minimo: SOI + (EXIF opcional con orientacion) + SOF0
const jpeg = (w: number, h: number, orientation?: number) => {
  const parts: number[] = [0xff, 0xd8]
  if (orientation) {
    const tiff = [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]
    const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]
    parts.push(0xff, 0xe1, 0, body.length + 2, ...body)
  }
  parts.push(0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1)
  return new Uint8Array(parts)
}

test("lee el tamano de un PNG", () => {
  assert.deepEqual(readImageSize(png(1200, 628)), { width: 1200, height: 628 })
})

test("lee el tamano de un JPEG", () => {
  assert.deepEqual(readImageSize(jpeg(736, 924)), { width: 736, height: 924 })
})

test("un JPEG girado por EXIF cuenta como vertical", () => {
  assert.deepEqual(readImageSize(jpeg(4032, 3024, 6)), { width: 3024, height: 4032 })
})

test("datos que no son una imagen devuelven null", () => {
  assert.equal(readImageSize(new Uint8Array([1, 2, 3, 4])), null)
})

test("una foto horizontal y grande ocupa todo el ancho", () => {
  assert.equal(coverLayout({ width: 1200, height: 628 }), "wide")
})

test("una foto vertical no se estira a lo ancho", () => {
  assert.equal(coverLayout({ width: 1024, height: 1536 }), "tall")
})

test("una horizontal pequena no se estira a pantalla completa (se veria borrosa): va entera bajo el titulo", () => {
  assert.equal(coverLayout({ width: 630, height: 500 }), "framed")
  assert.equal(coverLayout({ width: 700, height: 400 }), "framed")
})

test("una foto casi cuadrada y grande tambien va entera bajo el titulo", () => {
  assert.equal(coverLayout({ width: 1200, height: 1000 }), "framed")
})

test("sin tamano conocido se usa la version que nunca recorta", () => {
  assert.equal(coverLayout(null), "tall")
})

test("el subtitulo es el extracto limpio, sin markdown y corto", () => {
  assert.equal(coverSubtitle("    **Elsa** revolucionó la moda.\n\n Desde Dalí.  "), "Elsa revolucionó la moda.")
})

test("un extracto sin punto se corta por palabra entera", () => {
  const largo = "palabra ".repeat(40)
  const r = coverSubtitle(largo)
  assert.ok(r.length <= 141 && r.endsWith("…") && !r.includes("palabr…"))
})

test("sin extracto no hay subtitulo", () => {
  assert.equal(coverSubtitle(""), "")
})
