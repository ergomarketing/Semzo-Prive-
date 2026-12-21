// Textos en dos idiomas escritos en el mismo sitio: tr("Guardar", "Save").
// El idioma vive aquí (y no en cada componente) para que las funciones asíncronas
// creadas antes de cambiar de idioma lean el actual. En el servidor es siempre "es".
let current: "es" | "en" = "es"

export function setTrLocale(locale: "es" | "en") {
  current = locale
}

export function tr(es: string, en: string): string {
  return current === "en" ? en : es
}

export function dateLocale(): string {
  return current === "en" ? "en-GB" : "es-ES"
}
