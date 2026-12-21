"use client"

import { useTranslations } from "next-intl"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle, CheckCircle2, Loader2, Eye, EyeOff } from "lucide-react"
import { getSupabaseBrowser } from "@/app/lib/supabase"

export default function ResetPasswordPage() {
  const t = useTranslations("resetPassword")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [error, setError] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const [isEmailChange, setIsEmailChange] = useState(false)

  const router = useRouter()

  useEffect(() => {
    // El callback de Supabase (/auth/callback) ya verificó el token OTP y
    // estableció la sesión antes de redirigir aquí. Solo comprobamos que
    // exista una sesión activa; si no, pedimos un nuevo enlace.
    const checkSession = async () => {
      const supabase = getSupabaseBrowser()
      if (!supabase) {
        setError("config")
        return
      }
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session) {
        setError("badLink")
        setIsReady(false)
        return
      }
      setIsReady(true)
    }
    checkSession()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    if (!password || !confirmPassword) {
      setError("required")
      setIsLoading(false)
      return
    }

    if (password !== confirmPassword) {
      setError("mismatch")
      setIsLoading(false)
      return
    }

    if (password.length < 6) {
      setError("tooShort")
      setIsLoading(false)
      return
    }

    try {
      const supabase = getSupabaseBrowser()

      if (!supabase) {
        setError("config")
        setIsLoading(false)
        return
      }

      console.log("[ResetPassword] Updating password...")

      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      })

      if (updateError) {
        console.error("[ResetPassword] Error updating password:", updateError)
        setError("updateError")
        setIsLoading(false)
        return
      }

      if (isEmailChange) {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user?.email) {
          await supabase.from("profiles").update({ email: user.email }).eq("id", user.id)
        }
      }

      console.log("[ResetPassword] Password updated successfully")
      setIsSuccess(true)

      setTimeout(() => {
        router.push("/auth/login")
      }, 3000)
    } catch (error) {
      console.error("[ResetPassword] Exception:", error)
      setError("retryError")
      setIsLoading(false)
    }
  }

  // Pantalla de éxito
  if (isSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-rose-nude/10 to-rose-pastel/5 flex items-center justify-center py-12">
        <div className="container mx-auto px-4 max-w-md">
          <Card className="border-0 shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="font-serif text-2xl text-slate-900 mb-4">
                {isEmailChange ? t("bothUpdated") : t("updatedTitle")}
              </h2>
              <p className="text-slate-600 mb-6">
                {isEmailChange
                  ? t("bothUpdatedText")
                  : t("updatedText")}
              </p>
              <Button
                onClick={() => router.push("/auth/login")}
                className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90"
              >
                {t("goLogin")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Pantalla de error (enlace inválido)
  if (!isReady && error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-rose-nude/10 to-rose-pastel/5 flex items-center justify-center py-12">
        <div className="container mx-auto px-4 max-w-md">
          <Card className="border-0 shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-red-100 flex items-center justify-center">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <h2 className="font-serif text-2xl text-slate-900 mb-4">{t("invalidTitle")}</h2>
              <p className="text-slate-600 mb-6">{t(error)}</p>
              <Button
                onClick={() => router.push("/auth/forgot-password")}
                className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90"
              >
                {t("requestNew")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Pantalla de carga mientras valida el enlace
  if (!isReady) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-rose-nude/10 to-rose-pastel/5 flex items-center justify-center py-12">
        <div className="container mx-auto px-4 max-w-md">
          <Card className="border-0 shadow-xl">
            <CardContent className="p-8 text-center">
              <Loader2 className="animate-spin h-12 w-12 text-indigo-dark mx-auto mb-4" />
              <p className="text-slate-600">{t("validating")}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Formulario de cambio de contraseña
  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-nude/10 to-rose-pastel/5 flex items-center justify-center py-12">
      <div className="container mx-auto px-4 max-w-md">
        <Card className="border-0 shadow-xl">
          <CardHeader className="text-center pb-8">
            <div className="mx-auto mb-4">
              <img src="/images/logo-20semzo-20prive.png" alt="" loading="eager" className="h-12 w-auto mx-auto" />
            </div>
            <CardTitle className="font-serif text-3xl text-slate-900">
              {isEmailChange ? t("setupTitle") : t("newPassword")}
            </CardTitle>
            <p className="text-slate-600">
              {isEmailChange
                ? t("setupText")
                : t("enterNew")}
            </p>
          </CardHeader>

          <CardContent className="px-8 pb-8">
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center">
                <AlertCircle className="h-5 w-5 text-red-500 mr-3" />
                <span className="text-red-700">{t(error)}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label htmlFor="password" className="text-slate-700 font-medium mb-2 block">
                  {isEmailChange ? t("password") : t("newPassword")}
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("min")}
                    className="h-12 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-500 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="confirmPassword" className="text-slate-700 font-medium mb-2 block">
                  {t("confirmPassword")}
                </Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t("repeat")}
                    className="h-12 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-500 hover:text-slate-700"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90 h-12"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin h-4 w-4 mr-2" />
                    {isEmailChange ? t("settingUp") : t("updating")}
                  </>
                ) : isEmailChange ? (
                  t("setup")
                ) : (
                  t("update")
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
