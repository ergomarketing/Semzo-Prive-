"use client"
import { trackSignUp } from "@/lib/track-signup"
import { useCart } from "@/app/contexts/cart-context"
import type React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import Image from "next/image"
import Link from "next/link"
import { useState, useEffect, useMemo, useRef } from "react"
import { Info, Tag, Gift, Loader2, X, Check, Trash2, ArrowLeft, ShoppingBag, Shield } from "lucide-react"
import { getSupabaseBrowser } from "@/lib/supabase-browser"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { IdentityVerificationModal } from "@/app/components/identity-verification-modal"
import { toast as showToast } from "@/hooks/use-toast"

// react-toastify no esta montado en el layout (su <ToastContainer/> nunca se
// renderiza), por lo que toast.error/success/info se disparaban pero no se
// veian nunca en pantalla. Este wrapper usa el sistema de toasts que si esta
// conectado a <Toaster/> en app/layout.tsx.
const toast = {
  success: (message: string) => showToast({ description: message }),
  error: (message: string) => showToast({ description: message, variant: "destructive" as const }),
  info: (message: string) => showToast({ description: message }),
  warning: (message: string) => showToast({ description: message, variant: "destructive" as const }),
}
import { useRouter, useSearchParams } from "next/navigation"
import { PENDING_PROMO_KEY } from "@/lib/promo-code"
import { couponDiscountCents, membershipItemsCents, priceToCents } from "@/lib/cart-discount"
import SMSAuthModal from "@/app/components/sms-auth-modal"
import { LoginModal } from "@/app/components/login-modal"
import { useRequireAuth } from "@/app/hooks/useRequireAuth"
import { useAuth } from "@/app/hooks/useAuth"
import { WeeklyAuthorizationCheck } from "@/app/components/weekly-authorization-check"

function analyzeCartItems(items: any[]) {
  const bagPassItem = items.find((item) => {
    const itemType = (item.itemType || "").toLowerCase()
    return itemType === "bag-pass"
  })

  const membershipItem = items.find((item) => {
    const itemType = (item.itemType || "").toLowerCase()
    return itemType === "membership"
  })

  let membershipType = null
  if (membershipItem) {
    const itemId = (membershipItem.id || "").toLowerCase()
    if (itemId.includes("petite")) {
      membershipType = "petite"
    } else if (itemId.includes("essentiel")) {
      membershipType = "essentiel"
    } else if (itemId.includes("signature")) {
      membershipType = "signature"
    } else if (itemId.includes("prive") || itemId.includes("privé")) {
      membershipType = "prive"
    }
  }

  let bagPassTier = null
  if (bagPassItem) {
    const itemId = (bagPassItem.id || "").toLowerCase()
    const itemName = (bagPassItem.name || "").toLowerCase()
    const haystack = `${itemId} ${itemName}`
    if (haystack.includes("essential") || haystack.includes("essentiel")) {
      bagPassTier = "essentiel"
    } else if (haystack.includes("signature")) {
      bagPassTier = "signature"
    } else if (haystack.includes("prive") || haystack.includes("privé") || haystack.includes("premium")) {
      bagPassTier = "prive"
    }
  }

  const billingCycle =
    membershipItem?.billingCycle ||
    membershipItem?.period ||
    (membershipItem?.id?.toLowerCase().includes("weekly") ? "weekly" : "monthly")

  return {
    membershipItem: membershipItem
      ? {
          id: membershipItem.id,
          name: membershipItem.name,
          itemType: membershipItem.itemType,
        }
      : null,
    bagPassItem: bagPassItem
      ? {
          id: bagPassItem.id,
          name: bagPassItem.name,
          itemType: bagPassItem.itemType,
          bagId: bagPassItem.bagId || null,
          ownershipMode: (bagPassItem as any).ownershipMode === "collect" ? "collect" : null,
        }
      : null,
    membershipType,
    bagPassTier,
    billingCycle,
    isBagPassOnly: !membershipItem && !!bagPassItem,
  }
}

const MEMBERSHIP_PLANS: Record<string, { name: string; price: number }> = {
  essentiel: { name: "L'Essentiel", price: 59 },
  signature: { name: "Signature", price: 149 },
  prive: { name: "Privé", price: 279 },
}

