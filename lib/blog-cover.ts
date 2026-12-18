/**
 * Portada de un articulo del blog: segun la forma de la foto se muestra a todo el ancho o entera
 * (las verticales se recortarian por la cabeza). Sin imports, para poder probarlo con node.
 */
export type ImageSize = { width: number; height: number }
export type CoverLayout = "wide" | "tall" | "framed"

const u16 = (b: Uint8Array, o: number, little = false) => (little ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1])
const u24le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)
const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.slice(o, o + n))

// Orientacion EXIF (5 a 8 = la foto se muestra girada 90 grados).
function exifOrientation(b: Uint8Array, start: number): number {
  if (ascii(b, start, 4) !== "Exif") return 1
  const tiff = start + 6
  const little = ascii(b, tiff, 2) === "II"
  const read32 = (o: number) => (little ? (u16(b, o, true) | (u16(b, o + 2, true) << 16)) >>> 0 : u32(b, o))
  const ifd = tiff + read32(tiff + 4)
  const entries = u16(b, ifd, little)
  for (let i = 0; i < entries; i++) {
    const entry = ifd + 2 + i * 12
    if (u16(b, entry, little) === 0x0112) return u16(b, entry + 8, little)
  }
  return 1
}

/** Ancho y alto tal como se ve la imagen (PNG, JPEG o WebP), leyendo solo su cabecera. */
export function readImageSize(b: Uint8Array): ImageSize | null {
  if (b.length < 12) return null

  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG") return { width: u32(b, 16), height: u32(b, 20) }

  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP" && b.length >= 30) {
    const kind = ascii(b, 12, 4)
    if (kind === "VP8X") return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 }
    if (kind === "VP8 ") return { width: u16(b, 26, true) & 0x3fff, height: u16(b, 28, true) & 0x3fff }
    if (kind === "VP8L") {
      const bits = (u24le(b, 21) | (b[24] << 24)) >>> 0
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
    }
    return null
  }

  if (b[0] === 0xff && b[1] === 0xd8) {
    let o = 2
    let orientation = 1
    while (o + 9 < b.length) {
      if (b[o] !== 0xff) return null
      const marker = b[o + 1]
      if (marker === 0xff) {
        o += 1
        continue
      }
      const length = u16(b, o + 2)
      if (marker === 0xe1) orientation = exifOrientation(b, o + 4)
      // SOF0..SOF15, salvo DHT (C4), JPG (C8) y DAC (CC)
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const height = u16(b, o + 5)
        const width = u16(b, o + 7)
        return orientation >= 5 ? { width: height, height: width } : { width, height }
      }
      o += 2 + length
    }
  }

  return null
}

/**
 * "wide": a todo el ancho con el titulo encima (foto horizontal y grande).
 * "framed": titulo arriba y la foto entera y grande debajo (horizontal o casi cuadrada que no da para pantalla completa).
 * "tall": la foto vertical entera al lado del titulo, sin recortes.
 */
export function coverLayout(size: ImageSize | null): CoverLayout {
  if (!size || !size.height) return "tall"
  const ratio = size.width / size.height
  if (size.width >= 1000 && ratio >= 1.3) return "wide"
  return ratio >= 1 ? "framed" : "tall"
}

/** Frase corta bajo el titulo: la primera del extracto, sin markdown. */
export function coverSubtitle(excerpt: string, max = 140): string {
  const clean = (excerpt || "")
    .replace(/[*_#`>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
  const sentence = clean.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? clean
  if (sentence.length <= max) return sentence
  const cut = sentence.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s.,;:—-]+$/, "")}…`
}
