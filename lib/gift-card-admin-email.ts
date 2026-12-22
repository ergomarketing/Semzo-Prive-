import { EmailServiceProduction, buildGiftCardRecipientEmail } from "@/app/lib/email-service-production"
import { logEmail } from "@/lib/email-logger"
import { giftCardMessageForEmail, isValidRecipientEmail } from "@/lib/gift-card-message"

export type GiftCardSendResult = { ok: true; to: string } | { ok: false; error: string }

/** Envía al destinatario el correo de la Gift Card (el mismo diseño que la compra en la web), firmado por la marca. */
export async function sendGiftCardEmail(supabase: any, giftCardId: string): Promise<GiftCardSendResult> {
  const { data: card, error } = await supabase
    .from("gift_cards")
    .select("id, code, amount, status, recipient_email, recipient_name, personal_message, expires_at")
    .eq("id", giftCardId)
    .single()

  if (error || !card) return { ok: false, error: "No se encontró la gift card" }
  if (card.status !== "active") return { ok: false, error: "La gift card no está activa" }
  if (!isValidRecipientEmail(card.recipient_email)) {
    return { ok: false, error: "El correo del destinatario falta o está mal escrito" }
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com"
  const to = card.recipient_email.trim()
  const email = buildGiftCardRecipientEmail({
    recipientName: card.recipient_name,
    amountEuros: (card.amount / 100).toFixed(0),
    code: card.code,
    personalMessage: giftCardMessageForEmail(card.personal_message),
    expiresAt: card.expires_at,
    redeemUrl: `${siteUrl}/membresias`,
    fromBrand: true,
  })

  let sent = false
  try {
    sent = !!(await EmailServiceProduction.getInstance().sendWithResend({ to, subject: email.subject, html: email.html }))
  } catch (err) {
    console.error("[gift-card-admin] Error enviando el correo:", err)
  }

  await logEmail({
    recipientEmail: to,
    recipientName: card.recipient_name || null,
    subject: email.subject,
    emailType: "gift_card_recipient",
    status: sent ? "sent" : "failed",
    metadata: { code: card.code, origin: "admin" },
  })

  return sent ? { ok: true, to } : { ok: false, error: "El correo no se pudo enviar" }
}
