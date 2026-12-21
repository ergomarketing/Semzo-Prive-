"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Home, Package, Loader2, CheckCircle2, Info } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface ReturnStatus {
  hasBag: boolean
  bagName?: string
  defaultAddress?: string
  hasPendingReturn?: boolean
  pendingReturn?: { method: string; status: string; requestedAt: string } | null
}

const fetcher = (url: string) => fetch(url).then((r) => r.json())

/** Estado de la etiqueta de Correos de la reserva en curso (la misma que ve la socia en su panel). */
interface LabelInfo {
  available?: boolean
}

const SLOTS = [
  { value: "09:00-14:00", label: "Mañana (9:00 - 14:00)", labelEn: "Morning (9:00 - 14:00)" },
  { value: "14:00-19:00", label: "Tarde (14:00 - 19:00)", labelEn: "Afternoon (14:00 - 19:00)" },
]

export function ReturnBagDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onDone?: () => void
}) {
  useTr()
  const { toast } = useToast()
  const [status, setStatus] = useState<ReturnStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [method, setMethod] = useState<"pickup" | "dropoff">("pickup")
  const [pickupDate, setPickupDate] = useState("")
  const [pickupSlot, setPickupSlot] = useState(SLOTS[0].value)
  const [address, setAddress] = useState("")
  const [tracking, setTracking] = useState("")
  const [note, setNote] = useState("")
  const [labelAvailable, setLabelAvailable] = useState<boolean | null>(null)

  useEffect(() => {
    if (!open) return
    setLabelAvailable(null)
    fetcher("/api/user/return-label?info=1")
      .then((data: LabelInfo) => setLabelAvailable(!!data?.available))
      .catch(() => setLabelAvailable(false))
    setLoading(true)
    fetcher("/api/user/returns")
      .then((data: ReturnStatus) => {
        setStatus(data)
        if (data.defaultAddress) setAddress(data.defaultAddress)
      })
      .finally(() => setLoading(false))
  }, [open])

  const minDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0]

  const handleSubmit = async () => {
    if (method === "pickup" && (!pickupDate || !address.trim())) {
      toast({ title: tr("Faltan datos", "Missing details"), description: tr("Indica fecha y dirección de recogida.", "Enter the pick-up date and address."), variant: "destructive" })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch("/api/user/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          method === "pickup"
            ? { method, pickupDate, pickupSlot, address: address.trim(), note: note.trim() || undefined }
            : { method, tracking: tracking.trim() || undefined, note: note.trim() || undefined },
        ),
      })
      const json = await res.json()
      if (res.ok && json.success) {
        toast({ title: tr("Devolución solicitada", "Return requested"), description: trMsg(json.message ?? "") })
        onOpenChange(false)
        onDone?.()
      } else {
        toast({ title: tr("No se pudo solicitar", "We couldn't request it"), description: tr(json.error || "Inténtalo de nuevo.", apiEn(json.error) ?? "Please try again."), variant: "destructive" })
      }
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? trMsg(e.message) : "Error", variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-indigo-dark">{tr("Devolver bolso", "Return bag")}</DialogTitle>
          <DialogDescription>
            {status?.bagName ? tr(`Estás devolviendo ${status.bagName}.`, `You're returning ${status.bagName}.`) : tr("Programa la devolución de tu bolso.", "Schedule the return of your bag.")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : status?.hasPendingReturn ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
            <p className="text-sm text-slate-700">
              {tr("Ya tienes una devolución solicitada", "You already have a return requested")}
              {status.pendingReturn?.method === "pickup" ? tr(" (recogida a domicilio)", "(home pick-up)") : tr(" (entrega en punto)", "(drop-off point)")}{tr(". Nuestro equipo de logística la está gestionando.", ". Our logistics team is handling it.")}
            </p>
          </div>
        ) : !status?.hasBag ? (
          <p className="py-6 text-center text-sm text-slate-600">{tr("No tienes ningún bolso pendiente de devolver.", "You have no bag waiting to be returned.")}</p>
        ) : (
          <div className="space-y-4">
            {/* La etiqueta se descarga e imprime desde el panel; ya no va dentro del paquete */}
            <div className="flex gap-2 rounded-md bg-rose-nude/50 p-3 text-xs text-indigo-dark">
              <Info className="h-4 w-4 shrink-0" />
              {labelAvailable ? (
                <span>
                  {tr("Antes de la recogida o la entrega, descarga e imprime tu etiqueta de devolución y pégala en el paquete.", "Before the pick-up or drop-off, download and print your return label and stick it on the parcel.")}{" "}
                  <a href="/api/user/return-label?download=1" download className="font-medium underline">
                    {tr("Descargar etiqueta (PDF)", "Download label (PDF)")}
                  </a>
                  {tr(". También la tienes en tu panel, en «Tu etiqueta de devolución».", ". You'll also find it on your dashboard, under “Your return label”.")}
                </span>
              ) : (
                <span>
                  {tr("Tendrás que imprimir la etiqueta de devolución y pegarla en el paquete. La encontrarás en tu panel, en «Tu etiqueta de devolución». Si aún no aparece, escríbenos a info@semzoprive.com y te la enviamos.", "You'll need to print the return label and stick it on the parcel. You'll find it on your dashboard, under “Your return label”. If it isn't there yet, write to info@semzoprive.com and we'll send it to you.")}
                </span>
              )}
            </div>

            {/* Selector de método */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMethod("pickup")}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-sm transition-colors ${
                  method === "pickup"
                    ? "border-indigo-dark bg-indigo-dark/5 text-indigo-dark"
                    : "border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                <Home className="h-5 w-5" />
                {tr("Recogida a domicilio", "Home pick-up")}
              </button>
              <button
                type="button"
                onClick={() => setMethod("dropoff")}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-sm transition-colors ${
                  method === "dropoff"
                    ? "border-indigo-dark bg-indigo-dark/5 text-indigo-dark"
                    : "border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                <Package className="h-5 w-5" />
                {tr("Entrega en punto", "Drop-off point")}
              </button>
            </div>

            {method === "pickup" ? (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="pickup-date">{tr("Fecha de recogida", "Pick-up date")}</Label>
                  <Input
                    id="pickup-date"
                    type="date"
                    min={minDate}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>{tr("Franja horaria", "Time slot")}</Label>
                  <Select value={pickupSlot} onValueChange={setPickupSlot}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SLOTS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {tr(s.label, s.labelEn)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="pickup-address">{tr("Dirección de recogida", "Pick-up address")}</Label>
                  <Textarea
                    id="pickup-address"
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={tr("Calle, número, código postal, ciudad", "Street, number, postcode, city")}
                  />
                </div>
              </>
            ) : (
              <div className="grid gap-2">
                <Label htmlFor="tracking">{tr("Nº de seguimiento (opcional)", "Tracking number (optional)")}</Label>
                <Input
                  id="tracking"
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  placeholder={tr("Lo recibes al entregar el paquete", "You get it when you hand in the parcel")}
                />
                <p className="text-xs text-slate-500">
                  {tr("Lleva el paquete con la etiqueta incluida a tu punto de mensajería más cercano.", "Take the parcel with its label to your nearest courier point.")}
                </p>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="return-note">{tr("Nota (opcional)", "Note (optional)")}</Label>
              <Textarea
                id="return-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tr("Instrucciones para portería, horario preferente, etc.", "Instructions for the concierge, preferred time, etc.")}
              />
            </div>
          </div>
        )}

        {status?.hasBag && !status?.hasPendingReturn && !loading && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              {tr("Cancelar", "Cancel")}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
            >
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {method === "pickup" ? tr("Solicitar recogida", "Request pick-up") : tr("Confirmar devolución", "Confirm return")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
