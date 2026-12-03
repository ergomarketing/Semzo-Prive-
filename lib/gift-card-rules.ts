/**
 * Reglas de las tarjetas regalo. Sin dependencias para poder probarlas solas (tests/gift-card-rules.test.ts).
 */

export type GiftCardWebhookAction = "activate" | "notify_only" | "ignore"

/**
 * Que hacer cuando Stripe confirma (o reintenta) el pago de una tarjeta.
 *  - pending: se activa y se envian los correos.
 *  - active sin correos enviados: un intento anterior activo pero se corto antes de avisar.
 *  - cualquier otra cosa: ya esta hecho; no se toca ni se reenvia.
 */
export function giftCardWebhookAction(status: string, alreadyEmailed: boolean): GiftCardWebhookAction {
  if (status === "pending") return "activate"
  if (status === "active" && !alreadyEmailed) return "notify_only"
  return "ignore"
}

export type GiftCardEmailKind =
  /** A quien recibe el regalo. */
  | "recipient"
  /** A quien compra, sin destinatario: la tarjeta para guardarla o reenviarla. */
  | "buyer"
  /** A quien compra, con destinatario: confirmacion y copia. */
  | "buyer_sent"

export function giftCardEmailPlan(
  recipientEmail: string | null | undefined,
  buyerEmail: string | null | undefined,
): { to: string; kind: GiftCardEmailKind }[] {
  const recipient = (recipientEmail || "").trim()
  const buyer = (buyerEmail || "").trim()
  if (!recipient) return buyer ? [{ to: buyer, kind: "buyer" }] : []
  const plan: { to: string; kind: GiftCardEmailKind }[] = [{ to: recipient, kind: "recipient" }]
  if (buyer && buyer.toLowerCase() !== recipient.toLowerCase()) plan.push({ to: buyer, kind: "buyer_sent" })
  return plan
}
