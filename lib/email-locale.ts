/**
 * Pasa al inglés un correo ya montado cuando su destinataria usa la web en inglés.
 * Las frases viven en lib/email-dictionary-en.ts y lib/email-dictionary-en-marketing.ts.
 */
import { createClient } from "@supabase/supabase-js"
import { htmlToText, resolveEmailLocale, type LocaleLookups, type LocaleRequest } from "@/lib/email-locale-core"
import { translateEmailHtml, translateEmailText } from "@/lib/email-i18n"
import { EMAIL_EN } from "@/lib/email-dictionary-en"
import { MARKETING_EN } from "@/lib/email-dictionary-en-marketing"

const DICTIONARY = { ...MARKETING_EN, ...EMAIL_EN }

const exact = (email: string) => email.replace(/[\\%_]/g, "\\$&") // ilike sin comodines: solo ignora mayúsculas

function lookups(): LocaleLookups {
  const internal = [process.env.ADMIN_EMAIL, process.env.NEXT_PUBLIC_ADMIN_EMAIL, process.env.LOGISTICS_EMAIL].filter((item): item is string => !!item)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { internal, member: async () => null, subscriber: async () => null }
  const db = createClient(url, key, { auth: { persistSession: false } })

  return {
    internal,
    member: async (email) => {
      const { data: profile } = await db.from("profiles").select("id").ilike("email", exact(email)).limit(1).maybeSingle()
      if (!profile) return null
      const { data } = await db.auth.admin.getUserById(profile.id)
      return data.user?.user_metadata?.semzo_locale
    },
    subscriber: async (email) => {
      const { data } = await db.from("newsletter_subscriptions").select("preferences").ilike("email", exact(email)).limit(1).maybeSingle()
      return data?.preferences?.locale
    },
  }
}

export async function localizeEmail<T extends { subject: string; html: string; text?: string }>(
  content: T,
  request: LocaleRequest,
): Promise<T> {
  try {
    if ((await resolveEmailLocale(request, lookups())) !== "en") return content
    const subject = translateEmailText(content.subject, DICTIONARY)
    const html = translateEmailHtml(content.html, DICTIONARY)
    const text = content.text === undefined ? undefined : content.text === content.subject ? subject : htmlToText(html)
    return { ...content, subject, html, ...(text === undefined ? {} : { text }) }
  } catch (error) {
    console.error("[email-locale] No se pudo traducir el correo; sale en español:", error)
    return content
  }
}
