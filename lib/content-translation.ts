/**
 * Traducciones al inglés de textos que se escriben en español en el panel
 * (descripciones de bolsos y reseñas). Cada traducción guarda la huella del
 * texto del que salió: si el español cambia, la traducción deja de usarse y en
 * inglés el texto se oculta, para no enseñar algo antiguo ni mezclar idiomas.
 */
export type ContentTranslation = { src: string; en: string }

/** Huella corta (FNV-1a) de un texto, ignorando saltos de línea y espacios sobrantes. */
export function textKey(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim()
  let hash = 0x811c9dc5
  for (let i = 0; i < normalized.length; i++) {
    hash = Math.imul(hash ^ normalized.charCodeAt(i), 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, "0")
}

export function translated(entry: ContentTranslation | undefined, spanish: string | null | undefined): string | null {
  if (!entry || !spanish) return null
  return entry.src === textKey(spanish) ? entry.en : null
}
