/**
 * Traduce un correo ya montado: cada bloque de texto del HTML se busca en un diccionario.
 * Las claves pueden llevar huecos {{dato}}, que se conservan en la traducción.
 * Lo que no está en el diccionario se queda como está.
 */
export type EmailDict = Record<string, string>

// Etiquetas que separan bloques. strong, br, em, span y a quedan DENTRO del bloque para traducir frases enteras.
const BLOCK =
  /(<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<\/?(?:!DOCTYPE|html|head|meta|link|title|body|table|thead|tbody|tr|td|th|div|p|h[1-6]|ul|ol|li|center|img|hr)\b[^>]*>)/i

const normalize = (s: string) => s.replace(/\s+/g, " ").trim()
const isText = (chunk: string) => /\p{L}{2}/u.test(chunk.replace(/<[^>]*>/g, "").replace(/&\w+;/g, ""))

// Las claves del diccionario no llevan atributos: "<a href=...>ver</a>" se busca como "<a>ver</a>".
const INLINE = /<(a|span|strong|em|b|i|br)\b[^>]*?\/?>/gi
const bare = (s: string) => normalize(s).replace(INLINE, "<$1>")
// Un bloque que es entero un enlace o una negrita se busca por su texto de dentro.
const WRAPPED = /^(<(a|span|strong|em)\b[^>]*>)(\s*)((?:(?!<\/\2>)[\s\S])*?)(\s*)(<\/\2>)$/i
const keyOf = (s: string) => {
  const m = WRAPPED.exec(normalize(s))
  return bare(m ? m[4] : s)
}

export function emailSegments(html: string): string[] {
  return html
    .split(new RegExp(BLOCK.source, "gi"))
    .filter((chunk, i) => i % 2 === 0 && isText(chunk))
    .map(keyOf)
}

const WEEKDAYS: Record<string, string> = {
  lunes: "Monday", martes: "Tuesday", "miércoles": "Wednesday", jueves: "Thursday", viernes: "Friday", "sábado": "Saturday", domingo: "Sunday",
}

const MONTHS: Record<string, string> = {
  enero: "January", febrero: "February", marzo: "March", abril: "April", mayo: "May", junio: "June",
  julio: "July", agosto: "August", septiembre: "September", octubre: "October", noviembre: "November", diciembre: "December",
}

function translateDates(value: string): string {
  return value
    .replace(/(lunes|martes|miércoles|jueves|viernes|sábado|domingo)(?=, \d{1,2} de )/gi, (day) => WEEKDAYS[day.toLowerCase()])
    .replace(
      /\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de (\d{4}))?/gi,
      (_m, day: string, month: string, year?: string) => `${day} ${MONTHS[month.toLowerCase()]}${year ? ` ${year}` : ""}`,
    )
}

// Primero la frase entera (sus huecos pasan por aquí); las fechas sueltas, solo si no hay frase.
function translateValue(value: string, dict: EmailDict, compiled: Compiled[]): string {
  return lookup(value, dict, compiled) ?? translateDates(value)
}

type Compiled = { pattern: RegExp; names: string[]; english: string }
const cache = new WeakMap<EmailDict, Compiled[]>()

function compile(dict: EmailDict): Compiled[] {
  let compiled = cache.get(dict)
  if (compiled) return compiled
  compiled = Object.entries(dict)
    .filter(([es]) => es.includes("{{"))
    .map(([es, english]) => {
      const names: string[] = []
      const source = bare(es)
        .split(/\{\{(\w+)\}\}/)
        .map((part, i) => {
          if (i % 2 === 0) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          names.push(part)
          return "([\\s\\S]*?)"
        })
        .join("")
      return { pattern: new RegExp(`^${source}$`), names, english }
    })
  // Las claves con más texto fijo primero, para que "{{x}}" no se coma a las concretas.
  compiled.sort((a, b) => b.pattern.source.length - a.pattern.source.length)
  cache.set(dict, compiled)
  return compiled
}

function match(key: string, dict: EmailDict, compiled: Compiled[]): string | undefined {
  if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key]
  for (const { pattern, names, english } of compiled) {
    const found = pattern.exec(key)
    if (!found) continue
    return english.replace(/\{\{(\w+)\}\}/g, (hole, name: string) => {
      const i = names.indexOf(name)
      return i < 0 ? hole : translateValue(found[i + 1], dict, compiled)
    })
  }
  return undefined
}

/** Devuelve los atributos originales a las etiquetas de la traducción, por orden de aparición. */
function restore(english: string, original: string): string {
  const tags = new Map<string, string[]>()
  for (const [tag, name] of original.matchAll(INLINE)) {
    const list = tags.get(name.toLowerCase()) ?? []
    tags.set(name.toLowerCase(), [...list, tag])
  }
  return english.replace(INLINE, (tag, name: string) => tags.get(name.toLowerCase())?.shift() ?? tag)
}

function lookup(segment: string, dict: EmailDict, compiled: Compiled[]): string | undefined {
  const whole = normalize(segment)
  const direct = match(bare(whole), dict, compiled)
  if (direct !== undefined) return restore(direct, whole)
  const wrapped = WRAPPED.exec(whole)
  if (!wrapped) return undefined
  const [, open, , lead, inner, trail, close] = wrapped
  const translated = lookup(inner, dict, compiled)
  return translated === undefined ? undefined : open + lead + translated + trail + close
}

export function translateEmailText(text: string, dict: EmailDict): string {
  return translateValue(text, dict, compile(dict))
}

export function translateEmailHtml(html: string, dict: EmailDict): string {
  const compiled = compile(dict)
  const parts = html.split(new RegExp(BLOCK.source, "gi"))
  return parts
    .map((chunk, i) => {
      if (i % 2 === 1) return /^<html\b/i.test(chunk) ? chunk.replace(/lang=(["'])es\1/i, "lang=$1en$1") : chunk
      if (!isText(chunk)) return chunk
      const translated = translateValue(normalize(chunk), dict, compiled)
      if (translated === normalize(chunk)) return chunk
      const lead = /^\s*/.exec(chunk)![0]
      const trail = /\s*$/.exec(chunk)![0]
      return lead + translated + trail
    })
    .join("")
}
