import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { requireAdminAuth } from "@/lib/admin-auth"
import { sendGiftCardEmail } from "@/lib/gift-card-admin-email"

function getServiceClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// Genera código único
function generateGiftCardCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  const part1 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  const part2 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  return `SEMZO-${part1}-${part2}`
}

export async function GET() {
  const authError = await requireAdminAuth()
  if (authError) return authError
  try {
    const supabase = getServiceClient()

    const { data: giftCards, error } = await supabase
      .from("gift_cards")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Obtener estadísticas
    const stats = {
      total: giftCards?.length || 0,
      active: giftCards?.filter((g) => g.status === "active").length || 0,
      used: giftCards?.filter((g) => g.status === "used").length || 0,
      pending: giftCards?.filter((g) => g.status === "pending").length || 0,
      totalValue: giftCards?.reduce((sum, g) => sum + (g.original_amount || 0), 0) || 0,
      remainingValue: giftCards?.filter((g) => g.status === "active").reduce((sum, g) => sum + (g.amount || 0), 0) || 0,
    }

    return NextResponse.json({ giftCards, stats })
  } catch (error) {
    console.error("Error fetching gift cards:", error)
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 })
  }
}

// Crear gift card manualmente (admin)
export async function POST(request: Request) {
  const authError = await requireAdminAuth()
  if (authError) return authError
  try {
    const supabase = getServiceClient()
    const {
      amount,
      recipientEmail,
      recipientName,
      note,
      membershipLabel,
      durationMonths,
      sendEmail = false,
      expiresInMonths = 24,
    } = await request.json()

    const amountCents = Math.round(amount * 100)

    // Generar código único
    let code = generateGiftCardCode()
    let attempts = 0
    while (attempts < 5) {
      const { data: existing } = await supabase.from("gift_cards").select("id").eq("code", code).single()

      if (!existing) break
      code = generateGiftCardCode()
      attempts++
    }

    const expiresAt = new Date()
    expiresAt.setMonth(expiresAt.getMonth() + expiresInMonths)

    // Construir descripcion enriquecida si viene de un preset de membresía
    const description = membershipLabel
      ? `Membresía ${membershipLabel}${durationMonths ? ` × ${durationMonths} mes${durationMonths > 1 ? "es" : ""}` : ""}${note ? ` · ${note}` : ""}`
      : note || null

    const { data: giftCard, error } = await supabase
      .from("gift_cards")
      .insert({
        code,
        amount: amountCents,
        original_amount: amountCents,
        status: "active",
        recipient_email: recipientEmail || null,
        recipient_name: recipientName || null,
        expires_at: expiresAt.toISOString(),
        ...(description ? { personal_message: description } : {}),
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Envío directo opcional: la tarjeta ya está creada aunque el correo falle.
    if (sendEmail) {
      const result = await sendGiftCardEmail(supabase, giftCard.id)
      return NextResponse.json({
        giftCard,
        emailSent: result.ok,
        ...(result.ok ? {} : { emailError: result.error }),
      })
    }

    return NextResponse.json({ giftCard })
  } catch (error) {
    console.error("Error creating gift card:", error)
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 })
  }
}
