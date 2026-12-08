/**
 * Limpia el texto de un articulo antes de mostrarlo: la portada ya lleva el titulo, asi que se
 * quita el que viene repetido al principio. Sin imports, para poder probarlo con node.
 */
const words = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? []

// Un "##" cuenta como titulo repetido si comparte casi todas sus palabras con el.
function repeats(heading: string, title: string) {
  const mine = words(heading)
  const theirs = new Set(words(title))
  return mine.length > 0 && mine.filter((w) => theirs.has(w)).length / mine.length >= 0.6
}

export function cleanArticle(content: string, title: string): string {
  const lines = (content || "").split("\n")
  const skipBlank = () => {
    while (lines.length && !lines[0].trim()) lines.shift()
  }

  skipBlank()
  const first = lines[0]?.trim() ?? ""
  const isMainHeading = /^#(?!#)/.test(first)
  const isRepeatedSubheading = /^##(?!#)/.test(first) && repeats(first, title)
  const isPlainTitle = !first.startsWith("#") && words(first).join(" ") === words(title).join(" ")
  if (first && (isMainHeading || isRepeatedSubheading || isPlainTitle)) lines.shift()

  skipBlank()
  if (/^\*?Luxury Intelligence\b/i.test(lines[0]?.trim() ?? "")) {
    lines.shift()
    skipBlank()
    if (/^-{3,}$/.test(lines[0]?.trim() ?? "")) lines.shift()
    skipBlank()
  }

  return lines.join("\n")
}

export type ArticleBlock = { type: "text"; text: string } | { type: "table"; head: string[]; rows: string[][] }

const isRow = (line = "") => /^\s*\|.*\|\s*$/.test(line)
const isDivider = (line = "") => isRow(line) && /^[\s|:-]+$/.test(line) && line.includes("-")
const cells = (line: string) =>
  line
    .trim()
    .slice(1, -1)
    .split("|")
    .map((c) => c.trim())

/** El lector de markdown no entiende tablas: se separan para pintarlas aparte. */
export function splitTables(content: string): ArticleBlock[] {
  const lines = content.split("\n")
  const blocks: ArticleBlock[] = []
  let text: string[] = []
  const flush = () => {
    if (text.length) blocks.push({ type: "text", text: text.join("\n") })
    text = []
  }

  // Filas seguidas; en los articulos publicados a veces hay lineas en blanco entre ellas.
  const nextRow = (from: number) => {
    let j = from
    while (j < lines.length && !lines[j].trim()) j++
    return isRow(lines[j]) ? j : -1
  }

  for (let i = 0; i < lines.length; i++) {
    if (isRow(lines[i]) && nextRow(i + 1) !== -1) {
      flush()
      const head = cells(lines[i])
      const rows: string[][] = []
      for (let j = nextRow(i + 1); j !== -1; j = nextRow(j + 1)) {
        if (!isDivider(lines[j])) rows.push(cells(lines[j]))
        i = j
      }
      blocks.push({ type: "table", head, rows })
    } else {
      text.push(lines[i])
    }
  }
  flush()
  return blocks
}
