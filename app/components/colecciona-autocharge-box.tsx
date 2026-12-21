"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { dateLocale, tr } from "@/lib/tr"
import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { Loader2, CalendarClock } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface AutochargeState {
  eligible?: boolean
  consented?: boolean
  text?: string
  amountCents?: number | null
  passExpiresAt?: string | null
  renewalsDone?: number
  maxRenewals?: number
}

const fetcher = (url: string) => fetch(url).then((r) => r.json())

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" })

const eur = (cents: number) => `${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2).replace(".", ",")} €`

/**
 * Renovacion automatica del pase semanal (socias Petite en Modo Colecciona).
 * No pinta nada si la socia no esta en ese caso. Sin autorizacion expresa no se cobra nada.
 */
export function ColeccionaAutochargeBox() {
  useTr()
  const { data, mutate } = useSWR<AutochargeState>("/api/user/ownership/autocharge", fetcher)
  const { toast } = useToast()
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!data?.eligible) return null

  const amount = data.amountCents ? eur(data.amountCents) : tr("el importe de tu pase", "the price of your pass")
  const ends = data.passExpiresAt ? formatDay(data.passExpiresAt) : null

  const call = async (method: "POST" | "DELETE") => {
    setBusy(true)
    try {
      const res = await fetch("/api/user/ownership/autocharge", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ accepted: true }) : undefined,
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(tr(json.error || "No se pudo completar", apiEn(json.error) ?? "We couldn't complete it"))
      toast({
        title: method === "POST" ? tr("Renovación automática activada", "Automatic renewal turned on") : tr("Renovación automática desactivada", "Automatic renewal turned off"),
        description:
          method === "POST"
            ? tr("Te avisaremos por correo antes de cada cobro.", "We'll email you before each charge.")
            : tr("No se cobrarán más pases. Recuerda devolver el bolso al terminar el pase en curso.", "No more passes will be charged. Remember to return the bag when the current pass ends."),
      })
      setAccepted(false)
      await mutate()
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? trMsg(err.message) : "Error", variant: "destructive" })
    } finally {
      setBusy(false)
    }
  }

  if (data.consented) {
    return (
      <div className="mt-5 rounded-lg border border-slate-200 bg-rose-nude/30 p-4 text-sm text-indigo-dark">
        <p className="flex items-center gap-2 font-medium">
          <CalendarClock className="h-4 w-4" />
          {tr("Renovación automática del pase activada", "Automatic pass renewal turned on")}
        </p>
        <p className="mt-1 text-slate-600">
          {ends ? tr(`Tu pase actual termina el ${ends}. `, `Your current pass ends on ${ends}. `) : ""}{tr("Ese día cobraremos", "That day we'll charge")}{" "}{amount}{" "}{tr("en tu tarjeta guardada (te avisamos por correo antes) y podrás quedarte el bolso otra semana. Cada pase suma a tu crédito Colecciona. Renovaciones:", "to your saved card (we email you beforehand) and you can keep the bag for another week. Each pass adds to your Colecciona credit. Renewals:")}{" "}
          {data.renewalsDone ?? 0}{" "}{tr("de", "of")}{" "}{data.maxRenewals ?? 8}.
        </p>
        <button
          type="button"
          onClick={() => call("DELETE")}
          disabled={busy}
          className="mt-2 text-xs text-slate-500 underline underline-offset-2 hover:text-indigo-dark"
        >
          {busy ? tr("Desactivando…", "Turning off…") : tr("Desactivar la renovación automática", "Turn off automatic renewal")}
        </button>
      </div>
    )
  }

  return (
    <div className="mt-5 rounded-lg border border-[#b08d57]/40 bg-rose-nude/30 p-4 text-sm text-indigo-dark">
      <p className="flex items-center gap-2 font-medium">
        <CalendarClock className="h-4 w-4" />
        {tr("Para quedarte el bolso más semanas", "To keep the bag for more weeks")}
      </p>
      <p className="mt-1 text-slate-600">
        {ends ? tr(`Tu pase termina el ${ends}. `, `Your pass ends on ${ends}. `) : ""}{tr("Si activas la renovación automática, cada semana cobraremos", "If you turn on automatic renewal, every week we'll charge")}{" "}{amount}{" "}{tr("y podrás conservar el bolso hasta que lo compres. Sin activarla, tendrás que devolverlo al terminar el pase.", "and you'll be able to keep the bag until you buy it. If you don't, you'll need to return it when the pass ends.")}
      </p>
      <label className="mt-3 flex items-start gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-0.5"
        />
        <span>{data.text}</span>
      </label>
      <Button
        onClick={() => call("POST")}
        disabled={!accepted || busy}
        className="mt-3 bg-indigo-dark text-white hover:bg-indigo-dark/90"
      >
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        {tr("Activar renovación automática", "Turn on automatic renewal")}
      </Button>
    </div>
  )
}
