import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { getServiceClient } from "@/lib/supabase-service"
import { MEMBERSHIP_PRICES } from "@/lib/membership-prices"
import { getValidStripeCustomerId } from "@/lib/stripe-customer"

// CRITICAL: No cache - authenticated mutation endpoint
export const dynamic = "force-dynamic"

const stripeSecretKey = process.env.STRIPE_SECRET_KEY
if (!stripeSecretKey) {
  console.error("❌ STRIPE_SECRET_KEY no está configurada")
}

const stripe = new Stripe(stripeSecretKey || "", {
  apiVersion: "2024-12-18.acacia",
})

/**
 * ============================================================================
 * FLUJO VALIDADO — NO MODIFICAR SIN CONSULTAR
 * ============================================================================
 * PASO 6 del flujo de suscripcion: CHECKOUT DE STRIPE (SUBSCRIPCION)
 *
 * Responsabilidades:
 * 1. Crear/recuperar stripe_customer_id
 * 2. Crear Checkout Session en modo subscription (o payment para bag-pass)
 * 3. NO activar membresia (lo hace el webhook de Stripe → user_memberships)
 * 4. NO usar PaymentIntent manual
 *
 * baseUrl CRITICO (no tocar):
 * - NEXT_PUBLIC_SITE_URL si esta definida
 * - production → semzoprive.com (NUNCA VERCEL_URL: pide login de Vercel)
 * - preview → VERCEL_URL (solo devs)
 * - local → http://localhost:3000
 *
 * success_url = {baseUrl}/post-checkout?session_id={CHECKOUT_SESSION_ID}
 * ============================================================================
 */
