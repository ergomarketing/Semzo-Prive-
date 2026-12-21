"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { dateLocale, tr } from "@/lib/tr"
import { useState } from "react"
import useSWR from "swr"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ColeccionaAutochargeBox } from "@/app/components/colecciona-autocharge-box"
import { WeeklyAuthorizationCheck } from "@/app/components/weekly-authorization-check"
import { ColeccionaPurchaseDialog, type PurchaseConfirmation } from "@/app/components/colecciona-purchase-dialog"
import { getAmountDue, getAppliedCredit, getMaxCredit } from "@/lib/ownership-credit"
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
import { Repeat, Heart, FileCheck, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const fetcher = (url: string) => fetch(url).then((r) => r.json())

interface MyBagData {
  hasBag: boolean
  weekly_authorization_required?: boolean
  bag?: {
    id: string
    name: string
    brand: string
    image_url: string | null
    purchase_price: number | null
    authenticity_certificate_url: string | null
  }
  ownership?: {
    mode: "discover" | "collect"
    accumulated: number
    purchase_price_snapshot: number | null
  }
}

const formatEUR = (value: number) =>
  new Intl.NumberFormat(dateLocale(), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)

export function MyBagCard() {
  useTr()
  const { data, isLoading, mutate } = useSWR<MyBagData>("/api/user/my-bag", fetcher)
  const router = useRouter()
  const { toast } = useToast()
  const [busy, setBusy] = useState<null | "complete" | "cancel" | "convert">(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmConvert, setConfirmConvert] = useState(false)
  const [weeklyAccepted, setWeeklyAccepted] = useState(false)
  const [confirmPurchase, setConfirmPurchase] = useState(false)

  const handleComplete = async (payload: PurchaseConfirmation) => {
    setBusy("complete")
    try {
      // El pago se hace en Stripe Checkout (tarjeta u otros métodos según importe).
      // La venta se cierra al volver, en /post-checkout/colecciona.
      const res = await fetch("/api/user/ownership/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.url) {
        window.location.href = json.url
        return
      } else {
        // Si el importe cambio o falta algo, se cierra el diálogo para que la socia lo vuelva a abrir y lo revise
        if (json.code === "amount_mismatch" || json.code === "condition_report_missing") setConfirmPurchase(false)
        toast({
          title: tr("No se pudo completar la compra", "We couldn't complete the purchase"),
          description: tr(json.error || "Inténtalo de nuevo.", apiEn(json.error) ?? "Please try again."),
          variant: "destructive",
        })
      }
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? trMsg(err.message) : tr("Error desconocido", "Unknown error"),
        variant: "destructive",
      })
    } finally {
      setBusy(null)
    }
  }

  const handleCancel = async () => {
    setBusy("cancel")
    setConfirmCancel(false)
    try {
      const res = await fetch("/api/user/ownership/cancel-collect", { method: "POST" })
      const json = await res.json()
      if (res.ok && json.success) {
        toast({
          title: tr("Compra cancelada", "Purchase cancelled"),
          description: tr("Has renunciado a esta compra. Tu crédito acumulado se mantiene y ya puedes cambiar de bolso.", "You've given up this purchase. Your accumulated credit is kept and you can now change bags."),
        })
        mutate()
      } else {
        toast({
          title: "Error",
          description: tr(json.error || "No se pudo cancelar.", apiEn(json.error) ?? "We couldn't cancel."),
          variant: "destructive",
        })
      }
    } finally {
      setBusy(null)
    }
  }

  const handleConvert = async (bagId: string) => {
    setBusy("convert")
    setConfirmConvert(false)
    try {
      const res = await fetch("/api/user/ownership/convert-to-collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bag_id: bagId, autochargeAccepted: weeklyAccepted }),
      })
      const json = await res.json()
      if (res.ok && json.success) {
        toast({
          title: tr("Modo Colecciona activado", "Colecciona Mode activated"),
          description: tr("Tus cuotas pagadas y las nuevas suman hacia la compra.", "The fees you've paid and the new ones count towards the purchase."),
        })
        mutate()
      } else if (res.status === 409 && json.code === "already_collect") {
        toast({
          title: tr("Ya estás en Modo Colecciona", "You're already in Colecciona Mode"),
          description: tr("Este bolso ya suma hacia la compra. No se ha cambiado nada.", "This bag is already counting towards the purchase. Nothing has changed."),
        })
        mutate()
      } else {
        toast({
          title: "Error",
          description: tr(json.error || "No se pudo activar.", apiEn(json.error) ?? "We couldn't activate it."),
          variant: "destructive",
        })
      }
    } finally {
      setBusy(null)
    }
  }

  if (isLoading) {
    return (
      <Card className="border-slate-200">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </CardContent>
      </Card>
    )
  }

  if (!data?.hasBag || !data.bag) {
    return null // No mostrar nada si no hay bolso en posesion
  }

  const { bag, ownership } = data
  const mode = ownership?.mode ?? "discover"
  const accumulated = ownership?.accumulated ?? 0
  const targetPrice = ownership?.purchase_price_snapshot ?? bag.purchase_price ?? 0
  const appliedCredit = getAppliedCredit(accumulated, targetPrice)
  const amountDue = getAmountDue(accumulated, targetPrice)
  const maxCredit = getMaxCredit(targetPrice)
  const progressPct = maxCredit > 0 ? Math.min((appliedCredit / maxCredit) * 100, 100) : 0

  return (
    <Card className="overflow-hidden border-slate-200">
      <CardContent className="p-0">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
          {/* Imagen del bolso */}
          <div className="relative aspect-square bg-rose-nude/40 md:aspect-auto">
            {bag.image_url ? (
              <Image
                src={bag.image_url || "/placeholder.svg"}
                alt={`${bag.brand} ${bag.name}`}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 260px"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400">{tr("Sin imagen", "No image")}</div>
            )}
            {/* Badge de modo flotante */}
            <div className="absolute left-3 top-3">
              {mode === "collect" ? (
                <Badge className="bg-indigo-dark text-white hover:bg-indigo-dark gap-1">
                  <Heart className="h-3 w-3" />
                  {tr("Modo Colecciona", "Colecciona Mode")}
                </Badge>
              ) : (
                <Badge className="bg-white text-indigo-dark border border-indigo-dark/20 hover:bg-white gap-1">
                  <Repeat className="h-3 w-3" />
                  {tr("Modo Descubre", "Discover Mode")}
                </Badge>
              )}
            </div>
          </div>

          {/* Contenido */}
          <div className="flex flex-col justify-between p-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500">{tr("Tu bolso actual", "Your current bag")}</p>
              <h3 className="mt-1 font-serif text-2xl text-indigo-dark">{bag.brand}</h3>
              <p className="text-sm text-slate-600">{bag.name}</p>
            </div>

            {/* Vista MODO COLECCIONA */}
            {mode === "collect" && targetPrice > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="text-sm text-slate-600">{tr("Crédito acumulado", "Accumulated credit")}</span>
                  <span className="font-serif text-base text-indigo-dark">
                    {formatEUR(accumulated)} <span className="text-slate-400">{tr("/ descuento máx.", "/ max. discount")}{" "}{formatEUR(maxCredit)}</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-rose-nude">
                  <div
                    className="h-full rounded-full bg-indigo-dark transition-all duration-700"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {tr("Cada cuota suma crédito. Al comprar, el crédito descuenta hasta el 40 % del precio del bolso (", "Every fee adds credit. When you buy, the credit takes up to 40% off the price of the bag (")}
                  {formatEUR(targetPrice)}{tr("). Si compras hoy, pagarías", "). If you buy today, you'd pay")}{" "}{formatEUR(amountDue)}{tr(". El crédito que no uses sigue siendo tuyo.", ". Any credit you don't use is still yours.")}
                </p>

                <ColeccionaAutochargeBox />

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    onClick={() => {
                      setConfirmPurchase(true)
                    }}
                    disabled={busy !== null}
                    className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
                  >
                    {busy === "complete" ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {tr("Procesando...", "Processing...")}
                      </>
                    ) : (
                      tr("Hacerlo mío ahora", "Make it mine now")
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setConfirmCancel(true)}
                    disabled={busy !== null}
                    className="border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    {tr("Renunciar y cambiar", "Give up and change")}
                  </Button>
                </div>

                {/* Certificado de autenticidad */}
                {bag.authenticity_certificate_url && (
                  <a
                    href={bag.authenticity_certificate_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-2 text-sm text-indigo-dark underline-offset-4 hover:underline"
                  >
                    <FileCheck className="h-4 w-4" />
                    {tr("Ver certificado de autenticidad", "View certificate of authenticity")}
                  </a>
                )}
              </div>
            )}

            {/* Vista MODO DESCUBRE */}
            {mode === "discover" && (
              <div className="mt-5">
                <p className="text-sm text-slate-600">
                  {tr("Disfrutas de este bolso como parte de tu suscripción. Cuando quieras, devuélvelo y elige otro.", "You enjoy this bag as part of your subscription. Whenever you like, return it and choose another.")}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    onClick={() => router.push("/catalog")}
                    className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
                  >
                    {tr("Cambiar bolso", "Change bag")}
                  </Button>
                  {bag.purchase_price != null && bag.purchase_price > 0 && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setWeeklyAccepted(false)
                        setConfirmConvert(true)
                      }}
                      disabled={busy !== null}
                      className="border-indigo-dark/30 text-indigo-dark hover:bg-rose-nude/50"
                    >
                      {busy === "convert" ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Heart className="mr-2 h-4 w-4" />
                      )}
                      {tr("Convertir en mío", "Make it mine")}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>

      {/* Compra: importes, contrato, Anexo I y aceptaciones (todo se ve antes de pagar) */}
      <ColeccionaPurchaseDialog
        open={confirmPurchase}
        onOpenChange={setConfirmPurchase}
        busy={busy === "complete"}
        onConfirm={handleComplete}
      />

      {/* Confirmación: renunciar a Colecciona */}
      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("¿Renunciar a esta compra?", "Give up this purchase?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tr("Dejarás de ir a por este bolso. Tu crédito acumulado (", "You'll stop working towards this bag. Your accumulated credit (")}{formatEUR(accumulated)}{tr(") se mantiene y podrás usarlo en la compra de otro bolso mientras sigas siendo socia.", ") is kept and you can use it to buy another bag while you're still a member.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("Cancelar", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel} className="bg-rose-600 text-white hover:bg-rose-700">
              {tr("Sí, renunciar", "Yes, give it up")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmación: convertir a Colecciona */}
      <AlertDialog open={confirmConvert} onOpenChange={setConfirmConvert}>
        <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("¿Quieres hacer tuyo este bolso?", "Do you want to make this bag yours?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tr("Las cuotas de alquiler que ya has pagado en tu membresía actual se suman como crédito", "The rental fees you've already paid in your current membership are added as credit")}
              {bag.purchase_price ? tr(` para comprar este bolso (${formatEUR(bag.purchase_price)})`, ` to buy this bag (${formatEUR(bag.purchase_price)})`) : ""}{tr(", y cada cuota nueva que pagues también. El crédito descuenta hasta el 40 % del precio de venta. El bolso solo pasa a ser tuyo cuando finalizas la compra y pagas la diferencia; hasta entonces sigue siendo de SEMZO PRIVÉ.", ", and so is every new fee you pay. The credit takes up to 40% off the sale price. The bag only becomes yours when you complete the purchase and pay the difference; until then it still belongs to SEMZO PRIVÉ.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {data.weekly_authorization_required && (
            <WeeklyAuthorizationCheck checked={weeklyAccepted} onChange={setWeeklyAccepted} />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("Cancelar", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleConvert(bag.id)}
              disabled={data.weekly_authorization_required && !weeklyAccepted}
              className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
            >
              {tr("Sí, hacerlo mío", "Yes, make it mine")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
