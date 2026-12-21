"use client"
import { tr } from "@/lib/tr"
import { apiEn } from "@/lib/api-messages"
import { trMsg } from "@/lib/tr-api"
import { useState, useEffect, useMemo, useRef } from "react"
import Image from "next/image"
import Link from "next/link"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Heart, ShoppingBag, Info } from "lucide-react"
import { getSupabaseBrowser } from "../lib/supabase"
import { useAuth } from "../hooks/useAuth"
import { useToast } from "@/hooks/use-toast"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { addToWaitlist } from "@/lib/waitlistFunctions" // Declare or import the addToWaitlist function
import { useCart } from "@/app/contexts/cart-context"
import { useRouter } from "next/navigation"
import { LoginModal } from "@/app/components/login-modal"
import { UpgradeMembershipDialog } from "@/app/components/upgrade-membership-dialog"
import { ModeSelectorDialog } from "@/app/components/mode-selector-dialog"
import { WeeklyAuthorizationCheck } from "@/app/components/weekly-authorization-check"
import { useTranslations, useLocale } from "next-intl"
import { useNextBag } from "@/hooks/use-next-bag"

interface BagItem {
  id: string
  name: string
  brand: string
  description: string
  retail_price: number
  image_url: string
  category: string
  condition: string
  status: string
  membership_type: string
  images?: string[]
  /** Precio de compra en Modo Colecciona; null/0 = el bolso no se ofrece en Colecciona. */
  purchase_price?: number | null
}

const MEMBERSHIP_PRICES: Record<string, number> = {
  essentiel: 59,
  signature: 149,
  prive: 279,
}

