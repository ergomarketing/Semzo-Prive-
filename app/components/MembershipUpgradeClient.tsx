"use client"

import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import { useState, useRef } from "react"
import { Check, Gift, X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { createClient } from "@/utils/supabase/client"

// Mapa central de priceIds — fuente de verdad para todos los planes
const PRICE_MAP: Record<string, Record<string, string>> = {
  petite: {
    weekly: "price_1Sx92xKBSKEgBoTnoZwPvKI8",
    monthly: "price_1Sx92xKBSKEgBoTnoZwPvKI8",
  },
  essentiel: {
    monthly: "price_1RP4LyKBSKEgBoTnJQobCsjs",
    quarterly: "price_1SxPFdKBSKEgBoTnUvzx5avc",
  },
  signature: {
    monthly: "price_1TMTLrKBSKEgBoTnu7JZzNty", // 149€/mes
    quarterly: "price_1TMTUrKBSKEgBoTnBT60oMX0", // 357€/3 meses
  },
  prive: {
    monthly: "price_1TMTIiKBSKEgBoTnJiVwAkWT", // 279€/mes
    quarterly: "price_1TMTVlKBSKEgBoTn0vyFQQ4l", // 669€/3 meses
  },
}

// Textos de los planes (se definen en cada página de cambio de plan) en inglés.
const PLAN_EN: Record<string, string> = {
  "La introducción perfecta al mundo de los bolsos de lujo.": "The perfect introduction to the world of luxury bags.",
  "Favoritos del día a día. Sin compromiso.": "Everyday favourites. No commitment.",
  "La experiencia definitiva para verdaderas conocedoras.": "The ultimate experience for true connoisseurs.",
  "La experiencia preferida por nuestras clientas más exigentes.": "The experience our most discerning clients prefer.",
  "1 bolso por mes": "1 bag per month",
  "Envío gratuito": "Free shipping",
  "Seguro incluido": "Insurance included",
  "Seguro premium incluido": "Premium insurance included",
  "Personal shopper dedicado": "Dedicated personal shopper",
  "Eventos exclusivos": "Exclusive events",
  "Atención al cliente prioritaria": "Priority customer service",
  "Hasta 4 pases por mes (1 por semana)": "Up to 4 passes per month (1 per week)",
  "Sin compromiso": "No commitment",
  "Envío express gratuito": "Free express shipping",
  "Acceso VIP a nuevas colecciones": "VIP access to new collections",
  "Servicio de conserjería": "Concierge service",
  "Acceso a colecciones exclusivas": "Access to exclusive collections",
  "/mes": "/month",
  "/semana": "/week",
  "/trimestre": "/quarter",
}
const planText = (es: string) => tr(es, PLAN_EN[es] ?? es)

interface GiftCardState {
  id: string
  code: string
  balance: number // en euros
}

export interface MembershipPlanConfig {
  membershipType: string
  billingCycle: string
  price: number        // en euros
  label: string        // ej: "Membresía Petite"
  features: string[]
  priceSuffix?: string // ej: "/semana" o "/mes"
}

interface Props {
  plan: MembershipPlanConfig
  userId: string
}

export default function MembershipUpgradeClient({ plan, userId }: Props) {
  useTr()
  const [giftCardCode, setGiftCardCode] = useState("")
  const [appliedGiftCard, setAppliedGiftCard] = useState<GiftCardState | null>(null)
  const [gcLoading, setGcLoading] = useState(false)
  const [gcError, setGcError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSubmitting = useRef(false) // previene doble click

  const giftCardDiscount = appliedGiftCard ? Math.min(appliedGiftCard.balance, plan.price) : 0
  const finalAmount = Math.max(0, plan.price - giftCardDiscount)

  // ─── Aplicar gift card ────────────────────────────────────────────────────
  async function handleApplyGiftCard() {
    const code = giftCardCode.trim()
    if (!code) return
    setGcLoading(true)
    setGcError(null)

    try {
      const res = await fetch("/api/gift-cards/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      })
      const data = await res.json()

      if (!res.ok || !data.valid) {
        setGcError(tr(data.error || "Gift card no válida o sin saldo", apiEn(data.error) ?? "Gift card not valid or without balance"))
        return
      }

      if (!data.giftCard?.id) {
        setGcError(tr("No se pudo verificar la gift card. Intenta de nuevo.", "We couldn't check the gift card. Please try again."))
        return
      }

      setAppliedGiftCard({
        id: data.giftCard.id,
        code,
        balance: data.balance, // ya en euros desde el endpoint validate
      })
      setGiftCardCode("")
    } catch {
      setGcError(tr("Error de conexión al validar gift card", "Connection error while checking the gift card"))
    } finally {
      setGcLoading(false)
    }
  }

  // ─── Pagar ────────────────────────────────────────────────────────────────
  async function handlePay() {
    // Bloqueo anti-doble click
    if (isSubmitting.current || loading) return
    isSubmitting.current = true
    setLoading(true)

    try {
      // Fuente de verdad UNICA: Stripe. Toda membresia (incluida la cubierta
      // 100% por gift card) pasa por create-subscription-checkout, que aplica
      // la gift card como coupon y exige tarjeta de garantia (payment_method_
      // collection: "always"). El orquestador activa solo con pago + identidad
      // + SEPA. No hay flujo paralelo.
      const priceId = PRICE_MAP[plan.membershipType]?.[plan.billingCycle]

      if (!priceId) {
        toast.error(tr("Plan no disponible. Contacta soporte.", "Plan not available. Please contact support."))
        return
      }

      // PASO 1: Crear intent en DB
      const intentRes = await fetch("/api/checkout/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          membershipType: plan.membershipType,
          billingCycle: plan.billingCycle,
          amount: finalAmount,
          giftCard: appliedGiftCard,
        }),
      })

      if (!intentRes.ok) {
        const intentError = await intentRes.json()
        toast.error(tr(intentError.error || "Error al preparar el pago", apiEn(intentError.error) ?? "Error preparing the payment"))
        return
      }

      const intentData = await intentRes.json()
      const intentId = intentData?.intentId

      if (!intentId) {
        toast.error(tr("Error interno: no se generó el ID de pago. Intenta de nuevo.", "Internal error: no payment ID was generated. Please try again."))
        return
      }

      // PASO 2: Crear Stripe Checkout
      const checkoutRes = await fetch("/api/stripe/create-subscription-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceId,
          membershipType: plan.membershipType,
          billingCycle: plan.billingCycle,
          intentId,
        }),
      })

      const checkoutData = await checkoutRes.json()

      if (!checkoutRes.ok) {
        toast.error(tr(checkoutData.error || "Error al crear sesión de pago", apiEn(checkoutData.error) ?? "Error creating the payment session"))
        return
      }

      if (!checkoutData.url) {
        toast.error(tr("No se recibió URL de pago. Intenta de nuevo.", "No payment link received. Please try again."))
        return
      }

      window.location.href = checkoutData.url
    } catch (err: any) {
      toast.error(tr(err?.message || "Error inesperado. Intenta de nuevo.", apiEn(err?.message) ?? "Unexpected error. Please try again."))
    } finally {
      setLoading(false)
      isSubmitting.current = false
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">

        {/* Resumen del plan */}
        <div
          className="rounded-2xl p-8 text-center"
          style={{ boxShadow: "0 4px 24px rgba(26,26,75,0.10)" }}
        >
          <h1 className="font-serif text-3xl mb-2" style={{ color: "#1a1a4b" }}>
            {plan.membershipType.charAt(0).toUpperCase() + plan.membershipType.slice(1)}
          </h1>
          <div className="mb-2">
            <span className="font-serif text-5xl font-light" style={{ color: "#1a1a4b" }}>
              {plan.price.toFixed(2).replace(".", ",")}€
            </span>
            <span className="text-slate-500 text-lg">{planText(plan.priceSuffix || "/mes")}</span>
          </div>
          <p className="text-slate-500 text-sm mb-6">{planText(plan.label)}</p>

          <div className="space-y-3 text-left mb-6">
            {plan.features.map((f) => (
              <div key={f} className="flex items-center gap-3">
                <Check className="w-4 h-4 shrink-0" style={{ color: "#1a1a4b" }} />
                <span className="text-slate-700 text-sm">{planText(f)}</span>
              </div>
            ))}
          </div>

          {/* Desglose precio */}
          <div className="border-t pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{plan.membershipType.charAt(0).toUpperCase() + plan.membershipType.slice(1)}</span>
              <span>{plan.price.toFixed(2)}€</span>
            </div>
            {appliedGiftCard && (
              <div className="flex justify-between" style={{ color: "#c084a0" }}>
                <span>Gift Card ({appliedGiftCard.code})</span>
                <span>-{giftCardDiscount.toFixed(2)}€</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-base pt-1 border-t" style={{ color: "#1a1a4b" }}>
              <span>{tr("Total a pagar", "Total to pay")}</span>
              <span>{finalAmount.toFixed(2)}€</span>
            </div>
          </div>
        </div>

        {/* Gift Card */}
        <div
          className="rounded-2xl p-6"
          style={{ boxShadow: "0 4px 24px rgba(26,26,75,0.08)" }}
        >
          <div className="flex items-center gap-2 mb-3">
            <Gift className="w-4 h-4" style={{ color: "#1a1a4b" }} />
            <span className="text-sm font-medium" style={{ color: "#1a1a4b" }}>
              {tr("¿Tienes una Gift Card?", "Do you have a Gift Card?")}
            </span>
          </div>

          {appliedGiftCard ? (
            <div
              className="flex items-center justify-between rounded-lg px-4 py-3"
              style={{ backgroundColor: "#fff0f3", border: "1px solid #f4c4cc" }}
            >
              <span className="text-sm font-medium" style={{ color: "#1a1a4b" }}>
                {appliedGiftCard.code} — {appliedGiftCard.balance.toFixed(2)}{tr("€ disponibles", "€ available")}
              </span>
              <button
                onClick={() => setAppliedGiftCard(null)}
                className="ml-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                placeholder={tr("Código de gift card", "Gift card code")}
                value={giftCardCode}
                onChange={(e) => {
                  setGiftCardCode(e.target.value)
                  setGcError(null)
                }}
                onKeyDown={(e) => e.key === "Enter" && handleApplyGiftCard()}
                className="flex-1"
                disabled={gcLoading}
              />
              <Button
                variant="outline"
                onClick={handleApplyGiftCard}
                disabled={gcLoading || !giftCardCode.trim()}
                style={{ borderColor: "#1a1a4b", color: "#1a1a4b" }}
              >
                {gcLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : tr("Aplicar", "Apply")}
              </Button>
            </div>
          )}

          {gcError && (
            <p className="text-sm mt-2" style={{ color: "#2e2e7a" }}>
              {gcError}
            </p>
          )}
        </div>

        {/* Boton de pago */}
        <Button
          className="w-full text-white h-12 text-base font-medium"
          style={{ backgroundColor: loading ? "#3a3a7b" : "#1a1a4b" }}
          onClick={handlePay}
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {tr("Procesando...", "Processing...")}
            </span>
          ) : finalAmount === 0 && appliedGiftCard ? (
            tr("Activar con Gift Card", "Activate with Gift Card")
          ) : (
            `Pagar ${finalAmount.toFixed(2)}€`
          )}
        </Button>

        <p className="text-center text-xs text-slate-400">
          {tr("Pago 100% seguro. Procesado por Stripe.", "100% secure payment. Processed by Stripe.")}
        </p>
      </div>
    </div>
  )
}
