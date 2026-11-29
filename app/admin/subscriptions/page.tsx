"use client"

import { PageHeader } from "@/components/panel/page-header"
import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/panel/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  ArrowLeft,
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Users,
  TrendingUp,
  Clock,
  Info,
} from "lucide-react"
import Link from "next/link"

interface Subscription {
  id: string
  user_id: string
  stripe_subscription_id: string
  stripe_customer_id: string
  membership_type: string
  status: string
  current_period_start: string
  current_period_end: string
  cancel_at_period_end: boolean
  can_make_reservations: boolean | null
  has_identity_verified: boolean
  has_sepa_mandate: boolean
  onboarding_conditions_met: boolean
  created_at: string
  profiles: {
    id: string
    full_name: string
    email: string
  } | null
  stripe_verified_status: string | null
  status_match: boolean
  stripe_data: {
    status: string
    current_period_end: string
    cancel_at_period_end: boolean
  } | null
}

interface SubscriptionsResponse {
  subscriptions?: Subscription[]
  message?: string
}

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [tableMessage, setTableMessage] = useState<string | null>(null)
  const [resyncingId, setResyncingId] = useState<string | null>(null)
  const [resyncFeedback, setResyncFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const fetchSubscriptions = async () => {
    try {
      const response = await fetch("/api/admin/subscriptions")
      const data = await response.json()

      if (data && typeof data === "object" && "message" in data) {
        setTableMessage((data as SubscriptionsResponse).message || null)
        setSubscriptions((data as SubscriptionsResponse).subscriptions || [])
      } else if (Array.isArray(data)) {
        setTableMessage(null)
        setSubscriptions(data)
      } else {
        setSubscriptions([])
      }
    } catch (error) {
      console.error("Error fetching subscriptions:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchSubscriptions()
  }, [])

  const handleRefresh = () => {
    setRefreshing(true)
    fetchSubscriptions()
  }

  const handleResync = async (sub: Subscription) => {
    setResyncingId(sub.id)
    setResyncFeedback(null)
    try {
      const response = await fetch("/api/admin/subscriptions/resync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membership_id: sub.id }),
      })
      const data = await response.json().catch(() => ({}))
      const email = sub.profiles?.email || sub.id
      if (response.ok && data?.success) {
        setResyncFeedback({ ok: true, text: `Resincronizada: ${email}` })
        await fetchSubscriptions()
      } else {
        setResyncFeedback({ ok: false, text: `No se pudo resincronizar ${email}: ${data?.error || response.status}` })
      }
    } catch (error: any) {
      setResyncFeedback({ ok: false, text: `Error de red al resincronizar: ${error?.message || "desconocido"}` })
    } finally {
      setResyncingId(null)
    }
  }

  const getStatusBadge = (status: string, verified: string | null, match: boolean) => {
    if (!match && verified && verified !== "direct_payment" && verified !== "error") {
      return (
        <div className="flex items-center gap-2">
          <Badge variant="destructive" className="flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Discrepancia
          </Badge>
          <span className="text-xs text-gray-500">
            DB: {status} / Stripe: {verified}
          </span>
        </div>
      )
    }

    const config: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      active: { variant: "default", label: "Activa" },
      cancelled_active: { variant: "secondary", label: "Cancelada (vigente)" },
      trialing: { variant: "secondary", label: "Prueba" },
      past_due: { variant: "destructive", label: "Pago pendiente" },
      paused: { variant: "outline", label: "Pausada" },
      limited_access: { variant: "outline", label: "Acceso limitado" },
      paid_pending_verification: { variant: "secondary", label: "Pago - verificacion" },
      pending_verification: { variant: "outline", label: "Pendiente verificar" },
      canceled: { variant: "outline", label: "Cancelada" },
      cancelled: { variant: "outline", label: "Cancelada" },
      no_membership: { variant: "outline", label: "Sin membresia" },
      unpaid: { variant: "destructive", label: "Impago" },
    }
    const c = config[status] || { variant: "outline", label: status }
    return <Badge variant={c.variant}>{c.label}</Badge>
  }

  const filteredSubscriptions = subscriptions.filter(
    (sub) =>
      sub.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.profiles?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.stripe_subscription_id?.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  // Categoria A - Miembro activo comercial (cuenta para "activas")
  const CATEGORY_A_STATES = ["active", "cancelled_active", "past_due"]

  const stats = {
    total: subscriptions.length,
    active: subscriptions.filter((s) => CATEGORY_A_STATES.includes(s.status)).length,
    pastDue: subscriptions.filter((s) => s.status === "past_due").length,
    mismatched: subscriptions.filter(
      (s) =>
        !s.status_match &&
        s.stripe_verified_status &&
        s.stripe_verified_status !== "direct_payment" &&
        s.stripe_verified_status !== "error",
    ).length,
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Cargando suscripciones...</p>
        </div>
      </div>
    )
  }

  // Icono de "Verificado Stripe" (compartido por la tabla de escritorio y las tarjetas de movil).
  const stripeCheck = (sub: Subscription) =>
    sub.stripe_verified_status === "direct_payment" ? (
          <Badge variant="outline" className="text-xs">
            Pago directo
          </Badge>
        ) : sub.stripe_verified_status === sub.status ? (
          <CheckCircle className="h-5 w-5 text-[#b08d57]" />
        ) : sub.stripe_verified_status === "active" && sub.status === "cancelled_active" ? (
          <CheckCircle className="h-5 w-5 text-[#b08d57]" />
        ) : sub.stripe_verified_status === "error" ? (
          <XCircle className="h-5 w-5 text-gray-400" />
        ) : sub.stripe_verified_status &&
          sub.status_match &&
          sub.stripe_verified_status !== sub.status ? (
          <Badge variant="outline" className="text-xs" title="Faltan condiciones de onboarding (identidad o SEPA)">
            En onboarding
          </Badge>
        ) : sub.stripe_verified_status ? (
          <AlertTriangle className="h-5 w-5 text-red-600" />
        ) : (
          <span className="text-gray-400">-</span>
        )

  return (
    <div className="min-h-screen bg-gray-50 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-4 md:mb-8">
          <Link href="/admin" className="max-md:hidden">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver al Dashboard
            </Button>
          </Link>
          <div className="flex flex-col items-start md:flex-row md:items-center md:justify-between">
            <PageHeader eyebrow="Miembros y pagos" title="Suscripciones" subtitle="Verifica el estado real de los pagos con Stripe" />
            <Button onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Verificar con Stripe
            </Button>
          </div>
        </div>

        {tableMessage && (
          <Alert className="mb-6">
            <Info className="h-4 w-4" />
            <AlertTitle>Configuración pendiente</AlertTitle>
            <AlertDescription>
              {tableMessage}
              <br />
              <span className="text-sm text-muted-foreground mt-2 block">
                Ejecuta el script SQL en la carpeta /scripts para crear las tablas necesarias.
              </span>
            </AlertDescription>
          </Alert>
        )}

        {resyncFeedback && (
          <Alert className="mb-6" variant={resyncFeedback.ok ? "default" : "destructive"} role="status">
            <AlertDescription>{resyncFeedback.text}</AlertDescription>
          </Alert>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2 mb-4 md:grid-cols-4 md:gap-6 md:mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
              <CardTitle className="text-sm font-medium">Total Suscripciones</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
              <div className="font-serif text-2xl font-normal md:text-3xl text-indigo-dark">{stats.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
              <CardTitle className="text-sm font-medium">Activas</CardTitle>
              <TrendingUp className="h-4 w-4 text-[#b08d57]" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
              <div className="font-serif text-2xl font-normal md:text-3xl text-indigo-dark text-[#b08d57]">{stats.active}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
              <CardTitle className="text-sm font-medium">Pago Pendiente</CardTitle>
              <Clock className="h-4 w-4 text-[#b08d57]" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
              <div className="font-serif text-2xl font-normal md:text-3xl text-indigo-dark text-[#b08d57]">{stats.pastDue}</div>
            </CardContent>
          </Card>

          <Card className={stats.mismatched > 0 ? "border-red-300 bg-red-50" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 md:p-6 md:pb-2">
              <CardTitle className="text-sm font-medium">Discrepancias</CardTitle>
              <AlertTriangle className={`h-4 w-4 ${stats.mismatched > 0 ? "text-red-600" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
              <div className={`font-serif text-2xl font-normal md:text-3xl text-indigo-dark ${stats.mismatched > 0 ? "text-red-600" : ""}`}>
                {stats.mismatched}
              </div>
              {stats.mismatched > 0 && <p className="text-xs text-red-600 mt-1">¡Revisar urgente!</p>}
            </CardContent>
          </Card>
        </div>

        {/* Alerta de discrepancias */}
        {stats.mismatched > 0 && (
          <Card className="border-red-300 bg-red-50 mb-6">
            <CardContent className="flex items-center gap-3 py-4 max-md:px-4">
              <AlertTriangle className="h-6 w-6 shrink-0 text-red-600" />
              <div>
                <p className="font-bold text-red-800">
                  ¡Atención! Hay {stats.mismatched} suscripción(es) con discrepancias
                </p>
                <p className="text-sm text-red-600">
                  El estado en tu base de datos no coincide con Stripe. Esto puede indicar un pago cancelado o
                  reembolsado que no se procesó correctamente.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Search */}
        <Card className="mb-4 md:mb-6">
          <CardHeader className="p-4 md:p-6">
            <CardTitle>Buscar Suscripciones</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Buscar por nombre, email o ID de suscripción..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle>Todas las Suscripciones</CardTitle>
            <CardDescription>{filteredSubscriptions.length} suscripción(es) encontrada(s)</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            {/* Movil: tarjetas en lugar de tabla */}
            <div className="space-y-3 md:hidden">
              {filteredSubscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className={`rounded-lg border border-slate-200 p-3 ${
                    !sub.status_match &&
                    sub.stripe_verified_status &&
                    sub.stripe_verified_status !== "direct_payment" &&
                    sub.stripe_verified_status !== "error"
                      ? "bg-red-50"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-[55%] flex-1">
                      <p className="truncate font-medium">{sub.profiles?.full_name || "Sin nombre"}</p>
                      <p className="truncate text-xs text-gray-500">{sub.profiles?.email}</p>
                    </div>
                    <div className="shrink-0">{getStatusBadge(sub.status, sub.stripe_verified_status, sub.status_match)}</div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                    <span className="capitalize font-medium text-sm text-gray-900">{sub.membership_type}</span>
                    <span className="flex items-center gap-1">Stripe: {stripeCheck(sub)}</span>
                    <span>Reservas: {sub.can_make_reservations ? "Sí" : "No"}</span>
                    <span>
                      Próximo cobro:{" "}
                      {sub.cancel_at_period_end ? (
                        <span className="text-[#b08d57]">Se cancela</span>
                      ) : sub.current_period_end ? (
                        new Date(sub.current_period_end).toLocaleDateString("es-ES")
                      ) : (
                        "-"
                      )}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    disabled={!sub.stripe_subscription_id || resyncingId === sub.id}
                    onClick={() => handleResync(sub)}
                  >
                    <RefreshCw className={`mr-2 h-3 w-3 ${resyncingId === sub.id ? "animate-spin" : ""}`} />
                    Resincronizar
                  </Button>
                </div>
              ))}
            </div>
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Verificado Stripe</TableHead>
                  <TableHead>Reservas</TableHead>
                  <TableHead>Próximo cobro</TableHead>
                  <TableHead>ID Stripe</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSubscriptions.map((sub) => (
                  <TableRow
                    key={sub.id}
                    className={
                      !sub.status_match &&
                      sub.stripe_verified_status &&
                      sub.stripe_verified_status !== "direct_payment" &&
                      sub.stripe_verified_status !== "error"
                        ? "bg-red-50"
                        : ""
                    }
                  >
                    <TableCell>
                      <div>
                        <div className="font-medium">{sub.profiles?.full_name || "Sin nombre"}</div>
                        <div className="text-sm text-gray-500">{sub.profiles?.email}</div>
                      </div>
                    </TableCell>
                    <TableCell className="capitalize font-medium">{sub.membership_type}</TableCell>
                    <TableCell>{getStatusBadge(sub.status, sub.stripe_verified_status, sub.status_match)}</TableCell>
                    <TableCell>{stripeCheck(sub)}                    </TableCell>
                    <TableCell>
                      {sub.can_make_reservations ? (
                        <Badge variant="default" className="text-xs">
                          Si
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          No
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {sub.cancel_at_period_end ? (
                        <span className="text-[#b08d57]">Se cancela</span>
                      ) : sub.current_period_end ? (
                        new Date(sub.current_period_end).toLocaleDateString("es-ES")
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                        {sub.stripe_subscription_id
                          ? `${sub.stripe_subscription_id.substring(0, 15)}...`
                          : "—"}
                      </code>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!sub.stripe_subscription_id || resyncingId === sub.id}
                        onClick={() => handleResync(sub)}
                      >
                        <RefreshCw className={`mr-2 h-3 w-3 ${resyncingId === sub.id ? "animate-spin" : ""}`} />
                        Resincronizar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
