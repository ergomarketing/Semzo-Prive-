/** Paginas de marca publicadas en /catalog/marca/<slug>. De momento solo la de prueba. */
export const BRAND_PAGES: Record<string, string> = {
  chanel: "Chanel",
}

export function brandPagePath(brand?: string | null): string | null {
  const key = (brand || "").trim().toLowerCase()
  return BRAND_PAGES[key] ? `/catalog/marca/${key}` : null
}
