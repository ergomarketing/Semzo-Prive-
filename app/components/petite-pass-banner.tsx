"use client"

import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import { useState } from "react"
import useSWR from "swr"
import { AlertTriangle, Clock } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { ReturnBagDialog } from "./return-bag-dialog"

const fetcher = (url: string) => fetch(url).then((r) => r.json())

interface PetitePassStatus {
  has_active_pass: boolean
  reservation_id?: string
  bag_name?: string | null
  delivered_at?: string | null
  pass_expires_at?: string | null
  state?: "pending_delivery" | "active" | "expiring_soon" | "expired"
  days_remaining?: number | null
  unpaid_weeks?: number
  unpaid_cents?: number
}

/**
 * Banner persistente para socias Petite con pase vencido o por vencer.
 * Solo se renderiza cuando hay urgencia (expiring_soon | expired).
 */
export function PetitePassBanner() {
  useTr()
  const router = useRouter()
  const [returnOpen, setReturnOpen] = useState(false)
  const { data, mutate } = useSWR<PetitePassStatus>("/api/user/petite-pass-status", fetcher, {
    refreshInterval: 5 * 60 * 1000, // refresca cada 5 min
  })

  if (!data?.has_active_pass) return null
  const unpaidWeeks = data.unpaid_weeks ?? 0
  if (data.state !== "expiring_soon" && data.state !== "expired" && unpaidWeeks === 0) return null

  const isExpired = data.state === "expired" || unpaidWeeks > 0
  const unpaidEuros = (data.unpaid_cents ?? 0) / 100
  const unpaidAmount = Number.isInteger(unpaidEuros) ? String(unpaidEuros) : unpaidEuros.toFixed(2).replace(".", ",")
  const bagName = tr(data.bag_name || "tu bolso", apiEn(data.bag_name) ?? "your bag")

  return (
    <>
    <Alert
      className={`mb-6 ${
        isExpired
          ? "bg-rose-pastel/40 border-rose-pastel"
          : "bg-rose-nude border-rose-pastel"
      }`}
    >
      {isExpired ? (
        <AlertTriangle className="h-4 w-4 text-indigo-dark" />
      ) : (
        <Clock className="h-4 w-4 text-indigo-dark" />
      )}
      <AlertDescription className="text-indigo-dark flex items-center justify-between flex-wrap gap-3">
        <div className="flex-1 min-w-[250px]">
          {isExpired ? (
            <>
              <strong>{tr("Tu pase ha vencido.", "Your pass has expired.")}</strong> {bagName}{" "}{tr("sigue contigo. Devuelvelo o renueva tu semana para evitar cargos por retraso.", "is still with you. Return it or renew your week to avoid late charges.")}
              {unpaidWeeks > 0 && (
                <>
                  {" "}
                  <strong>
                    {tr("Tienes", "You have")}{" "}{unpaidWeeks} {unpaidWeeks === 1 ? tr("pase sin pagar", "unpaid pass") : tr("pases sin pagar", "unpaid passes")}: {unpaidAmount} €.
                  </strong>{" "}
                  {tr("Para regularizarlo escribe a info@semzoprive.com.", "To settle it, write to info@semzoprive.com.")}
                </>
              )}
            </>
          ) : (
            <>
              <strong>
                {tr("Tu pase termina en", "Your pass ends in")}{" "}{data.days_remaining}{" "}
                {data.days_remaining === 1 ? "dia" : "dias"}.
              </strong>{" "}
              {tr("Devuelve", "Return")}{" "}{bagName}{" "}{tr("o renueva tu semana sin tener que devolverlo.", "or renew your week without having to return it.")}
            </>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            className="bg-transparent border-indigo-dark/30 text-indigo-dark hover:bg-rose-pastel/40"
            onClick={() => setReturnOpen(true)}
          >
            {tr("Devolver", "Return")}
          </Button>
          <Button
            size="sm"
            className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
            onClick={() => router.push("/catalog")}
          >
            {tr("Comprar pase", "Buy pass")}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
    <ReturnBagDialog open={returnOpen} onOpenChange={setReturnOpen} onDone={() => mutate()} />
    </>
  )
}
