"use client"

import { useTranslations, useLocale } from "next-intl"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { getSupabaseBrowser } from "@/app/lib/supabase"

interface SMSAuthModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (user: any) => void
  mode?: "signup" | "login"
  plan?: string
  bag?: string
}

export function SMSAuthModal({ isOpen, onClose, onSuccess, mode = "signup", plan, bag }: SMSAuthModalProps) {
  const t = useTranslations("smsModal")
  const isEnglish = useLocale() === "en"
  const [step, setStep] = useState<"phone" | "code" | "profile">("phone")
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [canResend, setCanResend] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resendAttempts, setResendAttempts] = useState(0)
  // Guardamos el usuario verificado para usarlo en el step "profile"
  // sin depender de auth.updateUser (que requiere sesion refrescada)
  const [verifiedUser, setVerifiedUser] = useState<any>(null)

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (resendCooldown > 0) {
      interval = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            setCanResend(true)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [resendCooldown])

  useEffect(() => {
    if (!isOpen) {
      // Reset completo al cerrar
      setStep("phone")
      setPhone("")
      setCode("")
      setError("")
      setCanResend(false)
      setResendCooldown(0)
      setResendAttempts(0)
    }
  }, [isOpen])

  const handleSendCode = async (isResend = false) => {
    // Guardar contexto de compra en sessionStorage antes de autenticar
    if (!isResend && (plan || bag)) {
      const ctx: Record<string, string> = {}
      if (plan) ctx.plan = plan
      if (bag) ctx.bag = bag
      sessionStorage.setItem("semzo_purchase_context", JSON.stringify(ctx))
    }
    setLoading(true)
    setError("")

    try {
      const supabase = getSupabaseBrowser()

      // Check if phone already exists ONLY in signup mode
      if (!isResend && mode === "signup") {
        // La comprobacion devuelve solo si/no (nunca datos de otra persona). Si la funcion aun no existe, se usa la consulta antigua.
        let phoneTaken = false
        const { data: taken, error: rpcError } = await supabase.rpc("phone_registered", { p_phone: phone })
        if (!rpcError) {
          phoneTaken = taken === true
        } else {
          const { data: legacy } = await supabase.from("profiles").select("phone").eq("phone", phone).limit(1).maybeSingle()
          phoneTaken = !!legacy
        }

        if (phoneTaken) {
          setError(t("phoneTaken"))
          setLoading(false)
          return
        }
      }

      const { error } = await supabase.auth.signInWithOtp({
        phone: phone,
        options: {
          channel: "sms",
        },
      })

        if (error) {
        // El detalle tecnico (proveedor, cuenta, codigos) va solo a la consola; la clienta ve un mensaje claro.
        console.error("[sms-auth] error enviando SMS:", error.message)
        const msg = error.message.toLowerCase()
        if (msg.includes("security purposes") || msg.includes("rate limit") || msg.includes("too many")) {
          setError(t("tooMany"))
        } else if (msg.includes("invalid") && msg.includes("phone")) {
          setError(t("invalidPhone"))
        } else {
          setError(t("smsUnavailable"))
        }
      } else {
        if (!isResend) {
          setStep("code")
        }
        setCanResend(false)
        setResendCooldown(60)
        if (isResend) {
          setResendAttempts((prev) => prev + 1)
        }
      }
    } catch (err) {
      setError(t("sendError"))
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    if (resendAttempts >= 3) {
      setError(t("maxResend"))
      return
    }
    await handleSendCode(true)
  }

  const handleVerifyCode = async () => {
    setLoading(true)
    setError("")

    try {
      const supabase = getSupabaseBrowser()

      if (!supabase) {
        setError(t("config"))
        setLoading(false)
        return
      }

const { data, error } = await supabase.auth.verifyOtp({
  phone: phone,
  token: code,
  type: "sms",
  })

      if (error) {
        setError(t("wrongCode"))
        setCanResend(true)
        setResendCooldown(0)
        setLoading(false)
        return
      }

      if (!data?.user) {
        setError(t("unverified"))
        setCanResend(true)
        setResendCooldown(0)
        setLoading(false)
        return
      }

      if (data.user) {
        await new Promise((resolve) => setTimeout(resolve, 1000))

        const { data: existingProfile, error: checkError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .maybeSingle()

        if (!existingProfile) {
          // Solo datos de contacto — estado de membresía e identidad se gestionan en sus tablas propias
          const profileData = {
            id: data.user.id,
            email: data.user.email || `${data.user.phone}@phone.semzoprive.com`,
            phone: data.user.phone || phone,
            full_name: data.user.user_metadata?.full_name || null,
            first_name: data.user.user_metadata?.first_name || null,
            last_name: data.user.user_metadata?.last_name || null,
          }

          const { error: upsertError } = await supabase
            .from("profiles")
            .upsert(profileData, { onConflict: "id", ignoreDuplicates: false })

          if (upsertError && upsertError.code !== "23505") {
            setError(t("profileError"))
            setLoading(false)
            return
          }
        } else {
          const { error: updateError } = await supabase
            .from("profiles")
            .update({
              phone: data.user.phone || phone,
              updated_at: new Date().toISOString(),
            })
            .eq("id", data.user.id)


        }

        const { data: finalProfile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .maybeSingle()

        if (!finalProfile?.full_name) {
          // Guardar usuario para usarlo en step profile sin llamar auth.updateUser
          setVerifiedUser(data.user)
          setStep("profile")
          return
        }

        // Usuario ya tiene nombre — reconciliar estado y navegar a /cart con reload
        try {
          console.log("[RESUME ONBOARDING TRIGGERED]")
          await fetch("/api/resume-onboarding", { method: "POST" })
        } catch {
          // no bloquear el flujo
        }
        try {
          const ctxRaw = sessionStorage.getItem("semzo_purchase_context")
          const ctx = ctxRaw ? JSON.parse(ctxRaw) : {}
          const params = new URLSearchParams()
          if (ctx.plan || plan) params.set("plan", ctx.plan || plan || "")
          if (ctx.bag || bag) params.set("bag", ctx.bag || bag || "")
          sessionStorage.removeItem("semzo_purchase_context")
          const query = params.toString()
          window.location.href = `/cart${query ? `?${query}` : ""}`
        } catch {
          window.location.href = "/cart"
        }
      }
    } catch (err) {
      setError(t("verifyError"))
    } finally {
      setLoading(false)
    }
  }

  const handleCompleteProfile = async () => {
    setLoading(true)
    setError("")

    // Usar el usuario guardado en el step anterior.
    const userId = verifiedUser?.id
    if (!userId) {
      setError(t("sessionLost"))
      setLoading(false)
      return
    }

    // Llamar al endpoint server-side (usa supabaseAdmin, no depende de
    // cookies/sesion del browser — funciona en webviews de Instagram/FB).
    // AbortController con timeout de 8s para no quedarnos colgados.
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)

    try {
      const res = await fetch("/api/auth/complete-sms-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          phone,
          fullName: name.trim(),
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(!isEnglish && data?.message ? `No se pudo guardar el nombre: ${data.message}. Inténtalo de nuevo.` : t("nameError"))
        setLoading(false)
        return
      }

      // Reconciliar estado tras alta SMS: el usuario puede tener intent previo.
      try {
        console.log("[RESUME ONBOARDING TRIGGERED]")
        await fetch("/api/resume-onboarding", { method: "POST" })
      } catch {
        // no bloquear el flujo
      }

      // En webviews de Instagram/Facebook las cookies de sesion no se propagan
      // al resto de la pagina sin un reload completo. Hacemos navegacion dura
      // hacia /cart preservando plan/bag para que el carrito arranque con sesion activa.
      try {
        const ctxRaw = sessionStorage.getItem("semzo_purchase_context")
        const ctx = ctxRaw ? JSON.parse(ctxRaw) : {}
        const params = new URLSearchParams()
        if (ctx.plan || plan) params.set("plan", ctx.plan || plan || "")
        if (ctx.bag || bag) params.set("bag", ctx.bag || bag || "")
        sessionStorage.removeItem("semzo_purchase_context")
        const query = params.toString()
        window.location.href = `/cart${query ? `?${query}` : ""}`
      } catch {
        window.location.href = "/cart"
      }
    } catch (err: any) {
      clearTimeout(timeout)
      if (err?.name === "AbortError") {
        setError(t("slow"))
      } else {
        setError(t("completeError"))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "signup" ? t("titleSignup") : t("titleLogin")}
          </DialogTitle>
        </DialogHeader>

        {step === "phone" && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="phone">{t("phoneLabel")}</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="+34 600 000 000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <p className="text-sm text-gray-600 mt-1">{t("countryCode")}</p>
            </div>
            {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md whitespace-pre-line">{error}</div>}
            <Button onClick={() => handleSendCode(false)} disabled={!phone || loading} className="w-full">
              {loading ? t("sending") : t("sendCode")}
            </Button>
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-2">{t("smsProblems")}</p>
              <Button
                variant="outline"
                onClick={() => {
                  const params = new URLSearchParams()
                  if (plan) params.set("plan", plan)
                  if (bag) params.set("bag", bag)
                  const query = params.toString()
                  window.location.href = `/signup${query ? `?${query}` : ""}`
                }}
                className="w-full"
              >
                {t("signupEmail")}
              </Button>
            </div>
          </div>
        )}

        {step === "code" && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="code">{t("codeLabel")}</Label>
              <Input
                id="code"
                type="text"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={6}
              />
              <p className="text-sm text-gray-600 mt-1">{t("sentTo", { phone })}</p>
              <p className="text-xs text-amber-600 mt-1">{t("expires")}</p>
            </div>
            {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md whitespace-pre-line">{error}</div>}

            <div className="text-center space-y-2">
              <p className="text-sm text-gray-600">{t("noCode")}</p>
              {resendCooldown > 0 ? (
                <p className="text-sm text-gray-500">{t("resendIn", { seconds: resendCooldown })}</p>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResendCode}
                  disabled={!canResend || loading || resendAttempts >= 3}
                  className="text-sm"
                >
                  {resendAttempts >= 3 ? t("maxReached") : t("resend")}
                </Button>
              )}
              {resendAttempts > 0 && resendAttempts < 3 && (
                <p className="text-xs text-gray-500">{t("resends", { count: resendAttempts })}</p>
              )}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("phone")} className="flex-1">
                {t("changeNumber")}
              </Button>
              <Button onClick={handleVerifyCode} disabled={!code || loading} className="flex-1">
                {loading ? t("verifying") : t("verify")}
              </Button>
            </div>
          </div>
        )}

        {step === "profile" && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">{t("fullName")}</Label>
              <Input
                id="name"
                type="text"
                placeholder={t("namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button onClick={handleCompleteProfile} disabled={!name || loading} className="w-full">
              {loading ? t("completing") : t("complete")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default SMSAuthModal
