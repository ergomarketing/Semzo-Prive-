/**
 * Descuento del saldo de una tarjeta regalo tras cobrarse en Stripe. Una sola funcion de base de datos
 * (scripts/gift-card-redeem-balance.sql): atomica e idempotente por referencia. Sustituye a
 * consume_gift_card_atomic, que tenia dos versiones con los mismos parametros y fallaba siempre.
 * Si no se puede descontar, avisa a administracion: la tarjeta seguiria con saldo.
 */
import type { SupabaseClient } from "@supabase/supabase-js"

export async function consumeGiftCardBalance(
  supabase: SupabaseClient,
  input: { giftCardId: string; amountCents: number; userId: string; referenceId: string; referenceType: string },
): Promise<boolean> {
  const { data, error } = await supabase.rpc("redeem_gift_card_balance", {
    p_gift_card_id: input.giftCardId,
    p_amount: input.amountCents,
    p_user_id: input.userId,
    p_reference_id: input.referenceId,
    p_reference_type: input.referenceType,
  })
  const result = data as { success?: boolean; error?: string } | null
  if (!error && result?.success) return true

  const reason = error?.message || result?.error || "respuesta vacía"
  console.error("[gift-card] No se pudo descontar el saldo:", reason, input)
  await supabase.from("admin_notifications").insert({
    type: "gift_card_problem",
    priority: "high",
    title: "Gift card usada pero no descontada",
    message: `No se descontaron ${(input.amountCents / 100).toFixed(2)} € de la tarjeta ${input.giftCardId} (${reason}). Descuéntalo a mano.`,
    metadata: { ...input, reason },
  })
  return false
}
