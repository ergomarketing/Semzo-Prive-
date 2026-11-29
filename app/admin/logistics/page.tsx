"use client"

import { PageHeader } from "@/components/panel/page-header"
import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/panel/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Truck,
  Package,
  RotateCcw,
  Settings,
  Search,
  Plus,
  AlertCircle,
  CheckCircle,
  Clock,
  TrendingUp,
  Download,
  ExternalLink,
  MapPin,
  Trash2,
  RefreshCw,
} from "lucide-react"

interface Shipment {
  id: string
  reservation_id: string
  status: string
  carrier: string | null
  tracking_number: string | null
  estimated_delivery: string | null
  actual_delivery: string | null
  cost: number | null
  created_at: string
  reservations: {
    profiles: {
      full_name: string
      email: string
    }
    bags: {
      name: string
      brand: string
    }
  }
}

interface Return {
  id: string
  shipment_id: string
  reason: string
  status: string
  refund_amount: number | null
  created_at: string
  return_carrier?: string | null
  shipments?: any
}

const RETURN_REASON: Record<string, string> = {
  customer_request: "Solicitada por la socia desde su panel",
  end_of_rental: "Fin del alquiler",
  damaged: "Bolso dañado",
  wrong_item: "Bolso equivocado",
}
const RETURN_STATUS: Record<string, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  received: "Recibida",
  completed: "Completada",
  cancelled: "Cancelada",
}

/** Socia y bolso de una devolucion (la API los trae anidados dentro del envio). */
function returnWho(item: Return): { member: string; bag: string } {
  const shipment = Array.isArray(item.shipments) ? item.shipments[0] : item.shipments
  const reservation = Array.isArray(shipment?.reservations) ? shipment.reservations[0] : shipment?.reservations
  const profile = Array.isArray(reservation?.profiles) ? reservation.profiles[0] : reservation?.profiles
  const bag = Array.isArray(reservation?.bags) ? reservation.bags[0] : reservation?.bags
  return {
    member: profile?.full_name || profile?.email || "Socia sin identificar",
    bag: bag ? `${bag.brand || ""} ${bag.name || ""}`.trim() : "Bolso",
  }
}

interface LogisticsSettings {
  id: string
  carrier_name: string
  is_enabled: boolean
  default_service: string | null
  created_at: string
}

interface PendingReservation {
  id: string
  user_id: string
  status: string
  start_date: string | null
  end_date: string | null
  created_at: string
  bags: { id: string; name: string; brand: string } | null
  profiles: {
    id: string
    email: string | null
    full_name: string | null
    shipping_address: string | null
    shipping_city: string | null
    shipping_postal_code: string | null
    shipping_phone: string | null
    shipping_country: string | null
  } | null
}