export async function POST(request: NextRequest) {
  try {
    if (!stripeSecretKey) {
      console.error("[CHECKOUT DEBUG] ❌ STRIPE_SECRET_KEY missing")
      return NextResponse.json(
        { error: "Configuración de Stripe incompleta" },
        { status: 500 },
      )
    }

    const body = await request.json()
    const {
      priceId,
      membershipType: clientMembershipType,
      billingCycle: clientBillingCycle,
      intentId: clientIntentId,
      amountCents,
      productName,
      gift_card_id,
      giftCardAmountEuros, // NUEVO: monto en euros de la gift card a aplicar como coupon
      coupon,
    } = body

    // El precio manda: solo se aceptan los precios de membresia de la lista del servidor, y el plan y el ciclo se
    // sacan de ese precio (lo que diga el navegador sobre el plan no puede dar mas de lo que se paga).
    const membershipPlan = priceId ? MEMBERSHIP_PRICES[priceId] : undefined
    if (priceId && !membershipPlan) {
      console.error("[CHECKOUT] priceId no permitido para membresias:", priceId)
      return NextResponse.json({ error: "Plan no válido" }, { status: 400 })
    }
    if (membershipPlan && clientMembershipType && clientMembershipType !== membershipPlan.type) {
      console.error("[CHECKOUT] plan y precio no coinciden:", { priceId, clientMembershipType })
      return NextResponse.json({ error: "El plan no coincide con el precio" }, { status: 400 })
    }
    const membershipType: string | undefined = membershipPlan?.type ?? clientMembershipType
    const billingCycle: string | undefined = membershipPlan
      ? membershipPlan.cycles.includes(clientBillingCycle)
        ? clientBillingCycle
        : membershipPlan.cycles[0]
      : clientBillingCycle

    console.log("[CHECKOUT DEBUG] 1. body received", {
      priceId,
      membershipType,
      billingCycle,
      clientIntentId,
      amountCents,
      productName,
      gift_card_id,
      giftCardAmountEuros,
      coupon,
    })

    // VALIDATION: Required fields — priceId OR amountCents son suficientes
    if (!priceId && !amountCents) {
      return NextResponse.json(
        { error: "Missing required fields", details: "priceId o amountCents son requeridos" },
        { status: 400 },
      )
    }

    // Autenticar usuario con cookies SSR
    // ANON_KEY para que getUser() resuelva el usuario desde la cookie de sesión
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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error("[CHECKOUT DEBUG] 2. auth failed", { authError })
      return NextResponse.json(
        { error: "Authentication required", details: "User must be logged in" },
        { status: 401 },
      )
    }

    const userId = user.id
    console.log("[CHECKOUT DEBUG] 2. user authenticated", { userId, email: user.email })

    // Obtener perfil para email y stripe_customer_id
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("stripe_customer_id, full_name, email, auth_method")
      .eq("id", userId)
      .single()

    console.log("[CHECKOUT DEBUG] 3. profile fetched", {
      hasProfile: !!profile,
      profileError: profileError?.message,
      stripe_customer_id: profile?.stripe_customer_id,
      profileEmail: profile?.email,
    })

    const customerEmail: string | undefined = profile?.email || user.email || undefined

    // Determinar o crear el intent_id
    let intentId = clientIntentId

    if (!intentId) {
      // Buscar intent existente en estado válido — incluye "initiated" (creado en create-intent)
      const { data: existingIntent } = await supabase
        .from("membership_intents")
        .select("id")
        .eq("user_id", userId)
        .in("status", ["initiated", "pending_payment", "pending", "created"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()

      if (existingIntent?.id) {
        intentId = existingIntent.id
      } else {
        // Fallback: crear intent si no hay ninguno (e.g. flujo directo sin create-intent)
        const now = new Date().toISOString()
        const { data: newIntent, error: intentError } = await supabase
          .from("membership_intents")
          .insert({
            user_id: userId,
            membership_type: membershipType || "essentiel",
            billing_cycle: billingCycle || "monthly",
            amount_cents: amountCents || 0,
            original_amount_cents: amountCents || 0,
            status: "initiated",
            initiated_at: now,
            created_at: now,
            updated_at: now,
          })
          .select("id")
          .single()

        if (intentError || !newIntent) {
          console.error("[SUBSCRIPTION CHECKOUT] Failed to create intent:", intentError)
          intentId = "no_intent"
        } else {
          intentId = newIntent.id
        }
      }
    }

    console.log("[CHECKOUT DEBUG] 4. intentId resolved", { intentId })

    // Get or create Stripe customer
    // Comprueba que el cliente guardado existe en Stripe; si no, crea uno nuevo (ver lib/stripe-customer.ts).
    const stripeCustomerId = await getValidStripeCustomerId(stripe, {
      userId,
      existingId: profile?.stripe_customer_id,
      email: customerEmail,
      name: profile?.full_name,
    })
    console.log("[CHECKOUT DEBUG] 5. stripe customer", { stripeCustomerId })

    // Determinar modo:
    // - subscription: hay membershipType Y priceId (flujo normal recurrente)
    // - payment: hay amountCents sin priceId (pases, gift card parcial, pagos únicos)
    const isSubscription = !!(membershipType && priceId)

    // IMPORTANTE: NUNCA usar VERCEL_URL como destino de Stripe success/cancel_url:
    // devuelve la URL interna *.vercel.app que exige login de Vercel al usuario.
    // Detectar entorno por VERCEL_ENV: production => semzoprive.com, preview => VERCEL_URL (solo para devs).
    const vercelEnv = process.env.VERCEL_ENV
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (vercelEnv === "production"
        ? "https://semzoprive.com"
        : vercelEnv === "preview" && process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : "http://localhost:3000")

    const successUrl = `${baseUrl}/post-checkout?session_id={CHECKOUT_SESSION_ID}`
    const cancelUrl = `${baseUrl}/cart?canceled=true`

    const commonMetadata: Record<string, string> = {
      intent_id: intentId,
      user_id: userId,
      membership_type: membershipType || "",
      billing_cycle: billingCycle || "monthly",
      ...(gift_card_id ? { gift_card_id } : {}),
    }

    // Si hay coupon aplicado desde el cart, pasarlo a Stripe directamente
    // coupon.code es el coupon.id de Stripe devuelto por validate-coupon
    let couponId: string | null = coupon?.code || null

    // Cupon solo trimestral: se comprueba aqui con el ciclo que sale del precio (no del navegador)
    if (couponId) {
      try {
        const stripeCoupon = await stripe.coupons.retrieve(couponId)
        if (stripeCoupon.metadata?.billing_cycle === "quarterly" && billingCycle !== "quarterly") {
          return NextResponse.json(
            { error: "Este código solo es válido en el plan trimestral (3 meses, pagas 2)" },
            { status: 400 },
          )
        }
      } catch (err) {
        console.error("[CHECKOUT] no se pudo comprobar el cupon", { couponId, err })
      }
    }

    // Si el descuento vino de un Promotion Code (p.ej. PRIVE50), aplicarlo
    // como promotion_code en vez de coupon: asi Stripe IMPONE sus restricciones
    // nativas (first_time_transaction => solo 1a suscripcion, 1 vez por clienta).
    const promotionCodeId: string | null = coupon?.promotionCodeId || null

    // GIFT CARD parcial en membresia: crear un coupon one-time en Stripe
    // con amount_off = min(gift_card_balance, plan_price). El coupon se aplica
    // como discount en la Checkout Session y Stripe cobra la diferencia.
    // mode sigue siendo "subscription" y priceId se mantiene intacto.
    if (isSubscription && gift_card_id && giftCardAmountEuros && giftCardAmountEuros > 0) {
      try {
        // Recuperar el precio del plan para no pasarnos del tope (guardrail 5)
        const stripePrice = await stripe.prices.retrieve(priceId)
        const planAmountCents = stripePrice.unit_amount || 0
        // El saldo REAL de la gift card se lee en la base de datos: el importe que manda el navegador nunca puede superarlo.
        const { data: gcRow } = await getServiceClient()
          .from("gift_cards")
          .select("amount, status, expires_at")
          .eq("id", gift_card_id)
          .maybeSingle()
        const gcExpired = !!gcRow?.expires_at && new Date(gcRow.expires_at) < new Date()
        const gcBalanceCents = gcRow && gcRow.status === "active" && !gcExpired ? gcRow.amount || 0 : 0
        const giftCardCents = Math.min(Math.round(giftCardAmountEuros * 100), gcBalanceCents)
        const amountOffCents = Math.min(giftCardCents, planAmountCents)

        console.log("[CHECKOUT DEBUG] gift card coupon calc", {
          gift_card_id,
          giftCardCents,
          planAmountCents,
          amountOffCents,
        })

        if (amountOffCents > 0) {
          const giftCoupon = await stripe.coupons.create({
            amount_off: amountOffCents,
            currency: stripePrice.currency || "eur",
            duration: "once",
            max_redemptions: 1,
            name: `Gift Card ${gift_card_id.slice(0, 8)}`,
            metadata: {
              gift_card_id,
              user_id: userId,
              intent_id: intentId,
            },
          })
          couponId = giftCoupon.id
          console.log("[CHECKOUT DEBUG] gift card coupon created", { couponId })
        }
      } catch (giftErr: any) {
        console.error("[CHECKOUT DEBUG] gift card coupon creation failed", {
          message: giftErr?.message,
          code: giftErr?.code,
        })
        // Si falla la creacion del coupon, abortamos para NO cobrar el total sin descuento
        return NextResponse.json(
          {
            error: "No se pudo aplicar la Gift Card",
            details: giftErr?.message || "gift_card_coupon_failed",
          },
          { status: 500 },
        )
      }
    }

    console.log("[CHECKOUT DEBUG] 6. pre-session params", {
      isSubscription,
      priceId,
      amountCents,
      couponId,
      promotionCodeId,
      baseUrl,
      stripeCustomerId,
    })

    // Discount unico para la sesion. PRIORIDAD:
    // 1) promotion_code (impone restricciones nativas como first_time_transaction)
    // 2) coupon (cupones directos y gift cards one-time)
    // 3) allow_promotion_codes (que la clienta lo escriba en Stripe Checkout)
    // Nota: la gift card sobrescribe couponId con su coupon one-time; en ese caso
    // se prioriza el coupon de la gift card sobre el promotion_code.
    const giftCardApplied = Boolean(gift_card_id && giftCardAmountEuros && giftCardAmountEuros > 0)
    const discountConfig: Pick<Stripe.Checkout.SessionCreateParams, "discounts" | "allow_promotion_codes"> =
      promotionCodeId && !giftCardApplied
        ? { discounts: [{ promotion_code: promotionCodeId }] }
        : couponId
          ? { discounts: [{ coupon: couponId }] }
          : { allow_promotion_codes: true }

    const sessionParams: Stripe.Checkout.SessionCreateParams = isSubscription
      ? {
          mode: "subscription",
          customer: stripeCustomerId,
          client_reference_id: userId,
          payment_method_types: ["card"],
          payment_method_collection: "always",
          line_items: [{ price: priceId, quantity: 1 }],
          metadata: { ...commonMetadata, ...(couponId ? { coupon_code: couponId } : {}) },
          subscription_data: {
            metadata: {
              ...commonMetadata,
              service: "luxury_rental",
            },
          },
          success_url: successUrl,
          cancel_url: cancelUrl,
          // Discount unico (promotion_code | coupon | allow_promotion_codes)
          ...discountConfig,
          billing_address_collection: "auto",
          customer_update: { address: "auto", name: "auto" },
        }
      : {
          mode: "payment",
          customer: stripeCustomerId,
          client_reference_id: userId,
          payment_method_types: ["card"],
          line_items: priceId
            ? [{ price: priceId, quantity: 1 }]
            : [
                {
                  price_data: {
                    currency: "eur",
                    product_data: {
                      name: productName || "Pase de Bolso",
                      description: "Acceso semanal a un bolso premium",
                    },
                    unit_amount: amountCents,
                  },
                  quantity: 1,
                },
              ],
          metadata: { ...commonMetadata, ...(couponId ? { coupon_code: couponId } : {}) },
          payment_intent_data: { metadata: commonMetadata },
          success_url: successUrl,
          cancel_url: cancelUrl,
          // Discount unico (promotion_code | coupon | allow_promotion_codes)
          ...discountConfig,
          billing_address_collection: "auto",
          customer_update: { address: "auto", name: "auto" },
        }

    console.log("[CHECKOUT DEBUG] 7. calling stripe.checkout.sessions.create with", {
      mode: sessionParams.mode,
      customer: sessionParams.customer,
      line_items: sessionParams.line_items,
      discounts: (sessionParams as any).discounts,
      allow_promotion_codes: (sessionParams as any).allow_promotion_codes,
      success_url: sessionParams.success_url,
    })

    const checkoutSession = await stripe.checkout.sessions.create(sessionParams)

    // GUARDRAILS 9 + 10: validacion y logs temporales del modo de checkout
    console.log("CHECKOUT MODE:", checkoutSession.mode)
    console.log("HAS SUB:", !!checkoutSession.subscription)

    if (isSubscription && checkoutSession.mode !== "subscription") {
      console.error("[CHECKOUT GUARDRAIL] mode != subscription en flujo de membresia", {
        sessionId: checkoutSession.id,
        mode: checkoutSession.mode,
        membershipType,
        priceId,
      })
    }

    console.log("[CHECKOUT DEBUG] 8. stripe session created", {
      id: checkoutSession.id,
      url: checkoutSession.url,
      mode: checkoutSession.mode,
    })

    // Actualizar el intent con el checkout_session_id y cambiar status a pending_payment
    if (intentId && intentId !== "no_intent") {
      await supabase
        .from("membership_intents")
        .update({
          status: "pending_payment",
          stripe_checkout_session_id: checkoutSession.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", intentId)
    }

    return NextResponse.json({
      sessionId: checkoutSession.id,
      url: checkoutSession.url,
    })
  } catch (error: any) {
    // DIAGNOSTICO COMPLETO: stack + toda la estructura del error de Stripe
    console.error("[CHECKOUT ERROR FULL]", {
      message: error?.message,
      type: error?.type,
      code: error?.code,
      param: error?.param,
      statusCode: error?.statusCode,
      raw: error?.raw,
      requestId: error?.requestId,
      stack: error?.stack,
    })

    // Devolvemos tambien el type/code/param para poder diagnosticar desde el cliente
    return NextResponse.json(
      {
        error: "Failed to create checkout session",
        details: error?.message || "Unknown error",
        type: error?.type,
        code: error?.code,
        param: error?.param,
        stack: process.env.NODE_ENV !== "production" ? error?.stack : undefined,
      },
      { status: 500 },
    )
  }
}
