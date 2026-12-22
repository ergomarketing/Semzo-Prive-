import { EmailServiceProduction } from "@/app/lib/email-service-production"
import { renderBrandEmail } from "@/app/lib/email-layout"
import { logEmail } from "@/lib/email-logger"
import { correoBolsoDisponible, type Aviso } from "@/lib/avisos"

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com"

/** Envía un aviso desde el servidor (en el idioma de la socia) y lo apunta en Email Logs. */
export async function enviarAviso(to: string, aviso: Aviso, emailType: string): Promise<boolean> {
  const sent = await EmailServiceProduction.getInstance().sendWithResend({
    to,
    subject: aviso.subject,
    html: renderBrandEmail(aviso.email),
    text: aviso.text,
  })
  await logEmail({ recipientEmail: to, subject: aviso.subject, emailType, status: sent ? "sent" : "failed" })
  return sent
}

/** Avisa a quien está en la lista de espera y lo marca como avisado solo si el correo salió. */
export async function avisarListaDeEspera(supabase: any, entryId: string): Promise<boolean> {
  const { data: entry, error } = await supabase
    .from("waitlist")
    .select("id, email, bags(id, name, brand, slug)")
    .eq("id", entryId)
    .single()

  if (error || !entry?.email || !entry.bags) {
    console.error("[lista-espera] No se puede avisar:", entryId, error?.message || "sin correo o sin bolso")
    return false
  }

  const { id, name, brand, slug } = entry.bags
  const sent = await enviarAviso(
    entry.email,
    correoBolsoDisponible(`${brand} ${name}`, `${SITE}/catalog/${slug || id}`),
    "lista_espera",
  )
  if (!sent) return false

  const { error: updateError } = await supabase
    .from("waitlist")
    .update({ notified: true, notified_at: new Date().toISOString() })
    .eq("id", entry.id)
  if (updateError) console.error("[lista-espera] Avisada pero sin marcar:", entry.id, updateError.message)
  return true
}
