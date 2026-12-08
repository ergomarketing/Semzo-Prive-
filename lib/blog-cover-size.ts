import { readImageSize, type ImageSize } from "@/lib/blog-cover"

// Medidas de una portada (para saber si es horizontal o vertical): solo se lee la cabecera de la foto.
const coverSizes = new Map<string, ImageSize>()

export async function getCoverSize(imageUrl?: string | null): Promise<ImageSize | null> {
  if (!imageUrl) return null
  const url = imageUrl.startsWith("/") ? `https://semzoprive.com${imageUrl}` : imageUrl
  const cached = coverSizes.get(url)
  if (cached) return cached
  try {
    const response = await fetch(url, {
      headers: { Range: "bytes=0-262143" },
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return null
    const size = readImageSize(new Uint8Array(await response.arrayBuffer()))
    if (size) coverSizes.set(url, size)
    return size
  } catch {
    return null // sin medidas se usa la version que nunca recorta
  }
}