export default function CartClient({ initialUser }: { initialUser?: any } = {}) {
  const { items, removeItem, total, itemCount, clearCart, addItem, isHydrated } = useCart()
  const { user: authUser } = useAuth()
  const [user, setUser] = useState<any>(initialUser || null)
  const searchParams = useSearchParams()

  // Sincronizar user con useAuth (fuente de verdad más fiable que getSession)
  useEffect(() => {
    if (authUser && !user) {
      setUser(authUser)
    }
  }, [authUser])
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [weeklyAccepted, setWeeklyAccepted] = useState(false)
  const [identityVerified, setIdentityVerified] = useState(false)
  const [showVerificationModal, setShowVerificationModal] = useState(false)
  const [verificationUrl, setVerificationUrl] = useState<string | null>(null)
  const [verificationSessionId, setVerificationSessionId] = useState<string | null>(null)
  const [creatingVerification, setCreatingVerification] = useState(false)
  const [verificationError, setVerificationError] = useState<string | null>(null)

  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authEmail, setAuthEmail] = useState("")
  const [authPassword, setAuthPassword] = useState("")
  const [authMode, setAuthMode] = useState<"login" | "register">("register")
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState("")

  const [extendedFormData, setExtendedFormData] = useState({
    fullName: "",
    phone: "",
    documentType: "dni",
    documentNumber: "",
    address: "",
    city: "",
    postalCode: "",
    country: "España",
    email: "",
  })
  const [extendedFormCompleted, setExtendedFormCompleted] = useState(false)
  const [savingExtendedForm, setSavingExtendedForm] = useState(false)

  const [couponCode, setCouponCode] = useState("")
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null)
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState("")

  const [giftCardCode, setGiftCardCode] = useState("")
  const [appliedGiftCard, setAppliedGiftCard] = useState<any>(null)
  const [giftCardLoading, setGiftCardLoading] = useState(false)
  const [giftCardError, setGiftCardError] = useState("")

  const router = useRouter()
  
  // Hook para login modal con accion pendiente
  const { 
    showLoginModal, 
    setShowLoginModal, 
    requireAuth, 
    executePendingAction 
  } = useRequireAuth()

  const [checkoutLoading, setCheckoutLoading] = useState(false)
 const [activeReservationDialogOpen, setActiveReservationDialogOpen] = useState(false)

  const refetchUserProfile = async () => {
    const supabase = getSupabaseBrowser()
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const currentUser = session?.user
    if (currentUser) {
      setUser(currentUser)
      setAuthEmail(currentUser.email || "")

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, first_name, last_name, phone, document_number, document_type, shipping_address, shipping_city, shipping_postal_code, shipping_country")
        .eq("id", currentUser.id)
        .maybeSingle()

      const hasExtendedData = profile?.full_name && profile?.phone && profile?.document_number && profile?.shipping_address
      setExtendedFormCompleted(!!hasExtendedData)

      // Verificar desde identity_verifications (FUENTE DE VERDAD)
      const { data: verification } = await supabase
        .from("identity_verifications")
        .select("status")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()

      const isVerified = verification?.status === "verified" || verification?.status === "approved"
      setIdentityVerified(isVerified)

      if (profile) {
        setExtendedFormData((prev) => ({
          ...prev,
          fullName: profile.full_name || "",
          phone: profile.phone || "",
          documentType: profile.document_type || "",
          documentNumber: profile.document_number || "",
          address: profile.shipping_address || "",
          city: profile.shipping_city || "",
          postalCode: profile.shipping_postal_code || "",
          email: currentUser.email || "",
        }))
      }
    }
  }

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = getSupabaseBrowser()
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (session?.user) {
        setUser(session.user)
        // Fetch profile data to determine extendedFormCompleted
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, first_name, last_name, phone, document_number, document_type, shipping_address, shipping_city, shipping_postal_code, shipping_country")
          .eq("id", session.user.id)
          .maybeSingle()

        const hasExtendedData = profile?.full_name && profile?.phone && profile?.document_number && profile?.shipping_address
        setExtendedFormCompleted(!!hasExtendedData)

        // Verificar identidad desde identity_verifications (FUENTE DE VERDAD)
        const { data: identityRec } = await supabase
          .from("identity_verifications")
          .select("status")
          .eq("user_id", session.user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()

        setIdentityVerified(identityRec?.status === "verified" || identityRec?.status === "approved")

        if (profile) {
          setExtendedFormData((prev) => ({
            ...prev,
            fullName: profile.full_name || "",
            phone: profile.phone || "",
            documentType: profile.document_type || "",
            documentNumber: profile.document_number || "",
            address: profile.shipping_address || "",
            city: profile.shipping_city || "",
            postalCode: profile.shipping_postal_code || "",
            email: session.user.email || "",
          }))
        }
      }
    }

    checkAuth()
  }, [items.length])

  // /cart es la única fuente de verdad del carrito. Este useEffect:
  // 1. Lee plan/bag desde URL (o sessionStorage como fallback en el flujo SMS)
  // 2. Construye el item de membresía y lo añade al cart
  // 3. Limpia la URL para que no haya rehidratación doble
  // Se ejecuta UNA SOLA VEZ tras isHydrated=true (guard por useRef).
  const hasBuiltCartRef = useRef(false)
  useEffect(() => {
    if (!isHydrated || hasBuiltCartRef.current) return

    const urlPlan = searchParams.get("plan")
    const urlBag = searchParams.get("bag")

    // Fallback SMS: si el modal SMS hizo window.location.href y los params
    // se perdieron, leemos el contexto que guardó antes de autenticar.
    let plan = urlPlan
    let bag = urlBag
    if (!plan && !bag) {
      try {
        const ctx = sessionStorage.getItem("semzo_purchase_context")
        if (ctx) {
          const parsed = JSON.parse(ctx)
          plan = parsed.plan || null
          bag = parsed.bag || null
        }
      } catch {}
    }

    if (!plan && !bag) return

    // Marcar como ejecutado ANTES del await → evita doble ejecución
    // en React Strict Mode y en reruns accidentales del efecto.
    hasBuiltCartRef.current = true

    const build = async () => {
      sessionStorage.removeItem("semzo_purchase_context")

      let planKey = (plan || "").toLowerCase()
      let bagBrand = ""
      let bagName = ""
      let bagImage = ""

      if (bag) {
        try {
          const supabase = getSupabaseBrowser()
          if (supabase) {
            const { data: bagData } = await supabase
              .from("bags")
              .select("name, brand, image_url, images, membership_type")
              .eq("id", bag)
              .maybeSingle()
            if (bagData) {
              bagBrand = bagData.brand || ""
              bagName = bagData.name || ""
              bagImage = bagData.images?.[0] || bagData.image_url || ""
              if (!planKey && bagData.membership_type) planKey = bagData.membership_type.toLowerCase()
            }
          }
        } catch (err) {
          console.error("[v0] CartClient build bag fetch error:", err)
        }
      }

      const membership = MEMBERSHIP_PLANS[planKey]
      if (!membership) {
        console.warn("[v0] CartClient build: plan no valido", { planKey, plan, bag })
        router.replace("/cart", { scroll: false })
        return
      }

      if (!bagImage) bagImage = `/images/membership-${planKey}.jpg`

      // addItem del CartContext ya es idempotente para membresías:
      // internamente elimina cualquier membresía anterior antes de añadir la nueva.
      addItem({
        id: `${planKey}-membership-monthly${bag ? `-${bag}` : ""}`,
        name: membership.name.toUpperCase(),
        price: `${membership.price}€`,
        billingCycle: "monthly",
        description: bagBrand && bagName ? `${bagBrand} ${bagName}` : `Membresía ${membership.name}`,
        image: bagImage,
        brand: bagBrand || "Semzo Privé",
        itemType: "membership",
      })

      router.replace("/cart", { scroll: false })
    }

    build()
  }, [isHydrated])

  useEffect(() => {
    if (verificationSessionId && user) {
      const interval = setInterval(async () => {
        const response = await fetch(`/api/identity/check-status?userId=${user.id}`)
        const data = await response.json()

        if (data.status === "verified") {
          setIdentityVerified(true)
          clearInterval(interval)
          clearTimeout(timeout)
          setShowVerificationModal(false)
          await refetchUserProfile()
          toast.success("Verificación completada exitosamente")
        }
      }, 15000) // Reduced from 5s to 15s to save function invocations

      const timeout = setTimeout(() => {
        clearInterval(interval)
      }, 300000)

      return () => {
        clearInterval(interval)
        clearTimeout(timeout)
      }
    }
  }, [verificationSessionId, user])

  const handleSaveExtendedForm = async () => {
    if (!user) {
      setShowAuthModal(true)
      toast.error("Debes crear una cuenta antes de continuar")
      return
    }

    setSavingExtendedForm(true)
    try {
      const response = await fetch("/api/user/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          ...extendedFormData,
        }),
      })

      if (response.ok) {
        setExtendedFormCompleted(true)
        toast.success("Datos guardados correctamente")
        await refetchUserProfile()
      } else {
        const error = await response.json()
        console.error("[v0] Error al guardar:", error)
        toast.error(error.error || "Error al guardar datos")
      }
    } catch (error) {
      console.error("[v0] Error:", error)
      toast.error("Error al guardar la información")
    } finally {
      setSavingExtendedForm(false)
    }
  }

  // Un cupon de porcentaje descuenta solo la cuota de la membresia (incluida Petite), nunca
  // los Pases de Bolso. El servidor de cobro aplica el mismo calculo (lib/cart-discount).
  const totalCents = priceToCents(total)
  const membershipCents = membershipItemsCents(items)
  const couponOffCents = couponDiscountCents(appliedCoupon, membershipCents, totalCents - membershipCents)
  const afterCouponCents = Math.max(0, totalCents - couponOffCents)
  const giftCardOffCents = appliedGiftCard ? Math.min(priceToCents(appliedGiftCard.balance), afterCouponCents) : 0
  const finalAmount = (afterCouponCents - giftCardOffCents) / 100

  // Valida y aplica un cupon. `silent`: no mostrar error si falla (aplicacion
  // automatica del codigo de bienvenida; la clienta aun puede escribir otro).
  const applyCouponCode = async (rawCode: string, silent = false) => {
    if (!rawCode.trim()) return

    setCouponLoading(true)
    if (!silent) setCouponError("")

    try {
      const response = await fetch("/api/payments/validate-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couponCode: rawCode.trim(), amount: total, billingCycle: cartAnalysis?.billingCycle }),
      })

      const data = await response.json()

      if (data.valid && data.percentOff && membershipCents === 0) {
        // Solo pases en el carrito: un cupon de porcentaje no descuenta nada.
        if (!silent) setCouponError("Este código descuenta la cuota de la membresía; no se aplica a los Pases de Bolso.")
      } else if (data.valid) {
        setAppliedCoupon({
          code: data.code, // ID de Stripe (no el codigo ingresado)
          promotionCodeId: data.promotionCodeId || null, // Promotion Code (impone restricciones nativas)
          displayCode: rawCode.trim().toUpperCase(), // Para mostrar en UI
          inputCode: rawCode.trim(), // Codigo tal como se escribio, para revalidar si cambia el ciclo
          discount: data.percentOff || data.amountOff || 0,
          type: data.percentOff ? "percent" : "fixed",
          hideDiscount: !!data.hideDiscount, // No mostrar el % / importe (cupones solo trimestrales)
        })
        setCouponCode("")
      } else if (!silent) {
        setCouponError(data.error || "Cupón no válido")
      }
    } catch (error) {
      if (!silent) setCouponError("Error al validar cupón")
    } finally {
      setCouponLoading(false)
    }
  }

  const handleApplyCoupon = () => applyCouponCode(couponCode)

  // Codigo de bienvenida dejado por el pop-up de /membresias. Solo se consume cuando
  // hay sesion iniciada (sin sesion el carrito no muestra el campo de cupon y, tras
  // el login, la pagina puede recargarse): asi sobrevive al registro / inicio de sesion
  // dentro de la misma pestaña y se aplica una sola vez.
  const hasAutoAppliedPromoRef = useRef(false)
  useEffect(() => {
    if (!isHydrated || !user || hasAutoAppliedPromoRef.current) return
    let pending: string | null = null
    try {
      pending = sessionStorage.getItem(PENDING_PROMO_KEY)
    } catch {}
    if (!pending) return
    hasAutoAppliedPromoRef.current = true
    try {
      sessionStorage.removeItem(PENDING_PROMO_KEY)
    } catch {}
    if (appliedCoupon) return
    void applyCouponCode(pending, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, user?.id])

  const handleApplyGiftCard = async () => {
    if (!giftCardCode.trim()) return

    setGiftCardLoading(true)
    setGiftCardError("")

    try {
      const response = await fetch("/api/gift-cards/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: giftCardCode.trim() }),
      })

      const data = await response.json()

      if (data.valid) {
        setAppliedGiftCard({
          id: data.giftCard.id,
          code: giftCardCode.trim(),
          balance: data.balance,
        })
        setGiftCardCode("")
      } else {
        setGiftCardError(data.error || "Gift card no válida")
      }
    } catch (error) {
      setGiftCardError("Error al validar gift card")
    } finally {
      setGiftCardLoading(false)
    }
  }

  const handlePaymentSuccess = () => {
    toast.success("¡Pago procesado! Ahora verifica tu identidad.")
    clearCart()
    router.push("/verify-identity")
  }

  const handleError = (error: string) => {
    toast.error(error)
  }

  const handleAuthSuccess = async (newUser: any) => {
    const supabase = getSupabaseBrowser()

    let user = null
    for (let i = 0; i < 3; i++) {
      const res = await supabase.auth.getUser()
      user = res.data.user
      if (user) break
      await new Promise(r => setTimeout(r, 300))
    }

    if (!user) {
      console.warn("[CART] User still null after retry")
      return
    }

    setUser(user)
    setShowAuthModal(false)

    try {
      const syncResponse = await fetch("/api/sync-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: user.user_metadata?.first_name || "",
          lastName: user.user_metadata?.last_name || "",
          phone: user.phone || user.user_metadata?.phone || "",
        }),
      })

      if (!syncResponse.ok) {
        console.error("[CART] sync-profile error:", syncResponse.status)
      }
    } catch (error) {
      console.error("[CART] Profile sync error (non-blocking):", error)
    }

    toast.success("¡Cuenta creada! Completa tu pedido")
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthLoading(true)
    setAuthError("")

    try {
      const supabase = getSupabaseBrowser()

      if (authMode === "register") {
        // Flujo de compra: crear usuario desde el servidor con email_confirm=true
        // para saltarse la verificacion por correo SOLO en este flujo. Los registros
        // normales fuera del cart siguen requiriendo confirmacion de email.
        const registerRes = await fetch("/api/auth/register-for-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        })
        const registerData = await registerRes.json().catch(() => ({}))

        if (!registerRes.ok && !registerData.exists) {
          setAuthError(registerData.error || "No se pudo crear la cuenta")
          return
        }
        if (registerRes.ok && !registerData.exists) trackSignUp("checkout")

        // Tras crear (o si ya existia), login inmediato. Si el usuario ya existia y
        // la contrasena es correcta, entra; si no, mostramos error claro.
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        })

        if (signInError) {
          if (registerData.exists) {
            setAuthError(
              "Ya existe una cuenta con ese email. Introduce tu contrasena o usa Iniciar Sesion.",
            )
          } else {
            setAuthError(signInError.message || "Error iniciando sesion")
          }
          return
        }

        if (signInData.user && signInData.session) {
          setUser(signInData.user)
          setShowAuthModal(false)
          // Recargar para que las cookies de sesion se propaguen a los endpoints server
          window.location.reload()
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        })

        if (error) throw error

        if (data.user) {
          setUser(data.user)
          setShowAuthModal(false)
          window.location.reload()
        }
      }
    } catch (error: any) {
      setAuthError(error.message)
    } finally {
      setAuthLoading(false)
    }
  }

  const getBillingCycleLabel = (cycle: string) => {
    switch (cycle) {
      case "weekly":
        return "Semanal"
      case "monthly":
        return "Mensual"
      case "quarterly":
        return "Trimestral"
      default:
        return "Mensual"
    }
  }

  const isPetiteCart = items.some((item) => item.id.includes("petite-membership"))

  const cartAnalysis = useMemo(() => {
    return items.length > 0 ? analyzeCartItems(items) : null
  }, [items])
  
  // Si la clienta cambia de ciclo con un cupon aplicado, se revalida: un cupon solo trimestral deja de valer
  const cartBillingCycle = cartAnalysis?.billingCycle
  useEffect(() => {
    if (!appliedCoupon?.inputCode) return
    let cancelled = false
    ;(async () => {
      try {
        const response = await fetch("/api/payments/validate-coupon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ couponCode: appliedCoupon.inputCode, amount: total, billingCycle: cartBillingCycle }),
        })
        const data = await response.json()
        if (!cancelled && (!response.ok || data.valid === false)) {
          setAppliedCoupon(null)
          setCouponError(data.error || "Cupón no válido")
        }
      } catch {
        // Sin red no se quita el cupon: el servidor lo vuelve a comprobar al pagar
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartBillingCycle])

  // Bloquear checkout si el carrito tiene membresía y el usuario no está verificado
  // Excepción: si el total es 0€ con gift card, se permite pagar y la verificación va después
  const needsVerification = !!(cartAnalysis?.membershipType && !identityVerified && !(finalAmount === 0 && appliedGiftCard))
  const needsExtendedForm = cartAnalysis?.membershipType && !extendedFormCompleted

  const handleVerificationComplete = (verified: boolean) => {
    setIdentityVerified(verified)
    setShowVerificationModal(false)
  }

  const handleVerifyIdentity = async () => {
    if (!user) {
      setShowAuthModal(true)
      toast.error("Debes crear una cuenta para continuar")
      return
    }

    setShowVerificationModal(true)
  }
  
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-purple-50 py-12">
        <div className="max-w-7xl mx-auto px-4">
          <h1 className="font-serif text-4xl text-center mb-12">Tu Carrito</h1>
          <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
            <ShoppingBag className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500 text-lg">Tu carrito está vacío</p>
            <Button onClick={() => router.push("/catalog")} className="mt-6 bg-[#2D2A45] hover:bg-[#2D2A45]/90">
              Explorar Catalogo
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const { membershipItem, bagPassItem, membershipType, billingCycle, isBagPassOnly } = cartAnalysis || {
    membershipItem: null,
    bagPassItem: null,
    membershipType: null,
    billingCycle: "weekly",
    isBagPassOnly: false,
  }
  // Pase en Modo Colecciona: hay que autorizar el cobro semanal antes de pagar.
  const needsWeeklyAuthorization = bagPassItem?.ownershipMode === "collect" && !!bagPassItem?.bagId

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-purple-50 py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <Link href="/" className="inline-flex items-center gap-2 text-[#1a1a4b]/70 hover:text-[#1a1a4b] mb-6">
          <ArrowLeft className="h-4 w-4" />
          Volver al resumen
        </Link>

        {items.length > 0 && (
          <div className="space-y-4 mb-6">
            {items.map((item) => (
              <Card key={item.id} className="border border-indigo-dark/10 shadow-sm">
                <CardContent className="p-6">
                  <div className="flex items-start gap-6">
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 bg-rose-nude">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image || "/images/jacquemus-le-chiquito.jpg"}
                        alt={item.name}
                        className="object-cover w-full h-full"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.src = "/images/jacquemus-le-chiquito.jpg"
                        }}
                      />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-serif text-lg text-indigo-dark">{item.name}</h3>
                          <p className="text-sm text-indigo-dark/60 mt-1">{item.description}</p>
                          <span className="inline-block mt-2 px-3 py-1 bg-rose-pastel/30 text-indigo-dark text-xs rounded-full">
                            {/* La cuota de Petite se cobra al mes (19,99 €/mes) */}
                            {getBillingCycleLabel(item.id.includes("petite-membership") ? "monthly" : item.billingCycle)}
                          </span>
                        </div>
                        <div className="text-right flex items-start gap-3">
                          <div>
                            <p className="font-serif text-xl text-indigo-dark">{item.price}</p>
                            <p className="text-sm text-indigo-dark/60">
                              /
                              {item.billingCycle === "weekly" && !item.id.includes("petite-membership")
                                ? "semana"
                                : item.billingCycle === "monthly" || item.id.includes("petite-membership")
                                  ? "mes"
                                  : "trimestre"}
                            </p>
                          </div>
                          <button
                            onClick={() => removeItem(item.id)}
                            className="p-2 text-indigo-dark/40 hover:text-rose-pastel hover:bg-rose-nude rounded-lg transition-colors"
                            title="Eliminar del carrito"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {isPetiteCart && (
          <Card className="mb-6 border border-indigo-dark/10 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3 bg-rose-nude border border-rose-pastel/30 p-4 rounded-lg">
                <Info className="w-5 h-5 text-indigo-dark flex-shrink-0 mt-0.5" />
                <div className="text-sm text-indigo-dark">
                  <p className="font-medium">Membresía Petite + Pase de Bolso</p>
                  <p className="mt-1 text-indigo-dark/70">
                    Tu reserva incluye la cuota mensual de Petite (19,99 €/mes, sin permanencia) y el pase de 7 días para el bolso seleccionado. Puedes renovar
                    semanalmente hasta 3 meses.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* FASE 1: AUTH-FIRST - Las secciones de cupones/gift cards/pago requieren autenticación */}
        {user && (
          <div>
            <Card className="mb-6 border border-indigo-dark/10 shadow-sm">
              <CardContent className="p-6 space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Tag className="w-4 h-4 text-indigo-dark" />
                    <span className="text-sm font-medium text-indigo-dark">¿Tienes un código de descuento?</span>
                  </div>
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between bg-rose-nude border border-rose-pastel/30 p-3 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-indigo-dark" />
                        <span className="text-sm text-indigo-dark">
                          Cupón {appliedCoupon.displayCode || appliedCoupon.code} aplicado
                          {!appliedCoupon.hideDiscount &&
                            (appliedCoupon.type === "percent"
                              ? ` (-${appliedCoupon.discount}% en la cuota)`
                              : ` (-${appliedCoupon.discount}€)`)}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Quitar cupón"
                        onClick={() => setAppliedCoupon(null)}
                        className="-m-2 rounded-md p-2 text-indigo-dark/60 hover:bg-white hover:text-indigo-dark"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="Código de cupón"
                        className="flex-1 border-indigo-dark/20 focus:border-indigo-dark"
                      />
                      <Button
                        onClick={handleApplyCoupon}
                        disabled={couponLoading || !couponCode.trim()}
                        variant="outline"
                        className="border-indigo-dark/20 text-indigo-dark hover:bg-rose-nude bg-transparent"
                      >
                        {couponLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Aplicar"}
                      </Button>
                    </div>
                  )}
                  {couponError && <p className="text-sm text-rose-pastel mt-1">{couponError}</p>}
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Gift className="w-4 h-4 text-indigo-dark" />
                    <span className="text-sm font-medium text-indigo-dark">¿Tienes una Gift Card?</span>
                  </div>
                  {appliedGiftCard ? (
                    <div className="flex items-center justify-between bg-rose-nude border border-rose-pastel/30 p-3 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-indigo-dark" />
                        <span className="text-sm text-indigo-dark">
                          Gift Card aplicada (Saldo: {appliedGiftCard.balance.toFixed(2)}€)
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Quitar gift card"
                        onClick={() => setAppliedGiftCard(null)}
                        className="-m-2 rounded-md p-2 text-indigo-dark/60 hover:bg-white hover:text-indigo-dark"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={giftCardCode}
                        onChange={(e) => setGiftCardCode(e.target.value)}
                        placeholder="SEMZO-XXXX-XXXX"
                        className="flex-1 border-indigo-dark/20 focus:border-indigo-dark"
                      />
                      <Button
                        onClick={handleApplyGiftCard}
                        disabled={giftCardLoading || !giftCardCode.trim()}
                        variant="outline"
                        className="border-indigo-dark/20 text-indigo-dark hover:bg-rose-nude bg-transparent"
                      >
                        {giftCardLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Aplicar"}
                      </Button>
                    </div>
                  )}
                  {giftCardError && <p className="text-sm text-rose-pastel mt-1">{giftCardError}</p>}
                </div>
              </CardContent>
            </Card>

            <Card className="mb-6 border border-indigo-dark/10 shadow-sm">
              <CardContent className="p-6">
                <h3 className="font-serif text-lg text-indigo-dark mb-4">Resumen del pedido</h3>
                <div className="space-y-3">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-indigo-dark/70">{item.name}</span>
                      <span className="text-indigo-dark">{item.price}</span>
                    </div>
                  ))}

                  {appliedCoupon && (
                    <div className="flex justify-between text-sm text-rose-pastel">
                      <span>
                        Descuento {appliedCoupon.displayCode || appliedCoupon.code}
                        {appliedCoupon.type === "percent" ? " (cuota)" : ""}
                      </span>
                      {!appliedCoupon.hideDiscount && <span>-{(couponOffCents / 100).toFixed(2)}€</span>}
                    </div>
                  )}

                  {appliedGiftCard && (
                    <div className="flex justify-between text-sm text-rose-pastel">
                      <span>Gift Card</span>
                      <span>
                        -{(giftCardOffCents / 100).toFixed(2)}€
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-sm">
                    <span className="text-indigo-dark/70">Envío</span>
                    <span className="text-indigo-dark/70">Gratis</span>
                  </div>
                  <div className="border-t border-indigo-dark/10 pt-3 flex justify-between">
                    <span className="font-medium text-indigo-dark">Total</span>
                    <span className="font-serif text-xl text-indigo-dark">{finalAmount.toFixed(2)}€</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="mb-6 border border-indigo-dark/10 shadow-sm">
              <CardContent className="p-6">
                <label className="flex items-start gap-3 cursor-pointer">
                  <Checkbox
                    checked={termsAccepted}
                    onCheckedChange={(checked) => setTermsAccepted(checked as boolean)}
                    className="mt-1 h-4 w-4 rounded border-indigo-dark/30 text-indigo-dark focus:ring-indigo-dark"
                  />
                  <span className="text-sm text-indigo-dark/70">
                    He leído y acepto los{" "}
                    <Link href="/legal/terms" className="text-indigo-dark underline hover:text-rose-pastel">
                      Términos y Condiciones
                    </Link>{" "}
                    y la{" "}
                    <Link href="/legal/privacy" className="text-indigo-dark underline hover:text-rose-pastel">
                      Política de Privacidad
                    </Link>
                  </span>
                </label>
              </CardContent>
            </Card>

            {needsWeeklyAuthorization && (
              <div className="mb-6">
                <WeeklyAuthorizationCheck checked={weeklyAccepted} onChange={setWeeklyAccepted} />
              </div>
            )}

            <div data-payment-section>
              {/* Mandato SEPA (uso limitado) - copy legal obligatorio */}
              <Card className="mb-4 border border-indigo-dark/10 shadow-sm">
                <CardContent className="p-4">
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">
                    Mandato SEPA (uso limitado)
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {"Como medida de seguridad del servicio, SEMZO PRIV\u00C9 podr\u00E1 solicitar la autorizaci\u00F3n de un mandato SEPA Direct Debit exclusivamente como mecanismo de respaldo para la gesti\u00F3n de incidencias graves, incluyendo la no devoluci\u00F3n, p\u00E9rdida o da\u00F1o grave del bolso, conforme a los "}
                    <Link href="/legal/terms" className="text-indigo-dark underline hover:text-rose-pastel" target="_blank" rel="noopener">
                      {"T\u00E9rminos y Condiciones"}
                    </Link>.
                  </p>
                  <p className="text-xs text-slate-600 mt-2">
                    {"Este mandato no se utiliza para pagos recurrentes ni cargos ordinarios, y solo se ejecutar\u00E1 como \u00FAltimo recurso tras los avisos contractuales."}
                  </p>
                </CardContent>
              </Card>

              {/* Boton de pago - PASO 1: create-intent, PASO 2: Stripe Checkout */}

              <Button
                data-checkout-btn
                onClick={async () => {
                  setCheckoutLoading(true)
                  try {
                    // Validacion critica: verificar que el usuario existe
                    if (!user || !user.id) {
                      // Guardar accion pendiente y mostrar login modal
                      setCheckoutLoading(false)
                      await requireAuth(async () => {
                        // Esta accion se ejecutara automaticamente tras login exitoso
                        toast.info("Sesion iniciada. Procesando checkout...")
                        // Re-trigger checkout
                        const checkoutBtn = document.querySelector('[data-checkout-btn]') as HTMLButtonElement
                        if (checkoutBtn) checkoutBtn.click()
                      })
                      return
                    }

                    const acceptRes = await fetch("/api/legal/accept", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ context: "cart_terms" }),
                    })
                    if (!acceptRes.ok) {
                      toast.error("No se pudo registrar la aceptación de los términos. Inténtalo de nuevo.")
                      setCheckoutLoading(false)
                      return
                    }

                    // Verificar que el perfil existe en la base de datos
                    const supabase = getSupabaseBrowser()
                    const { data: profileCheck, error: profileError } = await supabase
                      .from("profiles")
                      .select("id")
                      .eq("id", user.id)
                      .maybeSingle()

                    if (profileError || !profileCheck) {
                      console.error("[v0] Profile not found:", profileError)
                      toast.error("Error: Tu perfil no está registrado. Por favor, contacta soporte.")
                      setCheckoutLoading(false)
                      return
                    }

                    const cycle = billingCycle || "monthly"
                    const type = membershipType || "essentiel"

                    // ==============================================================
                    // PASO 10 (setup): Guardar bolso pendiente para auto-reserva
                    // --------------------------------------------------------------
                    // El bolso escogido se guarda ANTES del pago en localStorage,
                    // para que tras completar Identity + SEPA, onboarding-complete
                    // pueda redirigir a /catalog/[bagId]?reserve=1 y cerrar la
                    // reserva automáticamente en bag-detail.
                    //
                    // El bag_id se obtiene de searchParams o se extrae del id del
                    // item de membresía (formato: <plan>-membership-<cycle>-<bagId>).
                    // ==============================================================
                    try {
                      const urlBagId = searchParams.get("bag")
                      let pendingBagId = urlBagId || null

                      if (!pendingBagId) {
                        const membershipItem = items.find((it: any) => it.id?.includes("-membership-"))
                        if (membershipItem?.id) {
                          const parts = String(membershipItem.id).split("-")
                          if (parts.length >= 4) {
                            pendingBagId = parts.slice(3).join("-")
                          }
                        }
                      }

                      if (pendingBagId) {
                        localStorage.setItem(
                          "semzo_pending_reservation",
                          JSON.stringify({
                            bagId: pendingBagId,
                            savedAt: new Date().toISOString(),
                          }),
                        )
                      }
                    } catch {
                      // No bloquear pago si localStorage falla (webviews restrictivos)
                    }

                    // PASE SUELTO + GIFT CARD 100% — pase suelto no es recurrente
                    // y no requiere tarjeta de garantia. Llamamos directo al
                    // endpoint de bag-passes que ya soporta giftCardCode.
                    if (
                      finalAmount === 0 &&
                      appliedGiftCard &&
                      cartAnalysis?.isBagPassOnly &&
                      cartAnalysis?.bagPassItem
                    ) {
                      try {
                        const res = await fetch("/api/bag-passes/purchase", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            userId: user.id,
                            passTier: cartAnalysis.bagPassTier,
                            bagId: cartAnalysis.bagPassItem.bagId || null,
                            ownershipMode: cartAnalysis.bagPassItem.ownershipMode || null,
                            autochargeAccepted: weeklyAccepted,
                            quantity: 1,
                            giftCardCode: appliedGiftCard.code,
                            paymentMethod: "gift_card",
                          }),
                        })
                        const data = await res.json()
                        if (!res.ok) {
                          toast.error(data.error || "Error procesando la compra del pase")
                          setCheckoutLoading(false)
                          return
                        }
                        toast.success("Pase activado correctamente")
                        clearCart()
                        router.push("/dashboard")
                        return
                      } catch (err: any) {
                        toast.error("Error inesperado: " + (err?.message || "desconocido"))
                        setCheckoutLoading(false)
                        return
                      }
                    }

                    // GIFT CARD 100% en MEMBRESIA: pasa por el MISMO Stripe
                    // Checkout de suscripcion (create-subscription-checkout) que
                    // aplica la gift card como coupon one-time y, gracias a
                    // payment_method_collection: "always", OBLIGA a registrar la
                    // tarjeta de garantia aunque el primer cobro sea 0€. Stripe es
                    // la unica fuente de verdad; el webhook/orquestador exige
                    // identidad + SEPA antes de activar.

                    // PASO 1: Crear intent en DB ANTES de Stripe
                    // IMPORTANTE: enviar `total` (precio original sin descuentos).
                    // create-intent aplica coupon y gift card internamente; si enviamos
                    // finalAmount (ya descontado) se aplicarian dos veces → amount_cents=0
                    // y la Gift Card nunca se debitaria porque create-intent la salta
                    // cuando amount ya esta a 0.
                    const intentRes = await fetch("/api/checkout/create-intent", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        membershipType: type,
                        billingCycle: cycle,
                        amount: total,
                        membershipAmount: membershipCents / 100,
                        coupon: appliedCoupon,
                        giftCard: appliedGiftCard,
                      }),
                    })

                    if (!intentRes.ok) {
                      const intentError = await intentRes.json()
                      throw new Error(intentError.error || "Error al crear intent")
                    }

                    const { intentId } = await intentRes.json()

                    const priceMap: Record<string, Record<string, string>> = {
                      petite: {
                        weekly: "price_1Sx92xKBSKEgBoTnoZwPvKI8",
                        monthly: "price_1Sx92xKBSKEgBoTnoZwPvKI8",
                      },
                      essentiel: {
                        weekly: "price_1RP4LyKBSKEgBoTnJQobCsjs",
                        monthly: "price_1RP4LyKBSKEgBoTnJQobCsjs",
                        quarterly: "price_1SxPFdKBSKEgBoTnUvzx5avc",
                      },
    signature: {
      // Pase Signature 99€/sem: actualmente apunta al price del mensual.
      // Sustituir por el price_id real del pase semanal cuando este disponible.
      weekly: "price_1TMTLrKBSKEgBoTnu7JZzNty",
      monthly: "price_1TMTLrKBSKEgBoTnu7JZzNty", // Signature 149€/mes
      quarterly: "price_1TMTUrKBSKEgBoTnBT60oMX0", // Signature 357€/3 meses
    },
    prive: {
      // Pase Prive 137€/sem: actualmente apunta al price del mensual.
      // Sustituir por el price_id real del pase semanal cuando este disponible.
      weekly: "price_1TMTIiKBSKEgBoTnJiVwAkWT",
      monthly: "price_1TMTIiKBSKEgBoTnJiVwAkWT", // Prive 279€/mes
      quarterly: "price_1TMTVlKBSKEgBoTn0vyFQQ4l", // Prive 669€/3 meses
    },
                    }

                    const { bagPassItem: cartBagPass } = analyzeCartItems(items)
                    let priceId: string | undefined

                    if (!cartBagPass) {
                      // Membresia normal: usar priceId de catalogo
                      priceId = priceMap[type]?.[cycle]
                      if (!priceId) {
                        toast.error("Plan no disponible. Contacta soporte.")
                        return
                      }
                    }
                    // Bag-pass: NO usar priceId de catalogo → price_data dinamico en endpoint

                    // PASO 2: Crear Stripe Checkout
                    // Membresía → priceId fijo + membershipType (mode: subscription)
                    // Bag-pass → amountCents dinamico sin membershipType (mode: payment)
                    const checkoutBody: Record<string, any> = { intentId }
                    if (cartBagPass) {
                      checkoutBody.amountCents = Math.round(finalAmount * 100)
                      checkoutBody.productName = cartBagPass.name || "Pase de Bolso"
                      if ((cartBagPass as any).bagId) {
                        checkoutBody.bagId = (cartBagPass as any).bagId
                        if ((cartBagPass as any).ownershipMode === "collect") {
                          checkoutBody.ownershipMode = "collect"
                          checkoutBody.autochargeAccepted = weeklyAccepted
                        }
                      }
                      if (appliedGiftCard) {
                        checkoutBody.gift_card_id = appliedGiftCard.id
                        // Importe REAL a descontar = mínimo entre saldo GC y precio del pase.
                        // Nunca enviar el saldo total de la GC si supera el precio del artículo.
                        checkoutBody.giftCardAmountEuros = Math.min(appliedGiftCard.balance, total)
                      }
                    } else {
                      // MEMBRESIA: priceId ES OBLIGATORIO, mode SIEMPRE "subscription".
                      // Gift Card se aplica EXCLUSIVAMENTE como descuento (coupon) en Stripe,
                      // NUNCA como cambio de line_items ni de mode.
                      checkoutBody.membershipType = type
                      checkoutBody.billingCycle = cycle
                      checkoutBody.priceId = priceId
                      if (appliedGiftCard) {
                        checkoutBody.gift_card_id = appliedGiftCard.id
                        // Importe REAL a descontar = mínimo entre saldo GC y precio del plan.
                        // Nunca enviar el saldo total de la GC si supera el precio del plan.
                        checkoutBody.giftCardAmountEuros = Math.min(appliedGiftCard.balance, total)
                      }
                    }
                    // Pasar cupón a Stripe para que lo aplique en el checkout
                    if (appliedCoupon) {
                      checkoutBody.coupon = appliedCoupon
                    }

                    // Bag-pass → endpoint de pago único
                    // Membresía → endpoint de suscripción
                    const checkoutEndpoint = cartBagPass
                      ? "/api/stripe/create-payment-checkout"
                      : "/api/stripe/create-subscription-checkout"

                    const res = await fetch(checkoutEndpoint, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(checkoutBody),
                    })

  const data = await res.json()
  if (!res.ok) {
    // Log completo con TODA la informacion que devuelve el endpoint para diagnosticar
    console.error("[v0] Checkout 500 response:", {
      status: res.status,
      error: data.error,
      details: data.details,
      type: data.type,
      code: data.code,
      param: data.param,
      stack: data.stack,
      fullBody: data,
    })
    if (data.code === "ACTIVE_RESERVATION") {
      setCheckoutLoading(false)
      setActiveReservationDialogOpen(true)
      return
    }
    throw new Error(data.details || data.error || "Error al crear checkout")
  }
  
  window.location.href = data.url
  } catch (error: any) {
  console.error("[v0] Checkout error:", error)
  toast.error(error.message || "Error al procesar el pago")
                  } finally {
                    setCheckoutLoading(false)
                  }
                }}
                  disabled={!termsAccepted || checkoutLoading || !user || (needsWeeklyAuthorization && !weeklyAccepted)}
                className="w-full bg-indigo-dark hover:bg-indigo-dark/90 text-white py-6 text-base"
              >
                {checkoutLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Redirigiendo a pago seguro...
                  </>
                ) : (
                  <>Pagar {finalAmount.toFixed(2)}{"€"}</>
                )}
              </Button>

              <p className="text-xs text-center text-indigo-dark/50 mt-3">
                {"Ser\u00E1s redirigido a la p\u00E1gina de pago seguro de Stripe"}
              </p>
            </div>
          </div>
        )}

        {/* Prompt de autenticacion unico para usuarios no logueados */}
        {items.length > 0 && !user && (
          <Card className="mb-6 border-2 border-rose-pastel/30 shadow-lg">
            <CardContent className="p-8 text-center">
  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-rose-nude flex items-center justify-center overflow-hidden">
    <Image src="/images/sp-monogram-v2.png" alt="Semzo Privé" width={40} height={40} className="object-contain" style={{ width: "auto", height: "auto" }} />
  </div>
              <h3 className="font-serif text-xl text-indigo-dark mb-2">Inicia sesión para continuar</h3>
              <p className="text-sm text-indigo-dark/70 mb-6">
                Necesitas una cuenta para aplicar descuentos y completar tu compra
              </p>
              <Button
                onClick={() => setShowLoginModal(true)}
                className="bg-indigo-dark hover:bg-indigo-dark/90 text-white px-8"
              >
                Crear cuenta o iniciar sesión
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="pb-12" />

        {showVerificationModal && (
          <IdentityVerificationModal
            isOpen={showVerificationModal}
            onClose={() => setShowVerificationModal(false)}
            userId={user?.id || ""}
          />
        )}

        {showAuthModal && (
          <SMSAuthModal
            isOpen={showAuthModal}
            onClose={() => setShowAuthModal(false)}
            onSuccess={handleAuthSuccess}
            mode="signup"
          />
        )}

        {/* Login Modal con accion pendiente */}
        <LoginModal
          open={showLoginModal}
          onOpenChange={setShowLoginModal}
          onSuccess={async () => {
            await refetchUserProfile()
            await executePendingAction()
          }}
          onClose={() => setShowLoginModal(false)}
        />

        {/* Dialog: bolso ya en posesion (mismo estilo que catalog-section) */}
        <Dialog open={activeReservationDialogOpen} onOpenChange={setActiveReservationDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-serif text-xl">Ya tienes un bolso en curso</DialogTitle>
              <DialogDescription className="pt-2 leading-relaxed text-foreground/80">
                Para reservar uno nuevo, primero completa la devolución del bolso actual desde tu dashboard.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setActiveReservationDialogOpen(false)}>
                Entendido
              </Button>
              <Button onClick={() => router.push("/dashboard")}>Ir a mi dashboard</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
