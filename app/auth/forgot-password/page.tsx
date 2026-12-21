"use client"

import { useTranslations } from "next-intl"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle, CheckCircle2, Loader2, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { getSupabaseBrowser } from "@/app/lib/supabase"

export default function ForgotPasswordPage() {
  const t = useTranslations("forgotPassword")
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    if (!email) {
      setError(t("required"))
      setIsLoading(false)
      return
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      setError(t("invalidEmail"))
      setIsLoading(false)
      return
    }

    try {
      const checkResponse = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })

      const checkData = await checkResponse.json()

      if (!checkData.exists) {
        setError(t("notRegistered"))
        setIsLoading(false)
        return
      }

      const supabase = getSupabaseBrowser()

      if (!supabase) {
        setError(t("config"))
        setIsLoading(false)
        return
      }

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?type=recovery&next=/auth/reset-password`,
      })

      if (resetError) {
        setError(t("sendError"))
        setIsLoading(false)
        return
      }

      setIsSubmitted(true)
    } catch (error) {
      setError(t("processError"))
      setIsLoading(false)
    } finally {
      setIsLoading(false)
    }
  }

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-rose-nude/10 to-rose-pastel/5 flex items-center justify-center py-12">
        <div className="container mx-auto px-4 max-w-md">
          <Card className="border-0 shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="font-serif text-2xl text-slate-900 mb-4">{t("sentTitle")}</h2>
              <p className="text-slate-600 mb-6">
                {t("sentText")} <strong>{email}</strong>
              </p>
              <p className="text-sm text-slate-500 mb-6">
                {t("spam")}
              </p>
              <Link href="/auth/login">
                <Button className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90">{t("back")}</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-nude/10 to-rose-pastel/5 flex items-center justify-center py-12">
      <div className="container mx-auto px-4 max-w-md">
        <Card className="border-0 shadow-xl">
          <CardHeader className="text-center pb-8">
            <div className="mx-auto mb-4">
              <img src="/images/logo-20semzo-20prive.png" alt="" loading="eager" className="h-12 w-auto mx-auto" />
            </div>
            <CardTitle className="font-serif text-3xl text-slate-900">{t("title")}</CardTitle>
            <p className="text-slate-600">{t("subtitle")}</p>
          </CardHeader>

          <CardContent className="px-8 pb-8">
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center">
                <AlertCircle className="h-5 w-5 text-red-500 mr-3" />
                <span className="text-red-700">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label htmlFor="email" className="text-slate-700 font-medium mb-2 block">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("emailPlaceholder")}
                  className="h-12"
                  autoComplete="email"
                />
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-dark text-white hover:bg-indigo-dark/90 h-12"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin h-4 w-4 mr-2" />
                    {t("checking")}
                  </>
                ) : (
                  t("send")
                )}
              </Button>
            </form>

            <div className="mt-8 text-center">
              <Link href="/auth/login" className="text-indigo-dark hover:underline flex items-center justify-center">
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t("back")}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
