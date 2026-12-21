"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { dateLocale, tr } from "@/lib/tr"
import { useState } from "react"
import useSWR from "swr"
import Image from "next/image"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import type { NextBagInfo } from "@/hooks/use-next-bag"

const fetcher = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))

const formatDay = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "long" })

/**
 * "Tu proximo bolso": reserva en cola (sale cuando recibimos la devolucion del actual), o aviso de que ya se puede
 * elegir uno (ultimos 7 dias del ciclo). No muestra nada si no aplica.
 */
export function NextBagCard() {
  useTr()
  const { data, mutate } = useSWR<NextBagInfo | null>("/api/user/next-bag", fetcher)
  const { toast } = useToast()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!data) return null

  const cancelQueued = async () => {
    setBusy(true)
    try {
      const res = await fetch("/api/user/next-bag", { method: "DELETE" })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(tr(json.error || "No se pudo cancelar", apiEn(json.error) ?? "We couldn't cancel"))
      toast({ title: tr("Próximo bolso cancelado", "Next bag cancelled"), description: tr("El bolso vuelve a estar disponible.", "The bag is available again.") })
      await mutate()
    } catch (err) {
      toast({
        variant: "destructive",
        title: tr("No se pudo cancelar", "We couldn't cancel"),
        description: err instanceof Error ? trMsg(err.message) : tr("Inténtalo de nuevo.", "Please try again."),
      })
    } finally {
      setBusy(false)
      setConfirmCancel(false)
    }
  }

  if (data.queued) {
    return (
      <Card className="border-rose-pastel/40">
        <CardContent className="p-5 flex items-center gap-4">
          {data.queued.imageUrl && (
            <div className="relative h-20 w-20 shrink-0 rounded bg-gray-50">
              <Image src={data.queued.imageUrl} alt={data.queued.bagLabel} fill className="object-contain p-1" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs tracking-widest uppercase text-slate-500">{tr("Tu próximo bolso", "Your next bag")}</p>
            <p className="font-serif text-lg text-indigo-dark truncate">{data.queued.bagLabel}</p>
            <p className="text-sm text-slate-600">
              {tr("Reservado para ti. Saldrá hacia tu casa en cuanto recibamos", "Reserved for you. It will leave for your home as soon as we receive")}
              {data.ongoing ? ` ${data.ongoing.bagLabel}` : tr(" el bolso que tienes ahora", "the bag you have now")}.
            </p>
          </div>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmCancel(true)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tr("Cancelar", "Cancel")}
          </Button>
        </CardContent>

        <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{tr("¿Cancelar tu próximo bolso?", "Cancel your next bag?")}</AlertDialogTitle>
              <AlertDialogDescription>
                {data.queued.bagLabel}{" "}{tr("volverá a estar disponible para otras socias. Si lo reservaste con un Pase de Bolso, el pase se te devuelve.", "will be available to other members again. If you reserved it with a Bag Pass, the pass is returned to you.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{tr("Mantenerlo", "Keep it")}</AlertDialogCancel>
              <AlertDialogAction onClick={cancelQueued}>{tr("Sí, cancelar", "Yes, cancel")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>
    )
  }

  if (data.canQueue) {
    return (
      <Card className="border-rose-pastel/40 bg-rose-pastel/10">
        <CardContent className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="font-serif text-lg text-indigo-dark">{tr("Ya puedes elegir tu próximo bolso", "You can now choose your next bag")}</p>
            <p className="text-sm text-slate-600">
              {tr("Resérvalo ahora y saldrá hacia ti en cuanto recibamos el que tienes.", "Reserve it now and it will be on its way as soon as we receive the one you have.")}
            </p>
          </div>
          <Button asChild className="shrink-0">
            <Link href="/catalog">{tr("Elegir mi próximo bolso", "Choose my next bag")}</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (data.hasBagInHand && data.reason === "window_closed" && data.windowOpensAt) {
    return (
      <p className="text-sm text-slate-500">
        {tr("A partir del", "From")}{" "}{formatDay(data.windowOpensAt)}{" "}{tr("podrás elegir tu próximo bolso. Te lo enviaremos en cuanto recibamos el que tienes ahora.", "you'll be able to choose your next bag. We'll send it as soon as we receive the one you have now.")}
      </p>
    )
  }

  return null
}
