"use client"

import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { dateLocale, tr } from "@/lib/tr"
import type React from "react"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { useAuth } from "../../../hooks/useAuth"
import { getSupabaseBrowser } from "../../../lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/panel/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  Calendar,
  Package,
  MapPin,
  Clock,
  AlertCircle,
  Loader2,
  Truck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Crown,
} from "lucide-react"
import Image from "next/image"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { ReturnBagDialog } from "@/app/components/return-bag-dialog"

interface Bag {
  id: string
  name: string
  brand: string
  image_url: string
  price: number
  monthly_price?: number
  price_essentiel?: number
  price_signature?: number
  price_prive?: number
  description?: string
  status: string
}

interface ReservationDetails {
  id: string
  user_id: string
  bag_id: string
  start_date: string
  end_date: string
  status: string
  created_at: string
  total_amount?: number
  membership_type?: string
  notes?: string
  shipping_address?: string
  shipping_city?: string
  shipping_postal_code?: string
  shipping_phone?: string
  bags: Bag
  profiles?: {
    id: string
    full_name: string
    email: string
    phone: string
    membership_type: string
    membership_status: string
  }
}

const statusConfig: Record<string, { label: string; labelEn: string; color: string; icon: React.ReactNode }> = {
  pending: { label: "Pendiente", labelEn: "Pending", color: "bg-yellow-100 text-yellow-800", icon: <Clock className="h-4 w-4" /> },
  confirmed: { label: "Confirmada", labelEn: "Confirmed", color: "bg-blue-100 text-blue-800", icon: <CheckCircle2 className="h-4 w-4" /> },
  active: { label: "En curso", labelEn: "Active", color: "bg-green-100 text-green-800", icon: <Package className="h-4 w-4" /> },
  shipped: { label: "Enviado", labelEn: "Shipped", color: "bg-purple-100 text-purple-800", icon: <Truck className="h-4 w-4" /> },
  delivered: { label: "Entregado", labelEn: "Delivered", color: "bg-green-100 text-green-800", icon: <CheckCircle2 className="h-4 w-4" /> },
  returning: {
    label: "En devolución", labelEn: "Being returned",
    color: "bg-orange-100 text-orange-800",
    icon: <RefreshCw className="h-4 w-4" />,
  },
  completed: { label: "Completada", labelEn: "Completed", color: "bg-slate-100 text-slate-600", icon: <CheckCircle2 className="h-4 w-4" /> },
  cancelled: { label: "Cancelada", labelEn: "Cancelled", color: "bg-[#fff0f3] text-[#1a1a4b]", icon: <XCircle className="h-4 w-4" /> },
  queued: { label: "Próximo bolso (en cola)", labelEn: "Next bag (queued)", color: "bg-[#b08d57]/15 text-[#7a5f33]", icon: <Clock className="h-4 w-4" /> },
  overdue: { label: "Devolución pendiente", labelEn: "Return pending", color: "bg-red-100 text-red-800", icon: <Clock className="h-4 w-4" /> },
}

const membershipLabels: Record<string, { label: string; color: string }> = {
  signature: { label: "Signature", color: "bg-[#b08d57]/15 text-[#7a5f33]" },
  prive: { label: "Privé", color: "bg-[#b08d57]/15 text-[#7a5f33]" },
  essentiel: { label: "L'Essentiel", color: "bg-[#b08d57]/15 text-[#7a5f33]" },
  free: { label: "Free", color: "bg-slate-100 text-slate-600" },
  petite: { label: "Petite", color: "bg-[#b08d57]/15 text-[#7a5f33]" },
}