export default function CatalogSection({ initialBags = [] }: { initialBags?: BagItem[] } = {}) {
  const t = useTranslations("catalog")
  const { user } = useAuth()
  const [wishlist, setWishlist] = useState<string[]>([])
  const [bags, setBags] = useState<BagItem[]>(initialBags)
  // Si hay initialBags del server, no mostrar loading
  const [loading, setLoading] = useState(initialBags.length === 0)
  const [userMembership, setUserMembership] = useState<string | null>(null)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)
  const { addItem } = useCart()
  const router = useRouter()

  const supabase = useMemo(() => getSupabaseBrowser(), [])

  useEffect(() => {
    // Si ya tenemos bolsos del server (SSR), no re-fetchear en cliente
    if (initialBags.length > 0) return

    const loadBags = async () => {
      if (!supabase) {
        setLoading(false)
        return
      }

      try {
        const selectCols =
          "id, name, brand, description, retail_price, image_url, images, category, condition, status, membership_type, purchase_price"

        // Intento 1: ordenar por display_order (manual desde admin)
        let { data, error } = await supabase
          .from("bags")
          .select(selectCols)
          .order("display_order", { ascending: true, nullsFirst: false })
          .order("brand", { ascending: true })

        // Fallback: si la columna display_order no existe en producción, reintentar sin ella
        if (error) {
          console.warn("[catalog] Fallback sin display_order:", error.message)
          const retry = await supabase
            .from("bags")
            .select(selectCols)
            .order("brand", { ascending: true })
          data = retry.data
          error = retry.error
        }

        if (error) throw error

        if (data) {
          setBags(data)
        }
      } catch (error) {
        console.error("Error loading bags:", error)
      } finally {
        setLoading(false)
      }
    }

    loadBags()
  }, [supabase])

  // Fetch de membresía UNA SOLA VEZ en el padre — evita N llamadas (una por BagCard)
  useEffect(() => {
    const loadUserMembership = async () => {
      if (!user?.id || !supabase) return
      try {
        const { data: membership } = await supabase
          .from("user_memberships")
          .select("membership_type")
          .eq("user_id", user.id)
          .maybeSingle()

        const { data: profile } = await supabase
          .from("profiles")
          .select("membership_type")
          .eq("id", user.id)
          .single()

        setUserMembership((membership?.membership_type || profile?.membership_type || "free").toLowerCase())
      } catch {
        setUserMembership("free")
      }
    }
    loadUserMembership()
  }, [user?.id, supabase])

  useEffect(() => {
    const loadWishlist = async () => {
      if (!user?.id || !supabase) {
        setWishlist([])
        return
      }

      try {
        const { data, error } = await supabase.from("wishlists").select("bag_id").eq("user_id", user.id)

        if (error) {
          console.warn("Could not load wishlist:", error.message)
          setWishlist([])
          return
        }

        if (data) {
          setWishlist(data.map((item) => item.bag_id))
        }
      } catch (error) {
        console.warn("Error loading wishlist:", error)
        setWishlist([])
      }
    }

    loadWishlist()
  }, [user, supabase])

  const toggleWishlist = async (id: string) => {
    if (!user || !supabase) {
      // Guardar accion pendiente y mostrar LoginModal
      setPendingAction(() => () => toggleWishlist(id))
      setShowLoginModal(true)
      return
    }

    try {
      if (wishlist.includes(id)) {
        const { error } = await supabase.from("wishlists").delete().eq("user_id", user.id).eq("bag_id", id)

        if (error) throw error

        setWishlist(wishlist.filter((itemId) => itemId !== id))
      } else {
        const { error } = await supabase.from("wishlists").insert({
          user_id: user.id,
          bag_id: id,
          created_at: new Date().toISOString(),
        })

        if (error) throw error

        setWishlist([...wishlist, id])
      }
    } catch (error) {
      console.error("Error toggling wishlist:", error)
    }
  }

  const essentielBags = bags.filter((bag) => bag.membership_type === "essentiel")
  const signatureBags = bags.filter((bag) => bag.membership_type === "signature")
  const priveBags = bags.filter((bag) => bag.membership_type === "prive")

  if (loading) {
    return (
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="flex justify-center mb-8">
            <div className="flex gap-2">
              {[t("tabAll"), "L'Essentiel", "Signature", "Privé"].map((tab) => (
                <div key={tab} className="h-9 w-24 rounded-md bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-lg overflow-hidden border border-slate-100">
                <div className="aspect-square bg-slate-100 animate-pulse" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-slate-100 animate-pulse rounded w-2/3" />
                  <div className="h-3 bg-slate-100 animate-pulse rounded w-1/2" />
                  <div className="h-8 bg-slate-100 animate-pulse rounded w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="py-16 bg-white">
      <div className="container mx-auto px-4">
        <Tabs defaultValue="all" className="w-full">
          <div className="flex justify-center mb-8">
            <TabsList className="bg-slate-100">
              <TabsTrigger value="all" className="text-sm">
                {t("tabAll")}
              </TabsTrigger>
              <TabsTrigger value="essentiel" className="text-sm">
                L'Essentiel
              </TabsTrigger>
              <TabsTrigger value="signature" className="text-sm">
                Signature
              </TabsTrigger>
              <TabsTrigger value="prive" className="text-sm">
                Privé
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="all">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {bags.map((bag) => (
                <BagCard
                  key={bag.id}
                  bag={bag}
                  inWishlist={wishlist.includes(bag.id)}
                  onToggleWishlist={toggleWishlist}
                  membershipTier={(bag.membership_type || "essentiel") as "essentiel" | "signature" | "prive"}
                  user={user}
                  userMembership={userMembership}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="essentiel">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {essentielBags.map((bag) => (
                <BagCard
                  key={bag.id}
                  bag={bag}
                  inWishlist={wishlist.includes(bag.id)}
                  onToggleWishlist={toggleWishlist}
                  membershipTier="essentiel"
                  user={user}
                  userMembership={userMembership}
                />
              ))}
            </div>
            <div className="mt-12 p-6 bg-rose-nude/10 rounded-lg">
              <h3 className="font-serif text-xl text-slate-900 mb-4">{t("essentielPromoTitle")}</h3>
              <p className="text-slate-700 mb-4">{t("essentielPromoDesc")}</p>
              <Button className="bg-indigo-dark text-white hover:bg-indigo-dark/90">
                <Link href="/signup?plan=essentiel">{t("essentielPromoCta")}</Link>
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="signature">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {signatureBags.map((bag) => (
                <BagCard
                  key={bag.id}
                  bag={bag}
                  inWishlist={wishlist.includes(bag.id)}
                  onToggleWishlist={toggleWishlist}
                  membershipTier="signature"
                  user={user}
                  userMembership={userMembership}
                />
              ))}
            </div>
            <div className="mt-12 p-6 bg-rose-pastel/20 rounded-lg">
              <h3 className="font-serif text-xl text-slate-900 mb-4">{t("signaturePromoTitle")}</h3>
              <p className="text-slate-700 mb-4">{t("signaturePromoDesc")}</p>
              <Button className="bg-indigo-dark text-white hover:bg-indigo-dark/90">
                <Link href="/signup?plan=signature">{t("signaturePromoCta")}</Link>
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="prive">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {priveBags.map((bag) => (
                <BagCard
                  key={bag.id}
                  bag={bag}
                  inWishlist={wishlist.includes(bag.id)}
                  onToggleWishlist={toggleWishlist}
                  membershipTier="prive"
                  user={user}
                  userMembership={userMembership}
                />
              ))}
            </div>
            <div className="mt-12 p-6 bg-indigo-dark/10 rounded-lg">
              <h3 className="font-serif text-xl text-slate-900 mb-4">{t("privePromoTitle")}</h3>
              <p className="text-slate-700 mb-4">{t("privePromoDesc")}</p>
              <Button className="bg-indigo-dark text-white hover:bg-indigo-dark/90">
                <Link href="/signup?plan=prive">{t("privePromoCta")}</Link>
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </section>
  )
}

function BagCard({
  bag,
  inWishlist,
  onToggleWishlist,
  membershipTier,
  user,
  userMembership,
}: {
  bag: any
  inWishlist: boolean
  onToggleWishlist: (id: string) => void
  membershipTier: "essentiel" | "signature" | "prive"
  user: any
  userMembership: string | null
}) {
  const [isAddingToWaitlist, setIsAddingToWaitlist] = useState(false)
  const [isInWaitlist, setIsInWaitlist] = useState(false)
  const [isReserving, setIsReserving] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [showPassSelector, setShowPassSelector] = useState(false)
  const [availablePasses, setAvailablePasses] = useState<any[]>([])
  const [selectedPassId, setSelectedPassId] = useState<string | null>(null)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false)
  // Modo Colecciona: selector Descubre/Colecciona (mismo que en la ficha del bolso).
  // selectedModeRef = lo que acaba de elegir en el selector (se consume al reintentar la reserva);
  // activeModeRef = el modo con el que sigue la reserva en curso (pase, carrito o reserva directa).
  const [showModeSelector, setShowModeSelector] = useState(false)
  const selectedModeRef = useRef<"discover" | "collect" | null>(null)
  const activeModeRef = useRef<"discover" | "collect" | null>(null)
  const [weeklyAccepted, setWeeklyAccepted] = useState(false)
  const [upgradeRequiredTier, setUpgradeRequiredTier] = useState<string>("prive")
  const [activeBagDialog, setActiveBagDialog] = useState<{ open: boolean; bagLabel: string; opensAt?: string | null }>({
    open: false,
    bagLabel: "",
    opensAt: null,
  })
  // "Proximo bolso": con un bolso en curso y en los ultimos 7 dias del ciclo, se puede reservar UNO mas que queda
  // en cola y sale cuando recibimos la devolucion del actual (ver lib/next-bag-queue.ts).
  const { nextBag, refreshNextBag } = useNextBag(user?.id)
  const [showQueueConfirm, setShowQueueConfirm] = useState(false)
  const queueConfirmedRef = useRef(false)
  const [wasQueued, setWasQueued] = useState(false)

  const t = useTranslations("catalog")
  const locale = useLocale()
  const { toast } = useToast()
  const { addItem } = useCart()
  const router = useRouter()

  const supabase = useMemo(() => getSupabaseBrowser(), [])

  const isAvailable = bag.status === "available"
  const isColecciona = bag.status === "colecciona"

  useEffect(() => {
    const checkWaitlist = async () => {
      if (!user || isAvailable || !supabase) return

      try {
        const { data } = await supabase
          .from("waitlist")
          .select("id")
          .eq("user_id", user.id)
          .eq("bag_id", bag.id)
          .maybeSingle()

        setIsInWaitlist(!!data)
      } catch {
        // No está en la lista
      }
    }
    checkWaitlist()
  }, [user, bag.id, isAvailable, supabase])

  const checkIfNeedsPass = async (): Promise<boolean> => {
    if (!user || !userMembership) return false

    const bagTier = bag.membership_type?.toLowerCase() || "essentiel"

    if (userMembership === "petite" && ["essentiel", "signature", "prive"].includes(bagTier)) {
      return true
    }

    if (userMembership === "free") {
      return false
    }

    if (userMembership === "prive") return false
    if (userMembership === "signature" && bagTier !== "prive") return false
    if (userMembership === "essentiel" && bagTier === "essentiel") return false

    return false
  }

  const loadAvailablePasses = async () => {
    if (!user || !supabase) return []

    const bagTier = bag.membership_type?.toLowerCase() || "essentiel"

    try {
      const { data: passes, error } = await supabase
        .from("bag_passes")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "available")
        .eq("pass_tier", bagTier)
        .order("created_at", { ascending: false })

      if (error) {
        console.error("[v0] Error loading passes:", error)
        return []
      }

      return passes || []
    } catch (error) {
      console.error("[v0] Error loading passes:", error)
      return []
    }
  }

  const handleQuickReserve = async () => {
    if (!user) {
      setPendingAction(() => handleQuickReserve)
      setShowLoginModal(true)
      return
    }

    // BLOQUEO: si la socia ya tiene un bolso en curso, no puede reservar otro... salvo su "proximo bolso" en los
    // ultimos 7 dias del ciclo (queda en cola). Aplica a todas las membresias (Petite, L'Essentiel, Signature, Prive).
    const queueMode = !!nextBag?.canQueue
    if (nextBag?.hasBagInHand && !queueMode) {
      setActiveBagDialog({
        open: true,
        bagLabel: nextBag.ongoing?.bagLabel || t("currentBagFallback"),
        opensAt: nextBag.reason === "window_closed" ? nextBag.windowOpensAt : null,
      })
      return
    }
    if (queueMode && !queueConfirmedRef.current) {
      setShowQueueConfirm(true)
      return
    }
    queueConfirmedRef.current = false
    if (!nextBag && supabase) {
      // Sin estado del servidor (fallo de red): comprobacion basica de bolso activo.
      const { data: ongoing } = await supabase
        .from("reservations")
        .select("id, bags(name, brand)")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()

      if (ongoing) {
        const bagInfo = (ongoing as any).bags
        const bagLabel = bagInfo
          ? `${bagInfo.brand || ""} ${bagInfo.name || ""}`.trim()
          : t("currentBagFallback")
        setActiveBagDialog({ open: true, bagLabel, opensAt: null })
        return
      }
    }

    // Modo Colecciona: si el bolso se ofrece en Colecciona, la socia elige modo ANTES de reservar
    // o de comprar el pase (esta ruta no pasaba por el selector, solo la ficha del bolso).
    // (En "proximo bolso" no se ofrece Colecciona: se puede activar desde el panel cuando el bolso llegue.)
    const hasCollectOption = !queueMode && bag.purchase_price != null && Number(bag.purchase_price) > 0
    const pickedMode = selectedModeRef.current
    selectedModeRef.current = null
    if (hasCollectOption && !pickedMode) {
      setShowModeSelector(true)
      return
    }
    activeModeRef.current = hasCollectOption ? pickedMode : null

    const needsPass = await checkIfNeedsPass()

    if (needsPass) {
      const passes = await loadAvailablePasses()
      setAvailablePasses(passes)

      if (passes.length === 0) {
        const tierNames = { essentiel: "L'Essentiel", signature: "Signature", prive: "Privé" }
        const tierPrices = { essentiel: 52, signature: 99, prive: 137 }
        const bagTier = bag.membership_type?.toLowerCase() || "essentiel"

      const bagPassItem = {
        id: `bag-pass-${bag.id}-${Date.now()}`,
        name: `Pase Bolso ${tierNames[bagTier as keyof typeof tierNames]}`,
        price: `${tierPrices[bagTier as keyof typeof tierPrices]}€`,
        billingCycle: "weekly" as const,
        description: `${bag.brand} ${bag.name}`,
        image: bag.images?.[0] || "/placeholder.svg?height=200&width=200",
        brand: bag.brand,
        itemType: "bag-pass" as const,
        bagId: bag.id,
        ...(activeModeRef.current === "collect" ? { ownershipMode: "collect" as const } : {}),
      }

        addItem(bagPassItem)

        toast({
          title: t("toastPassAddedTitle"),
          description: t("toastPassAddedDesc", { tier: tierNames[bagTier as keyof typeof tierNames] }),
          duration: 3000,
        })

        setTimeout(() => {
          router.push("/cart")
        }, 500)

        return
      }

      setWeeklyAccepted(false)
      setShowPassSelector(true)
      return
    }

    await executeReservation(null)
  }

  const executeReservation = async (passId: string | null) => {
    setIsReserving(true)
    setShowPassSelector(false)

    try {


      const startDate = new Date()
      // end_date lo calcula el servidor segun billing_cycle (7d pase, 30d mensual, 90d trimestral)
      const requestBody: any = {
        bag_id: bag.id,
        start_date: startDate.toISOString(),
        end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // fallback 30d, server sobreescribe
      }

      if (passId) {
        requestBody.usePassId = passId
      }

      const response = await fetch("/api/user/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": user.id,
        },
        body: JSON.stringify(requestBody),
      })

      const data = await response.json()

      if (!response.ok) {
        setIsReserving(false)

        // Bolso fuera de tier → mostrar dialog elegante de upgrade (no toast rojo)
        if (data.needsUpgrade && data.requiredTier) {
          setUpgradeRequiredTier(data.requiredTier)
          setShowUpgradeDialog(true)
          return
        }

        // Sin membresía activa → redirigir al carrito con contexto de compra
        if (
          data.error?.includes("membresía debe estar activa") ||
          data.error?.includes("requiere una membresía") ||
          data.error?.includes(tr("Actualiza tu membresía", "Upgrade your membership")) ||
          data.requiresPass
        ) {
          const cartUrl = new URL("/cart", window.location.origin)
          if (bag.membership_type) cartUrl.searchParams.set("plan", bag.membership_type.toLowerCase())
          cartUrl.searchParams.set("bag", bag.id)
          router.push(cartUrl.pathname + cartUrl.search)
          return
        }

        // Bolso ya en posesion: modal centrado
        if (data.code === "ACTIVE_RESERVATION_IN_PROGRESS") {
          setIsReserving(false)
          setActiveBagDialog({
            open: true,
            bagLabel: t("currentBagFallback"),
            opensAt: data.reason === "window_closed" ? data.nextBagWindowOpensAt : null,
          })
          return
        }

        const fullMsg = data.details
          ? `${trMsg(tr(data.error || t("reservationError"), apiEn(data.error) ?? t("reservationError")))} (${data.details})`
          : trMsg(tr(data.error || t("reservationError"), apiEn(data.error) ?? t("reservationError")))
        throw new Error(fullMsg)
      }

      // Modo Colecciona elegido: se registra ahora que la reserva existe. Si falla, la reserva
      // sigue en pie (modo Descubre) y la socia puede usar "Convertir en mio" en su panel.
      if (activeModeRef.current === "collect" && !data.queued) {
        try {
          const modeRes = await fetch("/api/user/ownership-progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bag_id: bag.id, mode: "collect", autochargeAccepted: weeklyAccepted }),
          })
          if (!modeRes.ok) {
            const modeJson = await modeRes.json().catch(() => ({}))
            toast({
              variant: "destructive",
              title: t("collectFailedTitle"),
              // El mensaje del servidor llega en español: en inglés se usa el propio.
              description: (locale !== "en" && modeJson.error) || t("collectFailedDesc"),
              duration: 6000,
            })
          }
        } catch {
          // la reserva ya esta creada; no se bloquea
        }
        activeModeRef.current = null
      }

      queueConfirmedRef.current = false
      setWasQueued(!!data.queued)
      setShowSuccess(true)
      setIsReserving(false)
      refreshNextBag()

      toast({
        title: data.queued ? t("nextBagSuccessTitle") : t("toastReserveCreatedTitle"),
        description: data.queued ? t("nextBagSuccessSub") : t("toastReserveCreatedDesc"),
        duration: 2000,
      })

      setTimeout(() => {
        window.location.href = data.queued ? "/dashboard" : "/dashboard/reservas"
      }, 1500)
    } catch (error: any) {
      setIsReserving(false)

      toast({
        variant: "destructive",
        title: t("toastReserveErrorTitle"),
        description: tr(error.message || t("toastReserveErrorDesc"), apiEn(error.message) ?? t("toastReserveErrorDesc")),
        duration: 5000,
      })
    }
  }

  const addToWaitlistHandler = async () => {
    if (!user || !supabase) {
      setPendingAction(() => addToWaitlistHandler)
      setShowLoginModal(true)
      return
    }

    setIsAddingToWaitlist(true)
    const success = await addToWaitlist(user.id, bag.id)

    if (success) {
      setIsInWaitlist(true)
    }
    setIsAddingToWaitlist(false)
  }

  const membershipColors = {
    essentiel: "bg-rose-nude text-slate-900",
    signature: "bg-rose-pastel/50 text-slate-900",
    prive: "bg-indigo-dark text-white",
  }

  const membershipNames = {
    essentiel: "L'Essentiel",
    signature: "Signature",
    prive: "Privé",
  }

  const monthlyPrice = MEMBERSHIP_PRICES[membershipTier] || 59

  return (
    <>
      <div className="bg-white rounded-lg overflow-hidden shadow-md relative group">
        <div className="absolute top-3 left-3 z-20">
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${membershipColors[membershipTier]}`}>
            {membershipNames[membershipTier]}
          </span>
        </div>

        <div className="absolute top-3 right-3 z-20">
          <button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onToggleWishlist(bag.id)
            }}
            className="p-2 bg-white/80 backdrop-blur-sm rounded-full shadow-sm hover:bg-white transition-colors"
          >
            <Heart className={`h-5 w-5 ${inWishlist ? "fill-rose-500 text-rose-500" : "text-slate-600"}`} />
          </button>
        </div>

        <div className="relative aspect-square bg-gray-50">
                <Image
                  src={bag.image_url || "/placeholder.svg"}
                  alt={`Alquiler ${bag.brand} ${bag.name}${(bag as { color?: string }).color && (bag as { color?: string }).color !== "Clasico" ? ` ${(bag as { color?: string }).color}` : ""} - Bolso de lujo`}
            width={500}
            height={500}
            className="object-contain w-full h-full p-4"
          />
        </div>

        {!isAvailable && (
          <div className="text-center py-2 border-b border-slate-200 bg-rose-pastel/10">
            <p className="text-sm font-medium tracking-widest text-rose-500">
              {isColecciona ? t("coleccionaBadge") : t("outWithMember")}
            </p>
          </div>
        )}

        <div className="p-4">
          <p className="text-sm text-slate-500">{bag.brand}</p>
          <h3 className="font-serif text-xl text-indigo-dark mb-2">{bag.name}</h3>
          <div className="mb-4">
            <p className="text-lg font-medium text-indigo-dark">
              {monthlyPrice}
              {t("perMonth")}
            </p>
            {bag.retail_price && bag.retail_price > 0 && (
              <p className="text-sm text-slate-500">{t("value", { price: bag.retail_price })}</p>
            )}
          </div>

          {showSuccess && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-center">
              <p className="text-sm text-green-800 font-medium">
                {wasQueued ? t("nextBagSuccessTitle") : t("reserveSuccessTitle")}
              </p>
              <p className="text-xs text-green-600 mt-1">
                {wasQueued ? t("nextBagSuccessSub") : t("reserveSuccessSub")}
              </p>
            </div>
          )}

          {isAvailable ? (
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/catalog/${(bag as { slug?: string }).slug || bag.id}`} className="block">
                <Button
                  variant="outline"
                  className="w-full border-indigo-dark text-indigo-dark hover:bg-indigo-dark hover:text-white transition-colors bg-transparent"
                >
                  <Info className="h-4 w-4 mr-2" />
                  {t("details")}
                </Button>
              </Link>
              <Button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleQuickReserve()
                }}
                disabled={isReserving}
                className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90 transition-colors disabled:opacity-50"
              >
                {isReserving ? (
                  <>
                    <span className="inline-block animate-spin mr-2">⏳</span>
                    {t("processing")}
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4 mr-2" />
                    {nextBag?.canQueue ? t("reserveNext") : t("reserve")}
                  </>
                )}
              </Button>
            </div>
          ) : isColecciona ? (
            <div className="rounded-lg border border-rose-pastel/40 bg-rose-pastel/10 px-4 py-3 text-center">
              <p className="text-sm font-medium text-indigo-dark">{t("coleccionaSold")}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                disabled
                className="w-full bg-rose-pastel/10 border border-rose-pastel/40 text-indigo-dark/70 cursor-not-allowed hover:bg-rose-pastel/10"
              >
                {t("outWithMember")}
              </Button>
              <Button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  addToWaitlistHandler()
                }}
                disabled={isAddingToWaitlist || isInWaitlist}
                variant="outline"
                className="w-full border-indigo-dark text-indigo-dark hover:bg-indigo-dark/5 transition-colors"
              >
                <Heart className={`h-4 w-4 mr-2 ${isInWaitlist ? "fill-rose-500 text-rose-500" : ""}`} />
                {isInWaitlist ? t("inWaitlist") : t("notifyMe")}
              </Button>
            </div>
          )}
        </div>
      </div>

      <Dialog open={showPassSelector} onOpenChange={setShowPassSelector}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("passSelectorTitle")}</DialogTitle>
            <DialogDescription>
              {availablePasses.length === 1
                ? t("passSelectorDescOne", { count: availablePasses.length })
                : t("passSelectorDescMany", { count: availablePasses.length })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 max-h-[300px] overflow-y-auto">
            {availablePasses.map((pass) => (
              <button
                key={pass.id}
                onClick={() => setSelectedPassId(pass.id)}
                className={`w-full p-4 border-2 rounded-lg text-left transition-all ${
                  selectedPassId === pass.id
                    ? "border-indigo-dark bg-indigo-50"
                    : "border-slate-200 hover:border-indigo-dark/50"
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-slate-900">
                      {t("passPrefix")}{" "}
                      {pass.pass_tier === "essentiel"
                        ? "L'Essentiel"
                        : pass.pass_tier === "signature"
                          ? "Signature"
                          : "Privé"}
                    </p>
                    <p className="text-sm text-slate-600">
                      {t("passPurchased", {
                        date: new Date(pass.purchased_at).toLocaleDateString(locale === "en" ? "en-GB" : "es-ES"),
                      })}
                    </p>
                    {pass.expires_at && (
                      <p className="text-xs text-slate-500">
                        {t("passExpires", {
                          date: new Date(pass.expires_at).toLocaleDateString(locale === "en" ? "en-GB" : "es-ES"),
                        })}
                      </p>
                    )}
                  </div>
                  {selectedPassId === pass.id && (
                    <div className="w-6 h-6 rounded-full bg-indigo-dark flex items-center justify-center">
                      <span className="text-white text-sm">✓</span>
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
          {activeModeRef.current === "collect" && (
            <WeeklyAuthorizationCheck checked={weeklyAccepted} onChange={setWeeklyAccepted} />
          )}
          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setShowPassSelector(false)
                setSelectedPassId(null)
              }}
              className="flex-1"
            >
              {t("cancel")}
            </Button>
            <Button
              onClick={() => executeReservation(selectedPassId)}
              disabled={!selectedPassId || isReserving || (activeModeRef.current === "collect" && !weeklyAccepted)}
              className="flex-1 bg-indigo-dark text-white hover:bg-indigo-dark/90"
            >
              {isReserving ? t("processing") : t("confirmReserve")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Selector Descubre / Colecciona */}
      <ModeSelectorDialog
        open={showModeSelector}
        onOpenChange={setShowModeSelector}
        bagName={bag.name}
        bagBrand={bag.brand}
        purchasePrice={bag.purchase_price != null ? Number(bag.purchase_price) : null}
        // Para Petite no se estima en meses: su crédito mezcla cuota y pases.
        monthlyPrice={userMembership === "petite" ? null : monthlyPrice}
        weeklyPass={userMembership === "petite" ? "inform" : undefined}
        onSelect={(mode) => {
          selectedModeRef.current = mode
          setShowModeSelector(false)
          handleQuickReserve()
        }}
      />

      {/* Login Modal */}
      <LoginModal
        open={showLoginModal}
        onOpenChange={setShowLoginModal}
        plan={bag.membership_type || membershipTier}
        bag={bag.id}
        onSuccess={() => {
          setShowLoginModal(false)
          if (pendingAction) {
            pendingAction()
            setPendingAction(null)
          }
        }}
        onClose={() => {
          setShowLoginModal(false)
          setPendingAction(null)
        }}
      />

      {/* Upgrade Membership Dialog (sustituye al toast de error tier-out) */}
      <UpgradeMembershipDialog
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        currentMembership={userMembership}
        requiredTier={upgradeRequiredTier}
        bagBrand={bag.brand}
        bagName={bag.name}
        bagImage={bag.images?.[0] || bag.image_url}
        onBuyPass={() => {
          // Reutilizar el mismo flujo que ya usa el carrito para los pases.
          const tierNames: Record<string, string> = {
            essentiel: "L'Essentiel",
            signature: "Signature",
            prive: "Privé",
          }
          const tierPrices: Record<string, number> = {
            essentiel: 52,
            signature: 99,
            prive: 137,
          }
          const tier = upgradeRequiredTier
                const bagPassItem = {
                  id: `bag-pass-${bag.id}-${Date.now()}`,
                  name: `Pase Bolso ${tierNames[tier] ?? tier}`,
                  price: `${tierPrices[tier] ?? 137}€`,
                  billingCycle: "weekly" as const,
                  description: `${bag.brand} ${bag.name}`,
                  image: bag.images?.[0] || bag.image_url || "/placeholder.svg?height=200&width=200",
                  brand: bag.brand,
                  itemType: "bag-pass" as const,
                  bagId: bag.id,
                  ...(activeModeRef.current === "collect" ? { ownershipMode: "collect" as const } : {}),
                }
          addItem(bagPassItem)
          toast({
            title: t("toastUpgradePassTitle"),
            description: t("toastUpgradePassDesc", { brand: bag.brand, name: bag.name }),
            duration: 3000,
          })
          setTimeout(() => router.push("/cart"), 400)
        }}
      />

      {/* Dialog: confirmar "proximo bolso" (reserva en cola) */}
      <Dialog open={showQueueConfirm} onOpenChange={setShowQueueConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">{t("nextBagTitle")}</DialogTitle>
            <DialogDescription className="pt-2 leading-relaxed text-foreground/80">
              {t.rich("nextBagDesc", {
                label: `${bag.brand} ${bag.name}`.trim(),
                b: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setShowQueueConfirm(false)}>
              {t("cancel")}
            </Button>
            <Button
              onClick={() => {
                queueConfirmedRef.current = true
                setShowQueueConfirm(false)
                handleQuickReserve()
              }}
            >
              {t("nextBagConfirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: bolso ya en posesion (todas las membresias) */}
      <Dialog
        open={activeBagDialog.open}
        onOpenChange={(open) => setActiveBagDialog((s) => ({ ...s, open }))}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {t("activeBagTitle")}
            </DialogTitle>
            <DialogDescription className="pt-2 leading-relaxed text-foreground/80">
              {t.rich("activeBagDesc", {
                label: activeBagDialog.bagLabel,
                b: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
              })}
              {activeBagDialog.opensAt && (
                <>
                  {" "}
                  {t.rich("activeBagWindowDesc", {
                    date: new Date(activeBagDialog.opensAt).toLocaleDateString(locale, { day: "numeric", month: "long" }),
                    b: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
                  })}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={() => setActiveBagDialog({ open: false, bagLabel: "" })}
            >
              {t("understood")}
            </Button>
            <Button onClick={() => router.push("/dashboard")}>
              {t("goDashboard")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
