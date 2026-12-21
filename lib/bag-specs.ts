/**
 * Material y medidas de un bolso. Si las columnas estan vacias se leen de la
 * propia descripcion ("Material: ...", "Dimensiones aproximadas: ..."). Si no
 * hay dato en ningun sitio devuelve undefined: la ficha oculta la fila en vez
 * de mostrar un texto de relleno.
 */
export function bagSpecs(bag: { material?: string | null; dimensions?: string | null; description?: string | null }) {
  const text = bag.description || ""
  const fromText = (label: string) => text.match(new RegExp(`^[ \\t]*(?:${label})[ \\t]*:[ \\t]*(.+?)[ \\t.]*\\r?$`, "im"))?.[1]
  const capitalize = (v?: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : undefined)

  return {
    material: capitalize(bag.material?.trim() || fromText("Material(?:es)?")),
    dimensions: capitalize(bag.dimensions?.trim() || fromText("(?:Approximate[ \\t]+)?(?:Dimensiones|Medidas|Dimensions)(?:[ \\t]+aproximadas)?")),
  }
}
