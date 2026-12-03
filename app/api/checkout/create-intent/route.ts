import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { couponDiscountCents as cartCouponDiscountCents } from "@/lib/cart-discount"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { membershipType, billingCycle, amount, membershipAmount, coupon, giftCard } = body

    const validMembershipTypes = ["petite", "essentiel", "signature", "prive"]
    const validBillingCycles = ["weekly", "monthly", "quarterly"]

    if (!validMembershipTypes.includes(membershipType)) {
      return NextResponse.json({ error: `Invalid membershipType: ${membershipType}` }, { status: 400 })
    }

    if (!validBillingCycles.includes(billingCycle)) {
      return NextResponse.json({ error: `Invalid billingCycle: ${billingCycle}` }, { status: 400 })
    }

    // ANON_KEY para que getUser() lea correctamente la cookie de sesión
    // SERVICE_ROLE_KEY ignora cookies y no resuelve el usuario autenticado
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: () => {},
        },
      }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 })
    }

    const userId = user.id

    // Eliminar intents "initiated" previos del mismo usuario para evitar duplicados
    await supabase
      .from("membership_intents")
      .delete()
      .eq("user_id", userId)
      .eq("status", "initiated")

    const originalAmountCents = Math.round((amount || 0) * 100)
    let finalAmountCents = originalAmountCents
    let couponDiscountCents = 0
    let giftCardAppliedCents = 0
    let resolvedGiftCardId: string | null = null

    if (coupon) {
      // Un cupon de porcentaje solo descuenta la cuota de la membresia, no los Pases de Bolso
      // (mismo calculo que el carrito). Sin `membershipAmount` todo el importe es cuota.
      const membershipCents =
        typeof membershipAmount === "number" && Number.isFinite(membershipAmount)
          ? Math.min(Math.max(0, Math.round(membershipAmount * 100)), originalAmountCents)
          : originalAmountCents
      couponDiscountCents = cartCouponDiscountCents(
        { type: coupon.type === "percent" ? "percent" : "fixed", discount: Number(coupon.discount) || 0 },
        membershipCents,
        originalAmountCents - membershipCents,
      )
      finalAmountCents -= couponDiscountCents
    }

    if (giftCard?.code) {
      const { data: card } = await supabase
        .from("gift_cards")
        .select("id, code, amount")
        .ilike("code", giftCard.code.trim())
        .eq("status", "active")
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .gt("amount", 0)
        .limit(1)
        .single()

      if (card) {
        resolvedGiftCardId = card.id
        // Protección triple: nunca descontar más que
        //   1) el saldo real de la GC en BD (card.amount),
        //   2) el precio del plan tras cupón (finalAmountCents),
        //   3) el importe que el frontend dice que aplica (giftCard.amountEuros * 100 si viene)
        const frontendCents = giftCard.amountEuros ? Math.round(giftCard.amountEuros * 100) : Infinity
        giftCardAppliedCents = Math.min(card.amount, finalAmountCents, frontendCents)
        finalAmountCents -= giftCardAppliedCents
      }
    }

    finalAmountCents = Math.max(0, finalAmountCents)

    const now = new Date().toISOString()

    const { data: intent, error } = await supabase
      .from("membership_intents")
      .insert({
        user_id: userId,
        membership_type: membershipType,
        billing_cycle: billingCycle,
        amount_cents: finalAmountCents,
        original_amount_cents: originalAmountCents,
        coupon_code: coupon?.code || null,
        coupon_discount_cents: couponDiscountCents,
        gift_card_code: giftCard?.code || null,
        gift_card_applied_cents: giftCardAppliedCents,
        status: "initiated",
        initiated_at: now,
        created_at: now,
        updated_at: now,
      })
      .select("id")
      .single()

    if (error) {
      console.error("[create-intent] DB insert error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      intentId: intent.id,
      giftCardId: resolvedGiftCardId,
      amount_cents: finalAmountCents,
      original_amount_cents: originalAmountCents,
      membership: { type: membershipType, cycle: billingCycle },
    })
  } catch (error: any) {
    console.error("[create-intent] Unexpected error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