export default function ReservationDetailsPage() {
  useTr()
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const [reservation, setReservation] = useState<ReservationDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [returnDialogOpen, setReturnDialogOpen] = useState(false)

  const reservationId = params?.id as string
  const supabase = getSupabaseBrowser()

  useEffect(() => {
    const fetchReservationDetails = async () => {
      if (!user) {
        setLoading(false)
        return
      }

      try {
        console.log("[ReservationDetails] Fetching reservation:", reservationId)

        const { data, error } = await supabase
          .from("reservations")
          .select(`
            *,
            bags (
              id,
              name,
              brand,
              image_url,
              price,
              monthly_price,
              price_essentiel,
              price_signature,
              price_prive,
              description,
              status
            )
          `)
          .eq("id", reservationId)
          .eq("user_id", user.id)
          .single()

        if (error) {
          console.error("[ReservationDetails] Error fetching reservation:", error)
          if (error.code === "PGRST116") {
            setError(tr("Reserva no encontrada. Es posible que haya sido eliminada.", "Booking not found. It may have been deleted."))
          } else {
            setError(tr(`No se pudo cargar la reserva: ${error.message || "Error desconocido"}`, `We couldn't load the booking: ${error.message || "Unknown error"}`))
          }
          setLoading(false)
          return
        }

        if (!data) {
          console.error("[ReservationDetails] No data returned")
          setError(tr("Reserva no encontrada", "Booking not found"))
          setLoading(false)
          return
        }

        if (!data.bags) {
          console.error("[ReservationDetails] Bag data missing")
          setError(tr("Información del bolso no disponible", "Bag information not available"))
          setLoading(false)
          return
        }

        // profiles: solo datos de contacto
        const { data: profileData } = await supabase
          .from("profiles")
          .select("id, full_name, email, phone")
          .eq("id", user.id)
          .single()

        // membership_type y status de user_memberships (FUENTE DE VERDAD)
        const { data: membershipData } = await supabase
          .from("user_memberships")
          .select("membership_type, status")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()

        const enrichedData = {
          ...data,
          profiles: {
            ...profileData,
            membership_type: membershipData?.membership_type || null,
            membership_status: membershipData?.status || null,
          },
        }

        console.log("[ReservationDetails] Reservation loaded:", enrichedData)
        setReservation(enrichedData as ReservationDetails)
      } catch (err) {
        console.error("[ReservationDetails] Unexpected error:", err)
        setError(tr("Error inesperado al cargar la reserva", "Unexpected error while loading the booking"))
      } finally {
        setLoading(false)
      }
    }

    fetchReservationDetails()
  }, [user, reservationId, supabase])

  const handleCancelReservation = async () => {
    if (!reservation || !user) return

    setCancelling(true)
    try {
      const response = await fetch(`/api/user/reservations/${reservation.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": user.id,
        },
        body: JSON.stringify({
          status: "cancelled",
          cancellation_reason: "Cancelado por el usuario",
        }),
      })

      if (response.ok) {
        setReservation((prev) => (prev ? { ...prev, status: "cancelled" } : null))
        // Wait a moment before redirect to ensure state is updated
        setTimeout(() => {
          router.push("/dashboard/reservas")
        }, 500)
      } else {
        const data = await response.json()
        setError(tr(data.error || "No se pudo cancelar la reserva", apiEn(data.error) ?? "We couldn't cancel the booking"))
      }
    } catch (err) {
      console.error("Error cancelling reservation:", err)
      setError(tr("Error al cancelar la reserva", "Error cancelling the booking"))
    } finally {
      setCancelling(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(dateLocale(), {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }

  const getMembershipPrice = () => {
    const membershipType = reservation?.membership_type || reservation?.profiles?.membership_type || "free"

    // Si tiene membresía activa, está incluido
    if (membershipType === "signature" || membershipType === "prive" || membershipType === "essentiel") {
      return { price: 0, included: true }
    }

    return { price: reservation?.total_amount || 0, included: false }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin h-8 w-8 text-slate-600" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card className="border-[#f4c4cc] bg-[#fff0f3]">
          <CardContent className="flex flex-col items-center gap-4 py-8">
            <AlertCircle className="h-12 w-12 text-[#1a1a4b]" />
            <div className="text-center">
              <h3 className="font-semibold text-[#1a1a4b]">{tr("Error al cargar la reserva", "Error loading the booking")}</h3>
              <p className="text-[#1a1a4b]/70 mt-1">{error}</p>
            </div>
            <Button
              variant="outline"
              onClick={() => router.push("/dashboard/reservas")}
              className="mt-4 border-[#1a1a4b] text-[#1a1a4b] hover:bg-[#1a1a4b] hover:text-white"
            >
              {tr("Volver a Reservas", "Back to Bookings")}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!reservation) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-8">
            <AlertCircle className="h-12 w-12 text-slate-400" />
            <p className="text-slate-600">{tr("Reserva no encontrada", "Booking not found")}</p>
            <Button variant="outline" onClick={() => router.push("/dashboard/reservas")}>
              {tr("Volver a Reservas", "Back to Bookings")}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const status = statusConfig[reservation.status] || statusConfig.pending
  const canCancel = ["pending", "confirmed"].includes(reservation.status)
  const canReturn = ["active", "shipped", "delivered", "in_use", "overdue"].includes(reservation.status)
  const priceInfo = getMembershipPrice()

  const membershipType = reservation.membership_type || reservation.profiles?.membership_type || "free"
  const membershipInfo = membershipLabels[membershipType.toLowerCase()] || membershipLabels.free

  // Duracion real esperada del alquiler segun plan:
  // - Petite: 7 dias por bolso (alquiler semanal con pase)
  // - L'Essentiel / Signature / Prive: 30 dias por bolso
  const isPetiteReservation = membershipType.toLowerCase() === "petite"
  const expectedRentalDays = isPetiteReservation ? 7 : 30

  // El conteo oficial empieza al recibir el bolso (delivered_at en shipments).
  // Aproximamos: si la reserva esta "shipped" o "active"/"delivered" => ya entregada.
  const deliveryDoneStatuses = ["shipped", "active", "delivered", "in_use", "returning"]
  const alreadyDelivered = deliveryDoneStatuses.includes(reservation.status)
  const deliveredAt: string | null =
    (reservation as any).delivered_at ||
    (reservation as any).shipments?.delivered_at ||
    null

  return (
    <div className="max-w-4xl mx-auto">
      <Button variant="ghost" onClick={() => router.push("/dashboard/reservas")} className="mb-6 -ml-2">
        <ArrowLeft className="h-4 w-4 mr-2" />
        {tr("Volver a Reservas", "Back to Bookings")}
      </Button>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Información principal */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-2xl">{tr("Detalles de la reserva", "Booking details")}</CardTitle>
                <Badge className={status.color}>
                  {status.icon}
                  <span className="ml-1">{tr(status.label, status.labelEn)}</span>
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Bolso */}
              <div className="flex gap-4">
                <div className="relative w-24 h-24 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0">
                  {reservation.bags?.image_url ? (
                    <Image
                      src={reservation.bags.image_url || "/placeholder.svg"}
                      alt={tr(reservation.bags.name || "Bolso", apiEn(reservation.bags.name) ?? "Bag")}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <Package className="h-8 w-8 text-slate-400" />
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-serif text-2xl text-indigo-dark">{tr(reservation.bags?.name || "Bolso", apiEn(reservation.bags?.name) ?? "Bag")}</h3>
                  <p className="text-slate-600">{tr(reservation.bags?.brand || "Marca", apiEn(reservation.bags?.brand) ?? "Brand")}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className={`${membershipInfo.color} border-transparent`}>
                      <Crown className="h-3 w-3 mr-1" />
                      {membershipInfo.label}
                    </Badge>
                    {priceInfo.included && (
                      <span className="text-xs font-medium text-[#7a5f33]">{tr("Incluido en tu membresía", "Included in your membership")}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Periodo de la reserva del bolso (NO de la membresia) */}
              <div className="rounded-xl border border-[#b08d57]/20 bg-[#b08d57]/[0.07] p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Package className="h-4 w-4 text-[#b08d57]" />
                  <h4 className="font-serif text-lg text-indigo-dark">{tr("Periodo de tu reserva", "Your booking period")}</h4>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg border border-[#b08d57]/20 bg-white p-2">
                      <Calendar className="h-5 w-5 text-[#b08d57]" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">
                        {alreadyDelivered ? tr("Recibido el", "Received on") : tr("Fecha de inicio prevista", "Expected start date")}
                      </p>
                      <p className="font-medium text-slate-900">
                        {formatDate(deliveredAt || reservation.start_date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg border border-[#b08d57]/20 bg-white p-2">
                      <Calendar className="h-5 w-5 text-[#b08d57]" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">{tr("Fecha de devolución", "Return date")}</p>
                      <p className="font-medium text-slate-900">{formatDate(reservation.end_date)}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>{tr("Duración:", "Duration:")}</strong> {expectedRentalDays}{" "}{tr("días por bolso", "days per bag")}
                    {isPetiteReservation
                      ? tr(" (alquiler semanal con pase Petite)", "(weekly rental with a Petite pass)")
                      : tr(" (incluido en tu membresía)", "(included in your membership)")}
                    .{" "}
                    {alreadyDelivered
                      ? tr("El conteo empezó el día que recibiste el bolso.", "The count started the day you received the bag.")
                      : tr("El conteo de los días empieza el día que recibes el bolso, no desde que reservas.", "Days are counted from the day you receive the bag, not from when you book.")}
                  </p>
                </div>
              </div>

              {/* Dirección de envío */}
              {reservation.shipping_address && (
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-slate-100 rounded-lg">
                    <MapPin className="h-5 w-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">{tr("Dirección de envío", "Shipping address")}</p>
                    <p className="font-medium text-slate-900">{reservation.shipping_address}</p>
                    <p className="text-slate-600">
                      {reservation.shipping_postal_code} {reservation.shipping_city}
                    </p>
                  </div>
                </div>
              )}

              {/* Notas */}
              {reservation.notes && (
                <div className="p-4 bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">{tr("Notas", "Notes")}</p>
                  <p className="text-slate-700">{reservation.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Acciones */}
          {canReturn && (
            <Card>
              <CardContent className="py-4">
                <Button
                  className="w-full bg-[#1a1a4b] text-white hover:bg-[#1a1a4b]/90"
                  onClick={() => setReturnDialogOpen(true)}
                >
                  <Truck className="h-4 w-4 mr-2" />
                  {tr("Solicitar devolución del bolso", "Request bag return")}
                </Button>
                <p className="mt-2 text-center text-xs text-slate-500">
                  {tr("Elige recogida a domicilio o entrega en punto de mensajería. Avisaremos a nuestro equipo de logística al instante.", "Choose home pick-up or drop-off at a courier point. Our logistics team is notified straight away.")}
                </p>
              </CardContent>
            </Card>
          )}

          {canCancel && (
            <Card>
              <CardContent className="py-4">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full text-red-600 border-red-200 hover:bg-red-50 bg-transparent"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      {tr("Cancelar reserva", "Cancel booking")}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{tr("¿Cancelar esta reserva?", "Cancel this booking?")}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {tr("Esta acción no se puede deshacer. El bolso volverá a estar disponible para otros miembros.", "This can't be undone. The bag will become available to other members again.")}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{tr("No, mantener reserva", "No, keep booking")}</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleCancelReservation}
                        className="bg-red-600 hover:bg-red-700"
                        disabled={cancelling}
                      >
                        {cancelling ? "Cancelando..." : tr("Sí, cancelar", "Yes, cancel")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Resumen */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>{tr("Resumen", "Summary")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">{tr("Duración del alquiler", "Rental length")}</span>
                <span className="font-medium">{expectedRentalDays}{" "}{tr("días", "days")}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">{tr("Membresía", "Membership")}</span>
                <Badge className={membershipInfo.color} variant="outline">
                  {membershipInfo.label}
                </Badge>
              </div>
              <div className="border-t pt-4">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-900">{tr("Total", "Total")}</span>
                  <div className="text-right">
                    {priceInfo.included ? (
                      <div>
                        <span className="font-serif text-2xl text-indigo-dark">€0</span>
                        <p className="text-xs text-green-600">{tr("Incluido en membresía", "Included in membership")}</p>
                      </div>
                    ) : (
                      <span className="font-serif text-2xl text-indigo-dark">€{priceInfo.price}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t">
                <p className="text-xs text-slate-500">
                  {tr("ID de reserva:", "Booking ID:")}{" "}<code className="bg-slate-100 px-1 rounded">{reservation.id.substring(0, 8)}</code>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {tr("Creada:", "Created:")}{" "}{new Date(reservation.created_at).toLocaleDateString(dateLocale())}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ReturnBagDialog
        open={returnDialogOpen}
        onOpenChange={setReturnDialogOpen}
        onDone={() => window.location.reload()}
      />
    </div>
  )
}
