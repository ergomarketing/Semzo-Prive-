"use client"

import { apiEn } from "@/lib/api-messages"
import { useLocale } from "@/providers/IntlProvider"
import { useTr } from "@/app/hooks/useTr"
import { dateLocale, tr } from "@/lib/tr"
import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LegalDoc } from "@/app/components/legal-doc"
import type { DocBlock } from "@/lib/colecciona-legal"

interface PurchasePreview {
  ready: boolean
  reason: "already_sold" | "condition_report_missing" | null
  bag_label: string
  amounts: { price: number; credit: number; due: number }
  needs_document: boolean
  conditions_accepted: boolean
  conditions_version: string
  contract_version: string
  annex_phrase: string
  contract_blocks: DocBlock[]
  annex_blocks: DocBlock[]
  withdrawal_blocks: DocBlock[]
  contract_blocks_en?: DocBlock[]
  annex_blocks_en?: DocBlock[]
  withdrawal_blocks_en?: DocBlock[]
  photos: string[]
}

export interface PurchaseConfirmation {
  expected_amount: number
  accepted_conditions: boolean
  accepted_contract: boolean
  accepted_annex: boolean
  document_number?: string
}

const formatEUR = (value: number) =>
  new Intl.NumberFormat(dateLocale(), { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(value)

/**
 * Pantalla de compra de Modo Colecciona. Muestra TODO antes de pagar: importes, contrato con los datos
 * de la socia, Anexo I (estado y fotos del bolso) y las aceptaciones: Condiciones del Programa (si faltan),
 * contrato y, en casilla SEPARADA, el estado del bolso. Sin las tres no se habilita el pago.
 */
export function ColeccionaPurchaseDialog({
  open,
  onOpenChange,
  onConfirm,
  busy,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (payload: PurchaseConfirmation) => void
  busy: boolean
}) {
  useTr()
  const isEnglish = useLocale().locale === "en"
  const [preview, setPreview] = useState<PurchasePreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [acceptedConditions, setAcceptedConditions] = useState(false)
  const [acceptedContract, setAcceptedContract] = useState(false)
  const [acceptedAnnex, setAcceptedAnnex] = useState(false)
  const [documentNumber, setDocumentNumber] = useState("")

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setPreview(null)
    setAcceptedConditions(false)
    setAcceptedContract(false)
    setAcceptedAnnex(false)
    setDocumentNumber("")
    fetch("/api/user/ownership/purchase-preview")
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (cancelled) return
        if (!res.ok) setError(tr(json.error || "No se pudo preparar la compra. Inténtalo de nuevo.", apiEn(json.error) ?? "We couldn't prepare the purchase. Please try again."))
        else setPreview(json as PurchasePreview)
      })
      .catch(() => !cancelled && setError(tr("No se pudo preparar la compra. Inténtalo de nuevo.", "We couldn't prepare the purchase. Please try again.")))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [open])

  const english = isEnglish && !!preview?.contract_blocks_en
  const needsConditions = !!preview && !preview.conditions_accepted
  const documentOk = !preview?.needs_document || documentNumber.trim().length >= 8
  const canPay =
    !!preview?.ready && acceptedContract && acceptedAnnex && (!needsConditions || acceptedConditions) && documentOk && !busy

  // Lo que falta para habilitar "Continuar al pago" (antes el boton quedaba gris sin explicar por que).
  const pending: string[] = []
  if (preview?.ready) {
    if (!documentOk) pending.push(tr("escribir tu DNI o NIE", "enter your DNI or NIE"))
    if (needsConditions && !acceptedConditions) pending.push(tr("aceptar las Condiciones del Programa", "accept the Programme Terms"))
    if (!acceptedContract) pending.push(tr("aceptar el contrato de compraventa", "accept the sales contract"))
    if (!acceptedAnnex) pending.push(tr("aceptar el estado del bolso", "accept the bag's condition"))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl text-indigo-dark">
            {tr("Confirmar compra", "Confirm purchase")}{preview?.bag_label ? ` de ${preview.bag_label}` : ""}
          </DialogTitle>
          <DialogDescription>
            {tr("Revisa el contrato y el estado del bolso. En la siguiente pantalla elegirás cómo pagar.", "Review the contract and the bag's condition. On the next screen you'll choose how to pay.")}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />{" "}{tr("Preparando tu compra…", "Preparing your purchase…")}
          </div>
        )}

        {error && <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

        {preview && !preview.ready && (
          <p className="rounded-md bg-rose-nude/40 p-4 text-sm text-slate-700">
            {preview.reason === "already_sold"
              ? tr("Este bolso ya ha sido vendido.", "This bag has already been sold.")
              : tr("Estamos terminando la ficha del estado de tu bolso. Te avisaremos en cuanto puedas completar la compra.", "We're finishing the condition report for your bag. We'll let you know as soon as you can complete the purchase.")}
          </p>
        )}

        {preview?.ready && (
          <div className="space-y-5">
            <dl className="space-y-1 rounded-lg border border-slate-200 p-4 text-sm text-slate-600">
              <div className="flex justify-between">
                <dt>{tr("Precio del bolso (IVA incluido)", "Bag price (VAT included)")}</dt>
                <dd>{formatEUR(preview.amounts.price)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{tr("Crédito Colecciona aplicado", "Colecciona credit applied")}</dt>
                <dd>- {formatEUR(preview.amounts.credit)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 font-medium text-indigo-dark">
                <dt>{tr("Importe final (IVA incluido)", "Final amount (VAT included)")}</dt>
                <dd>{formatEUR(preview.amounts.due)}</dd>
              </div>
            </dl>

            <details className="rounded-lg border border-slate-200 p-4">
              <summary className="cursor-pointer font-medium text-indigo-dark">
                {tr("Contrato de compraventa (", "Sales contract (")}{preview.contract_version})
              </summary>
              <div className="mt-3 max-h-80 overflow-y-auto pr-2">
                {english && <p className="mb-3 rounded-md bg-rose-nude/20 px-3 py-2 text-xs">Translation for your convenience. The contract you accept and receive is the Spanish one.</p>}
                <LegalDoc blocks={english ? preview.contract_blocks_en! : preview.contract_blocks} compact />
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <LegalDoc blocks={english ? preview.withdrawal_blocks_en! : preview.withdrawal_blocks} compact />
                </div>
              </div>
            </details>

            <section className="rounded-lg border border-rose-pastel/60 bg-rose-nude/20 p-4">
              <h3 className="mb-3 font-serif text-lg text-indigo-dark">{tr("Anexo I · Estado del bolso", "Annex I · Condition of the bag")}</h3>
              <LegalDoc blocks={(english ? preview.annex_blocks_en! : preview.annex_blocks).slice(0, 3)} compact />
              {preview.photos.length > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {preview.photos.slice(0, 8).map((src, index) => (
                    <a key={index} href={src} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={tr(`Foto ${index + 1} de ${preview.bag_label}`, `Photo ${index + 1} of ${preview.bag_label}`)}
                        className="aspect-square w-full rounded-md object-cover"
                      />
                    </a>
                  ))}
                </div>
              )}
            </section>

            {preview.needs_document && (
              <div className="rounded-lg border border-slate-200 p-4">
                <Label htmlFor="colecciona-document" className="text-indigo-dark">
                  {tr("DNI o NIE para tu factura", "DNI or NIE for your invoice")}
                </Label>
                <Input
                  id="colecciona-document"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="12345678Z"
                  autoComplete="off"
                  className="mt-1 max-w-xs uppercase"
                />
                <p className="mt-1 text-xs text-slate-500">
                  {tr("La factura de una compra de este importe debe identificarte. Se guarda en tu perfil.", "The invoice for a purchase of this amount must identify you. It's saved in your profile.")}
                </p>
              </div>
            )}

            <div className="space-y-3">
              {needsConditions && (
                <label className="flex items-start gap-3 text-sm text-slate-700">
                  <Checkbox
                    checked={acceptedConditions}
                    onCheckedChange={(v) => setAcceptedConditions(v === true)}
                    className="mt-0.5"
                  />
                  <span>
                    {tr("He leído y acepto las", "I have read and accept the")}{" "}
                    <a href="/colecciona/condiciones" target="_blank" rel="noopener noreferrer" className="underline">
                      {tr("Condiciones del Programa Colecciona (", "Colecciona Programme Terms (")}{preview.conditions_version})
                    </a>
                    .
                  </span>
                </label>
              )}
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <Checkbox
                  checked={acceptedContract}
                  onCheckedChange={(v) => setAcceptedContract(v === true)}
                  className="mt-0.5"
                />
                <span>
                  {tr("He leído y acepto el contrato de compraventa (", "I have read and accept the sales contract (")}{preview.contract_version}{tr("), incluido mi derecho de desistimiento de 14 días.", "), including my 14-day right of withdrawal.")}
                </span>
              </label>
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <Checkbox
                  checked={acceptedAnnex}
                  onCheckedChange={(v) => setAcceptedAnnex(v === true)}
                  className="mt-0.5"
                />
                <span>{preview.annex_phrase}</span>
              </label>
            </div>
          </div>
        )}

        {preview?.ready && pending.length > 0 && !busy && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            {tr("Para continuar al pago falta:", "To continue to payment you still need to:")}{" "}{pending.join(", ")}.
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {tr("Cancelar", "Cancel")}
          </Button>
          {preview?.ready && (
            <Button
              disabled={!canPay}
              onClick={() =>
                onConfirm({
                  expected_amount: preview.amounts.due,
                  accepted_conditions: acceptedConditions || preview.conditions_accepted,
                  accepted_contract: acceptedContract,
                  accepted_annex: acceptedAnnex,
                  ...(preview.needs_document ? { document_number: documentNumber.trim() } : {}),
                })
              }
              className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {tr("Continuar al pago ·", "Continue to payment ·")}{" "}{formatEUR(preview.amounts.due)}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
