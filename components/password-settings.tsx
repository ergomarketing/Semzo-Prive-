"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import React from "react"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/panel/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Eye, EyeOff, Check, AlertCircle } from "lucide-react"

interface PasswordSettingsProps {
  hasPassword: boolean // true si el usuario ya tiene contraseña configurada
}

export function PasswordSettings({ hasPassword }: PasswordSettingsProps) {
  useTr()
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    // Validaciones
    if (hasPassword && !currentPassword) {
      setError(tr("Ingresa tu contraseña actual", "Enter your current password"))
      return
    }

    if (!newPassword) {
      setError(tr("Ingresa tu nueva contraseña", "Enter your new password"))
      return
    }

    if (newPassword.length < 8) {
      setError(tr("La contraseña debe tener al menos 8 caracteres", "The password must be at least 8 characters long"))
      return
    }

    if (newPassword !== confirmPassword) {
      setError(tr("Las contraseñas no coinciden", "The passwords don't match"))
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: newPassword,
          currentPassword: hasPassword ? currentPassword : undefined,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(tr(data.error || "Error actualizando contraseña", apiEn(data.error) ?? "Error updating password"))
        return
      }

      setSuccess(trMsg(data.message ?? ""))
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")

      // Refrescar después de 2 segundos
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    } catch (err) {
      console.error("[v0] Error setting password:", err)
      setError(tr("Error de conexión. Inténtalo de nuevo.", "Connection error. Please try again."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{hasPassword ? tr("Cambiar Contraseña", "Change Password") : tr("Establecer Contraseña", "Set Password")}</CardTitle>
        <CardDescription>
          {hasPassword
            ? tr("Actualiza tu contraseña para acceder con email y contraseña", "Update your password to sign in with email and password")
            : tr("Configura una contraseña para poder acceder con email además del código SMS", "Set a password so you can also sign in with your email, not just the SMS code")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {hasPassword && (
            <div className="space-y-2">
              <Label htmlFor="current">{tr("Contraseña Actual", "Current Password")}</Label>
              <div className="relative">
                <Input
                  id="current"
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={tr("Tu contraseña actual", "Your current password")}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="new">{tr("Nueva Contraseña", "New Password")}</Label>
            <div className="relative">
              <Input
                id="new"
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={tr("Mínimo 8 caracteres", "At least 8 characters")}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm">{tr("Confirmar Contraseña", "Confirm Password")}</Label>
            <div className="relative">
              <Input
                id="confirm"
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={tr("Repite tu contraseña", "Repeat your password")}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="border-green-200 bg-green-50 text-green-800">
              <Check className="h-4 w-4" />
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={loading} className="w-full bg-indigo-dark hover:bg-indigo-dark/90">
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {tr("Guardando...", "Saving...")}
              </>
            ) : hasPassword ? (
              tr("Cambiar Contraseña", "Change Password")
            ) : (
              tr("Establecer Contraseña", "Set Password")
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
