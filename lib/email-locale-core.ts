/**
 * En qué idioma sale un correo. Sin imports: las consultas se le pasan desde fuera (lib/email-locale.ts).
 */
export type EmailLocale = "es" | "en"

export interface LocaleLookups {
  /** Direcciones internas además de las @semzoprive.com: sus avisos nunca se traducen. */
  internal: string[]
  /** Idioma guardado en la cuenta de la socia. */
  member: (email: string) => Promise<string | null | undefined>
  /** Idioma guardado al dejar el correo en la web. */
  subscriber: (email: string) => Promise<string | null | undefined>
}

export interface LocaleRequest {
  to: string
  /** Idioma conocido en el momento de enviar (p. ej. el formulario de registro). */
  locale?: string | null
  /** Para regalos: si quien recibe no tiene idioma, se usa el de quien compra. */
  fallbackEmail?: string | null
}

const isLocale = (value: unknown): value is EmailLocale => value === "es" || value === "en"
const clean = (email: string) => email.trim().toLowerCase()

export function isInternalRecipient(email: string, internal: string[]): boolean {
  const address = clean(email)
  return address.endsWith("@semzoprive.com") || internal.some((item) => clean(item) === address)
}

export async function resolveEmailLocale(request: LocaleRequest, lookups: LocaleLookups): Promise<EmailLocale> {
  if (isInternalRecipient(request.to, lookups.internal)) return "es"
  if (isLocale(request.locale)) return request.locale

  const stored = async (email: string) => {
    const member = await lookups.member(email)
    if (isLocale(member)) return member
    const subscriber = await lookups.subscriber(email)
    return isLocale(subscriber) ? subscriber : null
  }

  try {
    const own = await stored(clean(request.to))
    if (own) return own
    if (request.fallbackEmail) return (await stored(clean(request.fallbackEmail))) ?? "es"
  } catch {
    // Nunca se bloquea un envío por no saber el idioma.
  }
  return "es"
}

/** Versión en texto de un correo ya traducido, sin perder los enlaces. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(head|style|script)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, " ")
    .replace(/<a\b[^>]*?href=(["'])(https?:[^"']*)\1[^>]*>([\s\S]*?)<\/a>/gi, (_m, _q, url: string, label: string) => {
      const text = label.replace(/<[^>]*>/g, "").trim()
      return text ? `${text}: ${url}` : " "
    })
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
}

/** Idioma que la visitante eligió en la web (cookie semzo_locale). */
export function localeFromCookie(header: string | null | undefined): EmailLocale | undefined {
  const value = /(?:^|;\s*)semzo_locale=([^;]*)/.exec(header ?? "")?.[1]
  return isLocale(value) ? value : undefined
}