function CorreosConfigCard({ onSaved }: { onSaved: () => void }) {
  const [clientId, setClientId] = useState("")
  const [clientSecret, setClientSecret] = useState("")
  const [isConfigured, setIsConfigured] = useState(false)
  const [isEnabled, setIsEnabled] = useState(false)
  const [maskedSecret, setMaskedSecret] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  useEffect(() => {
    loadCorreosConfig()
  }, [])

  const loadCorreosConfig = async () => {
    try {
      const res = await fetch("/api/admin/logistics/correos/credentials")
      if (!res.ok) {
        // Si la API falla (columna no existe, etc.), mostrar formulario vacío
        setLoading(false)
        return
      }
      const data = await res.json()
      if (data.configured) {
        setIsConfigured(true)
        setIsEnabled(data.isEnabled)
        setClientId(data.clientId || "")
        setMaskedSecret(data.clientSecretMasked || "")
      }
    } catch (error) {
      console.error("Error loading Correos config:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleTestConnection = async () => {
    setTesting(true)
    setTestResult(null)

    try {
      const res = await fetch("/api/admin/logistics/correos/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
      const data = await res.json()
      setTestResult(data)
    } catch {
      setTestResult({ success: false, message: "Error al probar conexión" })
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    if (!clientId || !clientSecret) return

    setSaving(true)
    try {
      const res = await fetch("/api/admin/logistics/correos/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, clientSecret }),
      })
      const data = await res.json()
      if (data.success) {
        setIsConfigured(true)
        setIsEnabled(true)
        setMaskedSecret(`****${clientSecret.slice(-4)}`)
        setClientSecret("")
        onSaved()
      }
    } catch (error) {
      console.error("Error saving credentials:", error)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#b08d57]"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <Truck className="h-5 w-5 text-[#b08d57]" />
            </div>
            <div>
              <CardTitle>Correos de Espana</CardTitle>
              <CardDescription>Integración con la API de Correos para envíos nacionales</CardDescription>
            </div>
          </div>
          {isConfigured && (
            <Badge className={isEnabled ? "bg-[#b08d57]/15 text-[#7a5f33]" : "bg-gray-100 text-gray-800"}>
              {isEnabled ? "Activo" : "Inactivo"}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isConfigured && !clientSecret ? (
          <div className="space-y-4">
            <div className="bg-green-50 border border-[#b08d57]/30 rounded-lg p-4 flex gap-3">
              <CheckCircle className="h-5 w-5 text-[#b08d57] flex-shrink-0" />
              <div>
                <p className="font-medium text-green-900">Credenciales configuradas</p>
                <p className="text-sm text-[#b08d57] mt-1">
                  Client ID: {clientId}<br />
                  Client Secret: {maskedSecret}
                </p>
              </div>
            </div>

            {testResult && (
              <div
                className={`p-3 rounded-lg flex gap-2 ${
                  testResult.success
                    ? "bg-green-50 border border-[#b08d57]/30"
                    : "bg-red-50 border border-red-200"
                }`}
              >
                {testResult.success ? (
                  <CheckCircle className="h-5 w-5 text-[#b08d57]" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                )}
                <p className={testResult.success ? "text-green-800" : "text-red-800"}>
                  {testResult.message}
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleTestConnection} disabled={testing}>
                {testing ? "Probando..." : "Probar conexión"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setClientSecret("")
                  setIsConfigured(false)
                }}
              >
                Actualizar credenciales
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Client ID</label>
              <Input
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Client Secret</label>
              <Input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="Ingresa el Client Secret"
              />
            </div>

            {testResult && (
              <div
                className={`p-3 rounded-lg flex gap-2 ${
                  testResult.success
                    ? "bg-green-50 border border-[#b08d57]/30"
                    : "bg-red-50 border border-red-200"
                }`}
              >
                {testResult.success ? (
                  <CheckCircle className="h-5 w-5 text-[#b08d57]" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                )}
                <p className={testResult.success ? "text-green-800" : "text-red-800"}>
                  {testResult.message}
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleTestConnection} disabled={testing}>
                {testing ? "Probando..." : "Probar conexión"}
              </Button>
              <Button
                className="bg-indigo-dark hover:bg-indigo-dark/90 text-white"
                onClick={handleSave}
                disabled={saving || !clientId || !clientSecret}
              >
                {saving ? "Guardando..." : "Guardar credenciales"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function LogisticsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [returns, setReturns] = useState<Return[]>([])
  // Devoluciones en camino / por verificar (etiqueta de devolucion de Correos con la reserva aun abierta)
  const [returnLegs, setReturnLegs] = useState<any[]>([])
  const [receivingId, setReceivingId] = useState<string | null>(null)
  const [remindingId, setRemindingId] = useState<string | null>(null)
  // Recogidas a domicilio solicitadas por las socias y aun sin confirmar
  const [pickups, setPickups] = useState<any[]>([])
  const [confirmingPickup, setConfirmingPickup] = useState<string | null>(null)
  const [settings, setSettings] = useState<LogisticsSettings[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [activeTab, setActiveTab] = useState("overview")
  const [showNewShipmentModal, setShowNewShipmentModal] = useState(false)
  const [creatingShipment, setCreatingShipment] = useState(false)
  const [pendingReservations, setPendingReservations] = useState<PendingReservation[]>([])
  const [selectedReservationId, setSelectedReservationId] = useState<string>("")
  const [trackingShipmentId, setTrackingShipmentId] = useState<string | null>(null)
  const [newShipment, setNewShipment] = useState({
    reservation_id: "" as string | "",
    recipient_name: "",
    recipient_address: "",
    recipient_city: "",
    recipient_postal_code: "",
    recipient_country: "ES",
    recipient_phone: "",
    recipient_email: "",
    weight: 2000,
    service_type: "PAQ_PREMIUM",
    notes: ""
  })

  const handleDeleteShipment = async (shipmentId: string, recipientName: string) => {
    const ok = window.confirm(
      `Eliminar el envio de "${recipientName || "Sin nombre"}"?\n\nEsta accion NO se puede deshacer.`,
    )
    if (!ok) return

    try {
      const res = await fetch(`/api/admin/logistics/shipments/${shipmentId}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) {
        alert(`Error al eliminar: ${data.error || "Desconocido"}`)
        return
      }
      // Refrescar lista
      loadLogisticsData()
    } catch (err) {
      console.error("[v0] Error eliminando envio:", err)
      alert("Error al eliminar el envio")
    }
  }

  const handleTrackShipment = async (shipmentId: string, trackingNumber: string, clientName: string) => {
    setTrackingShipmentId(shipmentId)
    try {
      const res = await fetch(
        `/api/admin/logistics/shipments/track?tracking_number=${encodeURIComponent(trackingNumber)}`,
      )
      const data = await res.json()
      if (!res.ok) {
        if (data.code === "CORREOS_TRACK_NOT_IMPLEMENTED") {
          alert(
            "La verificacion automatica de estado aun no esta disponible: falta implementar el endpoint " +
              "/api/correos/track en el servidor proxy de Correos. Contacta con soporte tecnico para activarlo.",
          )
        } else {
          alert(`No se pudo verificar el estado de ${clientName}: ${data.error || "Error desconocido"}`)
        }
        return
      }
      alert(`Estado actualizado para ${clientName}: ${data.status || "Sin cambios"}`)
      loadLogisticsData()
    } catch (err) {
      console.error("[v0] Error verificando tracking:", err)
      alert(`Error de conexion al verificar el estado de ${clientName}`)
    } finally {
      setTrackingShipmentId(null)
    }
  }

  const loadPendingReservations = async () => {
    try {
      const res = await fetch("/api/admin/logistics/pending-shipments")
      if (!res.ok) return
      const json = await res.json()
      setPendingReservations(json.data || [])
    } catch (err) {
      console.error("Error cargando reservas pendientes:", err)
    }
  }

  const handleSelectReservation = (reservationId: string) => {
    setSelectedReservationId(reservationId)
    if (!reservationId) {
      setNewShipment((prev) => ({
        ...prev,
        reservation_id: "",
        recipient_name: "",
        recipient_address: "",
        recipient_city: "",
        recipient_postal_code: "",
        recipient_country: "ES",
        recipient_phone: "",
        recipient_email: "",
      }))
      return
    }
    const r = pendingReservations.find((x) => x.id === reservationId)
    if (!r) return
    const p = r.profiles
    setNewShipment((prev) => ({
      ...prev,
      reservation_id: r.id,
      recipient_name: p?.full_name || "",
      recipient_email: p?.email || "",
      recipient_phone: p?.shipping_phone || "",
      recipient_address: p?.shipping_address || "",
      recipient_city: p?.shipping_city || "",
      recipient_postal_code: p?.shipping_postal_code || "",
      recipient_country: p?.shipping_country
        ? (p.shipping_country.toLowerCase().startsWith("es") ? "ES" : p.shipping_country.toUpperCase().slice(0, 2))
        : "ES",
    }))
  }

  useEffect(() => {
    loadLogisticsData()
  }, [])

  const loadLogisticsData = async () => {
    try {
      setLoading(true)

      // Cargar envíos
      const shipmentsRes = await fetch("/api/admin/logistics/shipments?limit=50")
      const shipmentsData = await shipmentsRes.json()
      setShipments(shipmentsData.data || [])

      // Cargar devoluciones
      const returnsRes = await fetch("/api/admin/logistics/returns?limit=50")
      const returnsData = await returnsRes.json()
      setReturns(returnsData.data || [])

      // Devoluciones en camino (seguimiento de Correos de la vuelta)
      const legsRes = await fetch("/api/admin/logistics/return-legs")
      const legsData = await legsRes.json().catch(() => ({}))
      setReturnLegs(legsData.legs || [])

      // Recogidas a domicilio pendientes de confirmar
      const pickupsRes = await fetch("/api/admin/logistics/pickups")
      const pickupsData = await pickupsRes.json().catch(() => ({}))
      setPickups(pickupsData.pickups || [])

      // Cargar configuración
      const settingsRes = await fetch("/api/admin/logistics/settings")
      const settingsData = await settingsRes.json()
      setSettings(settingsData || [])
    } catch (error) {
      console.error("Error loading logistics data:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateShipment = async () => {
    if (!newShipment.recipient_name || !newShipment.recipient_address || 
        !newShipment.recipient_city || !newShipment.recipient_postal_code) {
      alert("Por favor completa todos los campos requeridos")
      return
    }

    setCreatingShipment(true)
    try {
      const res = await fetch("/api/admin/logistics/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newShipment,
          carrier: "Correos",
          use_correos_api: true
        })
      })

      const data = await res.json()

      if (!res.ok) {
        // Incluir el detalle de validacion (p.ej. CP/provincia incoherentes) para
        // que el admin vea QUE corregir y no solo "datos invalidos".
        const details = Array.isArray(data.details) && data.details.length > 0 ? `\n\n- ${data.details.join("\n- ")}` : ""
        throw new Error((data.error || "Error al crear envío") + details)
      }

      if (data.correos_success && data.return_label_created) {
        alert(`Envio creado!\n\nTracking ida: ${data.tracking_number}\nTracking retorno: ${data.return_tracking_number}\n\nDescarga ambas etiquetas desde la lista de envios.`)
      } else if (data.correos_success) {
        alert(`Envio creado con tracking: ${data.tracking_number}`)
      } else {
        // Envio guardado pero Correos NO genero etiqueta. Mostramos motivo real.
        let motivo = data.correos_error || "Motivo desconocido."
        if (!data.correos_configured) {
          motivo = "No hay credenciales de Correos guardadas en la base de datos. Ve a Configuracion > Correos y guardalas."
        } else if (!data.correos_enabled) {
          motivo = "La integracion de Correos esta deshabilitada. Activala en Configuracion > Correos."
        }
        alert(`Envio guardado SIN tracking de Correos.\n\nMotivo:\n${motivo}\n\nEl envio existe en tu sistema pero NO esta registrado en Correos. Revisa la configuracion y vuelve a intentarlo.`)
      }
      
      setShowNewShipmentModal(false)
      setSelectedReservationId("")
      setNewShipment({
        reservation_id: "",
        recipient_name: "",
        recipient_address: "",
        recipient_city: "",
        recipient_postal_code: "",
        recipient_country: "ES",
        recipient_phone: "",
        recipient_email: "",
        weight: 2000,
        service_type: "PAQ_PREMIUM",
        notes: ""
      })
      loadLogisticsData()
    } catch (error) {
      alert(error instanceof Error ? error.message : "Error al crear envío")
    } finally {
      setCreatingShipment(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending: "bg-slate-100 text-slate-700",
      picked_up: "bg-[#b08d57]/15 text-[#7a5f33]",
      in_transit: "bg-[#b08d57]/15 text-[#7a5f33]",
      out_for_delivery: "bg-[#b08d57]/15 text-[#7a5f33]",
      delivered: "bg-[#b08d57]/15 text-[#7a5f33]",
      failed_delivery: "bg-red-100 text-red-800",
      returned: "bg-slate-100 text-slate-700",
      cancelled: "bg-gray-100 text-gray-800",
    }
    return (
      <Badge className={variants[status] || "bg-gray-100 text-gray-800"}>
        {status.replace(/_/g, " ").toUpperCase()}
      </Badge>
    )
  }

  const stats = {
    totalShipments: shipments.length,
    pendingShipments: shipments.filter((s) => s.status === "pending").length,
    deliveredShipments: shipments.filter((s) => s.status === "delivered").length,
    totalReturns: returns.length + returnLegs.length,
    enabledCarriers: settings.filter((s) => s.is_enabled).length,
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#b08d57] mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando logística...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="md:mb-8">
        <PageHeader eyebrow="Inventario y reservas" title="Logística" subtitle="Envíos y devoluciones" />
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-3 gap-2 md:grid-cols-2 md:gap-4 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
            <CardTitle className="truncate text-xs font-medium md:text-sm">Total Envíos</CardTitle>
            <Package className="hidden h-4 w-4 md:block text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="font-serif text-2xl font-normal text-indigo-dark md:text-3xl">{stats.totalShipments}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
            <CardTitle className="truncate text-xs font-medium md:text-sm">Pendientes</CardTitle>
            <Clock className="hidden h-4 w-4 md:block text-[#b08d57]" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="font-serif text-2xl font-normal text-indigo-dark md:text-3xl">{stats.pendingShipments}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
            <CardTitle className="truncate text-xs font-medium md:text-sm">Entregados</CardTitle>
            <CheckCircle className="hidden h-4 w-4 md:block text-[#b08d57]" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="font-serif text-2xl font-normal text-indigo-dark md:text-3xl">{stats.deliveredShipments}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
            <CardTitle className="truncate text-xs font-medium md:text-sm">Devoluciones</CardTitle>
            <RotateCcw className="hidden h-4 w-4 md:block text-[#b08d57]" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="font-serif text-2xl font-normal text-indigo-dark md:text-3xl">{stats.totalReturns}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
            <CardTitle className="truncate text-xs font-medium md:text-sm">Transportistas</CardTitle>
            <Truck className="hidden h-4 w-4 md:block text-[#b08d57]" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="font-serif text-2xl font-normal text-indigo-dark md:text-3xl">{stats.enabledCarriers}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex w-full justify-start overflow-x-auto rounded-none border-b border-indigo-dark/10 bg-transparent p-0 h-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-4">
          <TabsTrigger value="overview" className="shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3 py-3 text-slate-500 md:px-4 shadow-none data-[state=active]:border-[#b08d57] data-[state=active]:bg-transparent data-[state=active]:text-indigo-dark data-[state=active]:shadow-none">Resumen</TabsTrigger>
          <TabsTrigger value="shipments" className="shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3 py-3 text-slate-500 md:px-4 shadow-none data-[state=active]:border-[#b08d57] data-[state=active]:bg-transparent data-[state=active]:text-indigo-dark data-[state=active]:shadow-none">Envíos</TabsTrigger>
          <TabsTrigger value="returns" className="shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3 py-3 text-slate-500 md:px-4 shadow-none data-[state=active]:border-[#b08d57] data-[state=active]:bg-transparent data-[state=active]:text-indigo-dark data-[state=active]:shadow-none">Devoluciones</TabsTrigger>
          <TabsTrigger value="settings" className="shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3 py-3 text-slate-500 md:px-4 shadow-none data-[state=active]:border-[#b08d57] data-[state=active]:bg-transparent data-[state=active]:text-indigo-dark data-[state=active]:shadow-none">Configuración</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
        </TabsContent>

        {/* Shipments Tab */}
        <TabsContent value="shipments" className="space-y-4">
          <div className="flex gap-4 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Buscar por tracking, cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button 
              className="bg-indigo-dark hover:bg-indigo-dark/90 text-white"
              onClick={() => {
                setShowNewShipmentModal(true)
                loadPendingReservations()
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Envío
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Envíos Recientes</CardTitle>
              <CardDescription>Últimos {shipments.length} envíos</CardDescription>
            </CardHeader>
            <CardContent>
              {shipments.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No hay envíos registrados</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {shipments.slice(0, 10).map((shipment) => (
                    <div key={shipment.id} className="border rounded-lg p-3 hover:bg-gray-50 sm:p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-0">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">
                            {shipment.reservations?.profiles?.full_name || "Sin nombre"}
                          </p>
                          <p className="text-sm text-gray-600">
                            {shipment.reservations?.bags?.brand} - {shipment.reservations?.bags?.name}
                          </p>
                          {shipment.tracking_number && (
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-xs text-gray-500">
                                Tracking: {shipment.tracking_number}
                              </span>
                              <a
                                href={`https://www.correos.es/es/es/herramientas/localizador/envios/${shipment.tracking_number}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#b08d57] hover:text-blue-800"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-start gap-2 sm:items-end sm:text-right">
                          {getStatusBadge(shipment.status)}
                          {shipment.carrier && (
                            <p className="text-xs text-gray-500">{shipment.carrier}</p>
                          )}
                          <div className="flex flex-wrap gap-1 sm:flex-col">
                            {shipment.tracking_number && (
                              <Button
                                variant="outline"
                                size="sm"
                                title={`Etiqueta de ida para ${shipment.reservations?.profiles?.full_name || "cliente sin nombre"}`}
                                onClick={() => {
                                  const clientName = shipment.reservations?.profiles?.full_name || "Sin nombre"
                                  if (!confirm(`¿Descargar etiqueta de IDA para ${clientName}?\n\nTracking: ${shipment.tracking_number}`)) return
                                  window.open(`/api/admin/logistics/shipments/label?tracking_number=${shipment.tracking_number}`, "_blank")
                                }}
                              >
                                <Download className="h-3 w-3 mr-1" />
                                Etiqueta Ida
                              </Button>
                            )}
                            {(shipment as { return_tracking_number?: string }).return_tracking_number && (
                              <Button
                                variant="outline"
                                size="sm"
                                title={`Etiqueta de retorno para ${shipment.reservations?.profiles?.full_name || "cliente sin nombre"}`}
                                onClick={() => {
                                  const clientName = shipment.reservations?.profiles?.full_name || "Sin nombre"
                                  const returnTracking = (shipment as { return_tracking_number?: string }).return_tracking_number
                                  if (!confirm(`¿Descargar etiqueta de RETORNO para ${clientName}?\n\nTracking: ${returnTracking}`)) return
                                  window.open(`/api/admin/logistics/shipments/label?tracking_number=${returnTracking}`, "_blank")
                                }}
                              >
                                <Download className="h-3 w-3 mr-1" />
                                Etiqueta Retorno
                              </Button>
                            )}
                            {shipment.tracking_number && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={trackingShipmentId === shipment.id}
                                title={`Verificar estado real en Correos para ${shipment.reservations?.profiles?.full_name || "cliente sin nombre"}`}
                                onClick={() => {
                                  const clientName = shipment.reservations?.profiles?.full_name || "Sin nombre"
                                  handleTrackShipment(shipment.id, shipment.tracking_number!, clientName)
                                }}
                              >
                                <RefreshCw className={`h-3 w-3 mr-1 ${trackingShipmentId === shipment.id ? "animate-spin" : ""}`} />
                                Verificar estado
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700 border-red-200"
                              onClick={() =>
                                handleDeleteShipment(
                                  shipment.id,
                                  shipment.reservations?.profiles?.full_name || "",
                                )
                              }
                            >
                              <Trash2 className="h-3 w-3 mr-1" />
                              Eliminar
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Returns Tab */}
        <TabsContent value="returns" className="space-y-4">
          {pickups.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recogidas a domicilio solicitadas</CardTitle>
                <CardDescription>
                  La socia ha pedido que pase el mensajero. Pídela en la web de Correos con estos datos y, cuando esté
                  pedida, pulsa «Ya la pedí en Correos»: la socia recibe el correo de recogida confirmada con el día y la
                  franja.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {pickups.map((pickup) => (
                    <div key={pickup.return_id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{pickup.bag}</p>
                        <p className="text-sm text-gray-600">
                          {pickup.member}
                          {pickup.email ? ` · ${pickup.email}` : ""}
                        </p>
                        <p className="text-sm text-gray-600">{pickup.notes}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!pickup.shipment_id || confirmingPickup === pickup.return_id}
                        onClick={async () => {
                          setConfirmingPickup(pickup.return_id)
                          try {
                            const res = await fetch("/api/admin/logistics/pickups/confirm", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ shipment_id: pickup.shipment_id }),
                            })
                            const json = await res.json().catch(() => ({}))
                            if (!res.ok) throw new Error(json.error || "No se pudo confirmar la recogida")
                            await loadLogisticsData()
                          } catch (err) {
                            window.alert(err instanceof Error ? err.message : "No se pudo confirmar la recogida")
                          } finally {
                            setConfirmingPickup(null)
                          }
                        }}
                      >
                        {confirmingPickup === pickup.return_id ? "Enviando…" : "Ya la pedí en Correos"}
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>En camino / por verificar</CardTitle>
              <CardDescription>
                Bolsos con etiqueta de devolución de Correos cuya reserva sigue abierta. Cuando tengas el bolso en la mano
                y lo hayas comprobado, pulsa «Recibida y verificada»: se cierra la reserva, el bolso vuelve a estar
                disponible y la socia recibe el aviso.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {returnLegs.length === 0 ? (
                <p className="py-4 text-center text-gray-500">No hay devoluciones en camino.</p>
              ) : (
                <div className="space-y-3">
                  {returnLegs.map((leg) => (
                    <div key={leg.shipment_id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{leg.bag}</p>
                        <p className="text-sm text-gray-600">
                          {leg.member}
                          {leg.email ? ` · ${leg.email}` : ""}
                        </p>
                        <p className="text-sm text-gray-600">
                          Seguimiento de vuelta: {leg.return_tracking_number} · Correos:{" "}
                          {leg.return_status === "delivered"
                            ? "entregado"
                            : leg.return_status === "out_for_delivery"
                              ? "en reparto"
                              : leg.return_status === "in_transit"
                                ? "en tránsito"
                                : "pre-admisión (aún no lo han entregado en Correos)"}
                          {leg.reservation_status === "overdue" ? " · reserva VENCIDA" : ""}
                        </p>
                      </div>
                      {leg.return_tracking_number && !String(leg.return_tracking_number).startsWith("L3") && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-amber-400 text-[#b08d57]"
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `La etiqueta ${leg.return_tracking_number} no empieza por L3 y Correos la rechaza. ¿Crear una nueva etiqueta de devolución (L3) para ${leg.bag}?`,
                              )
                            )
                              return
                            try {
                              const res = await fetch("/api/admin/logistics/shipments", {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ shipment_id: leg.shipment_id, action: "regenerate_return" }),
                              })
                              const json = await res.json().catch(() => ({}))
                              if (!res.ok) throw new Error(json.error || "No se pudo regenerar la etiqueta")
                              window.alert(`Nueva etiqueta creada: ${json.return_tracking_number}. Pulsa «Recordar entrega» para mandársela a la socia.`)
                              await loadLogisticsData()
                            } catch (err) {
                              window.alert(err instanceof Error ? err.message : "No se pudo regenerar la etiqueta")
                            }
                          }}
                        >
                          Regenerar etiqueta (L3)
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={remindingId === leg.reservation_id}
                        onClick={async () => {
                          if (!window.confirm(`¿Enviar a ${leg.member} el recordatorio para entregar ${leg.bag} en Correos?`)) return
                          setRemindingId(leg.reservation_id)
                          try {
                            const res = await fetch("/api/admin/logistics/return-legs/remind", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ reservation_id: leg.reservation_id }),
                            })
                            const json = await res.json().catch(() => ({}))
                            if (!res.ok) throw new Error(json.error || "No se pudo enviar el recordatorio")
                            window.alert(`Recordatorio enviado a ${json.sentTo}`)
                          } catch (err) {
                            window.alert(err instanceof Error ? err.message : "No se pudo enviar el recordatorio")
                          } finally {
                            setRemindingId(null)
                          }
                        }}
                      >
                        {remindingId === leg.reservation_id ? "Enviando…" : "Recordar entrega"}
                      </Button>
                      <Button
                        size="sm"
                        disabled={receivingId === leg.reservation_id}
                        onClick={async () => {
                          if (!window.confirm(`¿Confirmas que has recibido ${leg.bag} y es el bolso correcto?`)) return
                          setReceivingId(leg.reservation_id)
                          try {
                            const res = await fetch("/api/admin/logistics/return-legs/receive", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ reservation_id: leg.reservation_id }),
                            })
                            const json = await res.json().catch(() => ({}))
                            if (!res.ok) throw new Error(json.error || "No se pudo cerrar la devolución")
                            await loadLogisticsData()
                          } catch (err) {
                            window.alert(err instanceof Error ? err.message : "No se pudo cerrar la devolución")
                          } finally {
                            setReceivingId(null)
                          }
                        }}
                      >
                        {receivingId === leg.reservation_id ? "Cerrando…" : "Recibida y verificada"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Devoluciones</CardTitle>
              <CardDescription>Gestión de devoluciones de bolsos</CardDescription>
            </CardHeader>
            <CardContent>
              {returns.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <RotateCcw className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No hay devoluciones registradas</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {returns.slice(0, 10).map((return_item) => {
                    const who = returnWho(return_item)
                    return (
                      <div key={return_item.id} className="rounded-lg border border-indigo-dark/10 p-3 transition-colors hover:bg-rose-nude/30 sm:p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <p className="font-serif text-lg text-indigo-dark">{who.bag}</p>
                            <p className="text-sm text-slate-600">{who.member}</p>
                            <p className="mt-1 text-xs text-slate-500">
                              {RETURN_REASON[return_item.reason] || return_item.reason}
                              {return_item.return_carrier === "pickup" ? " · recogida a domicilio" : ""} ·{" "}
                              {new Date(return_item.created_at).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}
                              {return_item.refund_amount ? ` · reembolso ${return_item.refund_amount} €` : ""}
                            </p>
                          </div>
                          <span className="rounded-full bg-[#b08d57]/15 px-3 py-1 text-xs font-medium text-[#7a5f33]">
                            {RETURN_STATUS[return_item.status] || return_item.status}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-4">
          {/* Correos Configuration Card */}
          <CorreosConfigCard onSaved={loadLogisticsData} />

          <Card>
            <CardHeader>
              <CardTitle>Otros Transportistas</CardTitle>
              <CardDescription>Próximamente: DHL, FedEx, UPS, Glovo</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {["DHL", "FedEx", "UPS", "Glovo"].map((carrier) => (
                  <div key={carrier} className="border rounded-lg p-4 opacity-50">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{carrier}</p>
                      <Badge className="bg-gray-100 text-gray-800">Próximamente</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Nuevo Envío */}
      <Dialog open={showNewShipmentModal} onOpenChange={setShowNewShipmentModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto max-sm:max-h-[90dvh] max-sm:w-[calc(100%-1.5rem)] max-sm:rounded-lg max-sm:p-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5" />
              Crear Nuevo Envío con Correos
            </DialogTitle>
            <DialogDescription>
              Se generan automaticamente 2 etiquetas: envio de ida + etiqueta de devolucion prepagada
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Selector de reserva pendiente: autopobla los datos del cliente */}
            <div className="space-y-2 rounded-lg border bg-blue-50/50 p-4">
              <Label htmlFor="reservation_select" className="font-semibold">
                Cargar desde reserva pendiente
              </Label>
              <p className="text-xs text-gray-600 -mt-1 mb-2">
                Selecciona una reserva confirmada para autocompletar los datos del cliente.
              </p>
              <Select
                value={selectedReservationId}
                onValueChange={handleSelectReservation}
              >
                <SelectTrigger id="reservation_select">
                  <SelectValue placeholder={
                    pendingReservations.length === 0
                      ? "No hay reservas pendientes de envio"
                      : "Selecciona una reserva..."
                  } />
                </SelectTrigger>
                <SelectContent>
                  {pendingReservations.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.profiles?.full_name || r.profiles?.email || "Sin nombre"}
                      {r.bags ? ` — ${r.bags.brand} ${r.bags.name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="recipient_name">Nombre completo *</Label>
                <Input
                  id="recipient_name"
                  value={newShipment.recipient_name}
                  onChange={(e) => setNewShipment({ ...newShipment, recipient_name: e.target.value })}
                  placeholder="María García López"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipient_phone">Teléfono</Label>
                <Input
                  id="recipient_phone"
                  value={newShipment.recipient_phone}
                  onChange={(e) => setNewShipment({ ...newShipment, recipient_phone: e.target.value })}
                  placeholder="+34 600 000 000"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="recipient_email">Email</Label>
              <Input
                id="recipient_email"
                type="email"
                value={newShipment.recipient_email}
                onChange={(e) => setNewShipment({ ...newShipment, recipient_email: e.target.value })}
                placeholder="cliente@email.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="recipient_address">Dirección completa *</Label>
              <Input
                id="recipient_address"
                value={newShipment.recipient_address}
                onChange={(e) => setNewShipment({ ...newShipment, recipient_address: e.target.value })}
                placeholder="Calle Mayor 123, Piso 2, Puerta A"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="recipient_city">Ciudad *</Label>
                <Input
                  id="recipient_city"
                  value={newShipment.recipient_city}
                  onChange={(e) => setNewShipment({ ...newShipment, recipient_city: e.target.value })}
                  placeholder="Madrid"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipient_postal_code">Código Postal *</Label>
                <Input
                  id="recipient_postal_code"
                  value={newShipment.recipient_postal_code}
                  onChange={(e) => setNewShipment({ ...newShipment, recipient_postal_code: e.target.value })}
                  placeholder="28001"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipient_country">País</Label>
                <Select
                  value={newShipment.recipient_country}
                  onValueChange={(value) => setNewShipment({ ...newShipment, recipient_country: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ES">España</SelectItem>
                    <SelectItem value="PT">Portugal</SelectItem>
                    <SelectItem value="FR">Francia</SelectItem>
                    <SelectItem value="AD">Andorra</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="service_type">Tipo de servicio</Label>
                <Select
                  value={newShipment.service_type}
                  onValueChange={(value) => setNewShipment({ ...newShipment, service_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                          <SelectItem value="PAQ_PREMIUM">Paq Premium (ida + retorno, 1-2 días)</SelectItem>
                          <SelectItem value="PAQ_ESTANDAR">Paq Estándar (ida + retorno, 3-5 días)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="weight">Peso (gramos)</Label>
                <Input
                  id="weight"
                  type="number"
                  value={newShipment.weight}
                  onChange={(e) => setNewShipment({ ...newShipment, weight: parseInt(e.target.value) || 2000 })}
                  placeholder="2000"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notas (opcional)</Label>
              <Textarea
                id="notes"
                value={newShipment.notes}
                onChange={(e) => setNewShipment({ ...newShipment, notes: e.target.value })}
                placeholder="Instrucciones especiales de entrega..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewShipmentModal(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={handleCreateShipment} 
              disabled={creatingShipment}
              className="bg-indigo-dark hover:bg-indigo-dark/90 text-white"
            >
              {creatingShipment ? "Creando envío..." : "Crear Envío"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
