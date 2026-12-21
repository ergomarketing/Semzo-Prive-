"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import { useState } from "react"
import useSWR from "swr"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface PendingCharge {
  reservation_id: string
  amount: number
  failed_at: string
  bag: string
}

const fetcher = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : { charges: [] }))
const eur = (value: number) => `${value.toFixed(2).replace(".", ",")} €`

/**
 * "Pago pendiente": el banco rechazo el cargo por no devolucion de un bolso (p. ej. fondos insuficientes) y la socia
 * debe completarlo a mano. Solo se muestra si hay alguno.
 */
export function PendingChargeCard() {
  useTr()
  const { data } = useSWR<{ charges: PendingCharge[] }>("/api/user/pending-charges", fetcher)
  const { toast } = useToast()
  const [busy, setBusy] = useState<string | null>(null)

  const charges = data?.charges || []
  if (charges.length === 0) return null

  const pay = async (charge: PendingCharge) => {
    setBusy(charge.reservation_id)
    try {
      const res = await fetch("/api/user/pending-charges/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservation_id: charge.reservation_id }),
      })
      const json = await res.json()
      if (!res.ok || !json.url) throw new Error(tr(json.error || "No se pudo iniciar el pago", apiEn(json.error) ?? "We couldn't start the payment"))
      window.location.href = json.url
    } catch (err) {
      toast({
        variant: "destructive",
        title: tr("No se pudo iniciar el pago", "We couldn't start the payment"),
        description: err instanceof Error ? trMsg(err.message) : tr("Inténtalo de nuevo.", "Please try again."),
      })
      setBusy(null)
    }
  }

  return (
    <div className="space-y-3">
      {charges.map((charge) => (
        <Card key={charge.reservation_id} className="border-rose-300 bg-rose-50">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-serif text-lg text-indigo-dark">{tr("Pago pendiente", "Payment pending")}</p>
              <p className="text-sm text-slate-700">
                {tr("Tu banco rechazó el cobro de", "Your bank declined the charge of")}{" "}<strong>{charge.bag}</strong>{" "}{tr("(bolso no devuelto en el plazo). Importe pendiente:", "(bag not returned on time). Outstanding amount:")}{" "}<strong>{eur(charge.amount)}</strong>.
              </p>
            </div>
            <Button onClick={() => pay(charge)} disabled={busy !== null} className="shrink-0">
              {busy === charge.reservation_id ? <Loader2 className="h-4 w-4 animate-spin" /> : tr("Completar el pago", "Complete payment")}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
