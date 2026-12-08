import { getSupabaseServer } from "@/lib/supabase-server"
import { registerOwnershipMode } from "@/lib/ownership-register-mode"
import { AUTOCHARGE_REQUIRED_MESSAGE, authorizationFromRequest } from "@/lib/colecciona-autocharge"
import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { canCreateReservations } from "@/lib/membership-state-mapper"
import { getNextBagState, nextBagBlockMessage } from "@/lib/next-bag-queue"
import { sendNextBagQueuedEmail } from "@/lib/next-bag-email"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const {
      userId,
      passTier,
      bagPassTier, // alias
      bagId,
      paymentMethod,
      stripePaymentId,
      giftCardCode,
      paymentId, // legacy
      ownershipMode, // 'collect' si la socia eligio Modo Colecciona en el catalogo
    } = body

    // Usar passTier o bagPassTier
    const tier = passTier || bagPassTier

    console.log("[v0] bag-passes/purchase received:", { tier, bagId, paymentMethod, hasGiftCard: !!giftCardCode })

    // Validar tier
    const validTiers = ["essentiel", "lessentiel", "signature", "prive"]
    const normalizedTier = tier?.toLowerCase().replace(/^l'/, "").replace("'", "")

    if (!normalizedTier || !validTiers.includes(normalizedTier)) {
      return NextResponse.json({ error: "Tier de pase inválido" }, { status: 400 })
    }

    // Crear cliente Supabase con service role para operaciones admin
    const supabaseUrl = process.env.SUPABASE_NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("Missing Supabase credentials")
      return NextResponse.json({ error: "Error de configuración del servidor" }, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // La identidad sale SIEMPRE de la sesion del servidor; el userId que mande el navegador se ignora.
    const supabaseClient = await getSupabaseServer()
    const {
      data: { user: sessionUser },
    } = supabaseClient ? await supabaseClient.auth.getUser() : { data: { user: null } }
    const finalUserId = sessionUser?.id

    if (!finalUserId) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 })
    }

    // Este endpoint solo registra pases pagados por completo con una gift card. El pago con tarjeta lo cobra
    // Stripe en el carrito y el pase lo crea el webhook, nunca esta ruta.
    if (!giftCardCode) {
      return NextResponse.json(
        { error: "El pase se paga desde el carrito.", code: "PAYMENT_REQUIRED" },
        { status: 402 },
      )
    }
    const quantity = 1

    // Pase en Modo Colecciona: sin autorizar el cobro semanal no se crea el pase ni se toca la gift card.
    const authorization = authorizationFromRequest(request, body.autochargeAccepted)
    if (ownershipMode === "collect" && bagId && !authorization) {
      return NextResponse.json({ error: AUTOCHARGE_REQUIRED_MESSAGE, code: "autocharge_required" }, { status: 400 })
    }

    // Precios de pases según tier
    const passPrices: Record<string, number> = {
      essentiel: 52.0,
      lessentiel: 52.0,
      signature: 99.0,
      prive: 137.0,
    }

    const pricePerPass = passPrices[normalizedTier] || 52.0
    const totalPrice = pricePerPass * quantity

    // Get profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", finalUserId)
      .single()

    if (!profile) {
      return NextResponse.json({ error: "Perfil de usuario no encontrado" }, { status: 404 })
    }

    // Membresia mas reciente (sin filtrar por status) para aplicar el gate
    // unico de elegibilidad: morosa (past_due/unpaid), expirada, pausada, etc.
    const { data: membership } = await supabase
      .from("user_memberships")
      .select("membership_type, status, end_date, can_make_reservations")
      .eq("user_id", finalUserId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!membership) {
      return NextResponse.json(
        { error: "Necesitas una membresía activa para comprar pases" },
        { status: 403 }
      )
    }

    if (membership.membership_type !== "petite") {
      return NextResponse.json(
        { error: "Los pases solo están disponibles para la membresía Petite" },
        { status: 403 }
      )
    }

    // GATE UNICO: misma logica que /api/user/reservations.
    // Bloquea morosas (past_due/unpaid), expiradas, pausadas, etc.
    const eligibility = canCreateReservations({
      status: membership.status,
      can_make_reservations: (membership as any).can_make_reservations,
      end_date: membership.end_date,
    })

    if (!eligibility.allowed) {
      const reasonMessages: Record<string, string> = {
        status_past_due: "Tienes un pago pendiente. Regulariza tu membresía para poder reservar.",
        status_unpaid: "Tienes un pago pendiente. Regulariza tu membresía para poder reservar.",
        status_paused: "Tu membresía está pausada. Reactivala para reservar.",
        status_expired: "Tu membresía Petite expiró. Renueva para seguir reservando.",
        end_date_passed: "Tu membresía Petite expiró. Renueva para seguir reservando.",
        can_make_reservations_false:
          "Tu membresía no permite reservar en este momento.",
      }
      return NextResponse.json(
        {
          error: reasonMessages[eligibility.reason || ""] || "Tu membresía no permite reservar.",
          membership_status: membership.status,
          reason: eligibility.reason,
        },
        { status: 403 }
      )
    }

    // ========================================================================
    // VALIDACION: 1 bolso a la vez para socias Petite (igual que flujo Stripe)
    // Bloquea comprar un nuevo pase si la socia ya tiene:
    //  - Una reserva en curso (status = active), o
    //  - Un pase comprado pendiente de uso (status = available)
    // Aplica SIEMPRE: tanto con gift card como con dinero.
    // ========================================================================
    // En curso = cualquier reserva NO completada ni cancelada. Cubre
    // active, overdue (devolucion pendiente), shipped, delivered, in_use,
    // returning, etc. Una socia con un bolso sin devolver NO puede reservar.
    // Con un bolso en curso solo se puede comprar el pase de su "proximo bolso" (ultimos 7 dias del ciclo).
    const nextBag = await getNextBagState(supabase, finalUserId)
    if ((nextBag.hasBagInHand && !nextBag.canQueue) || nextBag.queued) {
      return NextResponse.json(
        {
          error: nextBag.hasBagInHand
            ? nextBagBlockMessage(nextBag)
            : `Ya tienes tu próximo bolso reservado (${nextBag.queued?.bagLabel}).`,
          code: "ACTIVE_RESERVATION",
          reason: nextBag.reason,
          nextBagWindowOpensAt: nextBag.windowOpensAt,
        },
        { status: 409 }
      )
    }

    const { data: pendingPasses } = await supabase
      .from("bag_passes")
      .select("id")
      .eq("user_id", finalUserId)
      .eq("status", "available")

    if (pendingPasses && pendingPasses.length > 0) {
      return NextResponse.json(
        {
          error:
            "Ya tienes un Pase Bolso disponible. Resérvalo con un bolso antes de comprar otro pase.",
          code: "AVAILABLE_PASS",
        },
        { status: 409 }
      )
    }

    // Gift card validada ANTES de crear nada: activa, sin caducar y con saldo para el pase completo.
    const giftCodeNormalized = String(giftCardCode).toUpperCase().trim()
    const { data: gcPre } = await supabase
      .from("gift_cards")
      .select("id, amount, status, expires_at")
      .eq("code", giftCodeNormalized)
      .maybeSingle()
    const expired = !!gcPre?.expires_at && new Date(gcPre.expires_at) < new Date()
    if (!gcPre || gcPre.status !== "active" || expired) {
      return NextResponse.json({ error: "Gift card no válida o inactiva" }, { status: 400 })
    }
    if ((gcPre.amount || 0) < Math.round(totalPrice * 100)) {
      return NextResponse.json(
        { error: "La gift card no cubre el importe del pase. Págalo desde el carrito." },
        { status: 400 },
      )
    }

    // Crear los pases - pass_tier debe ser 'lessentiel', 'signature', o 'prive'
    const dbTier = normalizedTier === "essentiel" ? "lessentiel" : normalizedTier
    const passes = []
    for (let i = 0; i < quantity; i++) {
      passes.push({
        user_id: finalUserId,
        pass_tier: dbTier,
        status: "available",
        price: pricePerPass,
        purchased_at: new Date().toISOString(),
        expires_at: null,
      })
    }

    const { data: createdPasses, error: insertError } = await supabase.from("bag_passes").insert(passes).select()

    if (insertError || !createdPasses?.length) {
      console.error("Error creating passes:", insertError)
      await supabase.from("admin_notifications").insert({
        type: "bag_pass_purchase",
        priority: "high",
        title: `Fallo al crear pase - ${normalizedTier.toUpperCase()}`,
        message: `No se pudo crear el pase de ${profile.full_name || profile.email}. No se ha descontado nada.`,
        metadata: { user_id: finalUserId, pass_tier: normalizedTier, error: insertError?.message || "sin filas" },
      })
      return NextResponse.json({ error: "No se pudo crear el pase. No se ha cobrado nada." }, { status: 500 })
    }

    // Si se usó gift card, descontar saldo (idempotente via reference_id = passId)
    if (giftCardCode && createdPasses?.[0]?.id) {
      const passId = createdPasses[0].id
      const normalizedCode = String(giftCardCode).toUpperCase().trim()

      const { data: giftCard } = await supabase
        .from("gift_cards")
        .select("id, amount, used_by")
        .eq("code", normalizedCode)
        .single()

      if (giftCard) {
        // IDEMPOTENCIA: si ya existe una transaccion para este pase, no volver a descontar
        const { data: existingTx } = await supabase
          .from("gift_card_transactions")
          .select("id")
          .eq("reference_id", passId)
          .maybeSingle()

        if (existingTx) {
          console.log("[v0] Gift card ya descontada para este pase (idempotente), skip")
        } else {
          // gift_cards.amount esta en CENTAVOS. totalPrice esta en EUROS.
          const previousAmountCents = giftCard.amount
          const totalPriceCents = Math.round(totalPrice * 100)

          if (previousAmountCents < totalPriceCents) {
            await supabase.from("bag_passes").delete().eq("id", passId)
            return NextResponse.json({ error: "Saldo insuficiente en la gift card" }, { status: 400 })
          }

          const newAmountCents = Math.max(0, previousAmountCents - totalPriceCents)

          // PASO 1: Descontar saldo con guardia .gte para evitar doble descuento concurrente
          const { data: updatedRows, error: updateError } = await supabase
            .from("gift_cards")
            .update({
              amount: newAmountCents,
              status: newAmountCents <= 0 ? "used" : "active",
              used_by: giftCard.used_by || finalUserId,
              used_at: newAmountCents <= 0 ? new Date().toISOString() : null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", giftCard.id)
            .gte("amount", totalPriceCents)
            .select("id")

          if (updateError || !updatedRows || updatedRows.length === 0) {
            console.error("[v0] Error al descontar gift card:", updateError)
            await supabase.from("bag_passes").delete().eq("id", passId)
            return NextResponse.json({ error: "Saldo insuficiente en la gift card" }, { status: 400 })
          }

          // PASO 2: Registrar transaccion (columnas reales: amount_used, order_reference, reference_id)
          const { error: txError } = await supabase.from("gift_card_transactions").insert({
            gift_card_id: giftCard.id,
            user_id: finalUserId,
            amount_used: totalPriceCents,
            order_reference: `bag_pass_${passId}`,
            reference_id: passId,
          })

          if (txError) {
            // El saldo ya se descontó; solo registramos el fallo del log de transacción
            console.error("[v0] Error registrando transaccion gift card (saldo ya descontado):", txError)
          }

          console.log("[v0] Gift card descontada:", previousAmountCents, "->", newAmountCents, "cents")
        }
      } else {
        console.error("[v0] Gift card no encontrada para codigo:", normalizedCode)
        await supabase.from("bag_passes").delete().eq("id", passId)
        return NextResponse.json({ error: "Gift card no válida" }, { status: 400 })
      }
    }

    // Notificar al admin
    await supabase.from("admin_notifications").insert({
      type: "bag_pass_purchase",
      priority: "normal",
      title: `Compra de Pase - ${normalizedTier.toUpperCase()}`,
      message: `${profile.full_name || profile.email} compró ${quantity} pase(s) ${normalizedTier}`,
      metadata: {
        user_id: finalUserId,
        email: profile.email,
        pass_tier: normalizedTier,
        quantity,
        total_price: totalPrice,
        payment_method: paymentMethod || (giftCardCode ? "gift_card" : "stripe"),
        existing_membership: membership.membership_type, // Para referencia - NO cambiar
      },
    })

    console.log("[v0] Bag pass purchase successful")

    // Email de confirmacion (socia + admin) via Resend. No bloquea la compra si falla.
    try {
      const { EmailServiceProduction } = await import("@/app/lib/email-service-production")
      await EmailServiceProduction.getInstance().sendBagPassPurchaseEmail({
        userEmail: profile.email,
        userName: profile.full_name || profile.email,
        passTier: dbTier,
        quantity,
        totalPrice,
        paymentMethod: paymentMethod || (giftCardCode ? "gift_card" : "stripe"),
      })
    } catch (emailErr) {
      console.error("[v0] Error enviando email de compra de pase (no fatal):", emailErr)
    }

    const firstPass = createdPasses?.[0]
    let autoReservationId: string | null = null

    // RESERVA AUTOMATICA: si la compra incluyó bagId, crear reserva ahora
    // Reutiliza misma logica RPC atomico (idempotente, transaccional, locks)
    if (bagId && firstPass?.id) {
      try {
        const startDate = new Date()
        const endDate = new Date()
        endDate.setDate(endDate.getDate() + 7) // 1 pase = 1 semana

        const { data: reservationId, error: rpcError } = await supabase.rpc(
          "create_reservation_atomic",
          {
            p_user_id: finalUserId,
            p_bag_id: bagId,
            p_pass_id: firstPass.id,
            p_start_date: startDate.toISOString(),
            p_end_date: endDate.toISOString(),
            p_membership_type: "petite",
            p_rental_days: 7,
            // Con un bolso en curso (ya validado arriba: ultimos 7 dias) la reserva queda en cola.
            p_status: nextBag.hasBagInHand ? "queued" : "confirmed",
          }
        )

        if (rpcError) {
          if (rpcError.message?.includes("PASS_NOT_AVAILABLE")) {
            console.log("[v0] [purchase] reserva ya creada previamente (NO-OP)")
          } else {
            console.error("[v0] [purchase] RPC reserva FAILED", {
              bag_id: bagId,
              pass_id: firstPass.id,
              error: rpcError.message,
            })
          }
        } else {
          autoReservationId = reservationId
          if (nextBag.hasBagInHand) await sendNextBagQueuedEmail(supabase, { userId: finalUserId, bagId })
          console.log("[v0] [purchase] reserva auto creada OK", {
            reservation_id: reservationId,
            bag_id: bagId,
            pass_id: firstPass.id,
          })

          // Modo Colecciona elegido en el catalogo: se registra ahora que la reserva existe.
          // Best-effort: la socia ya tiene pase y reserva; si falla podra usar "Convertir en mio".
          if (ownershipMode === "collect" && !nextBag.hasBagInHand) {
            const registered = await registerOwnershipMode(supabase, finalUserId, bagId, "collect", authorization)
            if (!registered.ok) {
              console.error("[v0] [purchase] No se pudo activar Colecciona (no bloquea)", registered.message)
            }
          }
        }
      } catch (resvErr: any) {
        console.error("[v0] [purchase] reserva auto exception (continua)", {
          error: resvErr?.message,
        })
      }
    }

    return NextResponse.json({
      success: true,
      bag_pass_id: firstPass?.id || null,
      pass_tier: dbTier,
      status: autoReservationId ? "used" : "available",
      reservation_id: autoReservationId,
      readyForReservation: !autoReservationId,
    })
  } catch (error) {
    console.error("Error purchasing passes:", error)
    return NextResponse.json({ error: "Error al procesar la compra" }, { status: 500 })
  }
}
