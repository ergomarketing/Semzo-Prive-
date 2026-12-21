// Colores que se escriben en el panel, con su nombre en inglés.
const ENGLISH: Record<string, string> = {
  amarillo: "Yellow",
  azul: "Blue",
  beige: "Beige",
  blanco: "White",
  burdeos: "Burgundy",
  camel: "Camel",
  cereza: "Cherry",
  champan: "Champagne",
  dorado: "Gold",
  fucsia: "Fuchsia",
  gris: "Grey",
  magenta: "Magenta",
  marfil: "Ivory",
  marron: "Brown",
  menta: "Mint",
  morado: "Purple",
  naranja: "Orange",
  negro: "Black",
  plateado: "Silver",
  rojo: "Red",
  rosa: "Pink",
  verde: "Green",
}

export function colorLabel(color: string, locale: string): string {
  if (locale !== "en") return color
  const key = color.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  return ENGLISH[key] ?? color
}
