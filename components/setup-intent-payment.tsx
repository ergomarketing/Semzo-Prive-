"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import type React from "react"

import { useState } from "react"
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js"
import { getStripePromise } from "@/lib/stripe-client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CreditCard, Loader2, CheckCircle2, Shield } from "lucide-react"

const stripePromise = getStripePromise()

interface SetupIntentFormProps {
  userId: string
  membershipType: string
  // Pasamos el setupIntentId al onSuccess para que el caller pueda
  // referenciar la tarjeta verificada en pasos posteriores (gift card,
  // upgrade, etc).
  onSuccess: (result: { setupIntentId: string }) => void
  onError: (error: string) => void
  // Si es false, NO se llama a confirm-payment-method internamente.
  // El caller se encargara de hacerlo.
  autoConfirm?: boolean
}

function SetupIntentForm({ userId, membershipType, onSuccess, onError, autoConfirm = true }: SetupIntentFormProps) {
  useTr()
  const stripe = useStripe()
  const elements = useElements()
  const [isProcessing, setIsProcessing] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!stripe || !elements) {
      onError(tr("Error de inicialización. Recarga la página.", "Initialisation error. Please reload the page."))
      return
    }

    const cardElement = elements.getElement(CardElement)
    if (!cardElement) {
      onError(tr("Error con el formulario de tarjeta.", "Problem with the card form."))
      return
    }

    setIsProcessing(true)

    try {
      const response = await fetch("/api/stripe/create-setup-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, membershipType }),
      })

      if (!response.ok) {
        throw new Error("Error creating setup intent")
      }

      const { clientSecret, setupIntentId } = await response.json()

      const { error, setupIntent } = await stripe.confirmCardSetup(clientSecret, {
        payment_method: {
          card: cardElement,
        },
      })

      if (error) {
        onError(tr(error.message || "Error al verificar la tarjeta", apiEn(error.message) ?? "Error verifying the card"))
        return
      }

      if (setupIntent?.status !== "succeeded") {
        onError(tr("La verificación no se completó. Por favor, inténtalo de nuevo.", "The verification wasn't completed. Please try again."))
        return
      }

      if (autoConfirm) {
        // confirm-payment-method actualiza user_memberships si status=active.
        // No bloqueamos el onSuccess si falla; el caller decide el siguiente paso.
        await fetch("/api/stripe/confirm-payment-method", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ setupIntentId: setupIntent.id, userId }),
        }).catch(() => {})
      }

      onSuccess({ setupIntentId: setupIntent.id })
    } catch (err) {
      onError(err instanceof Error ? trMsg(err.message) : tr("Error de conexión", "Connection error"))
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="bg-gradient-to-r from-indigo-dark/90 to-indigo-dark text-white rounded-t-lg">
        <CardTitle className="flex items-center">
          <CreditCard className="h-5 w-5 mr-2" />
          {tr("Verifica tu Tarjeta", "Verify your Card")}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-blue-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-blue-900 mb-1">{tr("Verificación Segura", "Secure Verification")}</h4>
              <p className="text-sm text-blue-700">
                {tr("Solo verificaremos que tu tarjeta sea válida. No se realizará ningún cargo ahora. El primer cobro será el día de tu renovación mensual.", "We'll only check that your card is valid. Nothing is charged now. The first charge will be on your monthly renewal date.")}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="p-4 border border-slate-200 rounded-lg">
            <CardElement
              options={{
                disableLink: true,
                style: {
                  base: {
                    fontSize: "16px",
                    color: "#424770",
                    "::placeholder": {
                      color: "#aab7c4",
                    },
                  },
                },
              }}
            />
          </div>

          <Button
            type="submit"
            disabled={!stripe || isProcessing}
            className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90 h-12"
          >
            {isProcessing ? (
              <>
                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                {tr("Verificando tarjeta...", "Verifying card...")}
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                {tr("Verificar Tarjeta", "Verify Card")}
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 p-4 bg-slate-50 rounded-lg">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-slate-900 mb-1">{tr("Protección Total", "Total Protection")}</h4>
              <ul className="text-sm text-slate-600 space-y-1">
                <li>{tr("✓ Verificación 3D Secure automática", "✓ Automatic 3D Secure verification")}</li>
                <li>{tr("✓ Sin cargos hasta tu renovación", "✓ No charges until your renewal")}</li>
                <li>{tr("✓ Cancela en cualquier momento", "✓ Cancel at any time")}</li>
                <li>{tr("✓ Tus datos están encriptados", "✓ Your data is encrypted")}</li>
              </ul>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function SetupIntentPayment(props: SetupIntentFormProps) {
  useTr()
  if (!stripePromise) {
    return <div>{tr("Error: Stripe no configurado", "Error: Stripe is not configured")}</div>
  }

  return (
    <Elements stripe={stripePromise} options={{ loader: "never" }}>
      <SetupIntentForm {...props} />
    </Elements>
  )
}
