"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import React from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase"
import { useState } from "react"
import { toast } from "sonner"

interface AccountUpgradeModalProps {
  currentPhone: string
  onSuccess: () => void
  onCancel: () => void
}

export function AccountUpgradeModal({ currentPhone, onSuccess, onCancel }: AccountUpgradeModalProps) {
  useTr()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleUpgrade = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email || !password || !confirmPassword) {
      toast.error(tr("Todos los campos son obligatorios", "All fields are required"))
      return
    }

    if (password !== confirmPassword) {
      toast.error(tr("Las contraseñas no coinciden", "The passwords don't match"))
      return
    }

    if (password.length < 6) {
      toast.error(tr("La contraseña debe tener al menos 6 caracteres", "The password must be at least 6 characters long"))
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/user/upgrade-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(tr(data.error || "Error al actualizar la cuenta", apiEn(data.error) ?? "Error updating the account"))
      }

      toast.success(tr("Cuenta actualizada correctamente", "Account updated"))
      onSuccess()
    } catch (error) {
      console.error("[AccountUpgrade] Error:", error)
      toast.error(error instanceof Error ? trMsg(error.message) : tr("Error al actualizar la cuenta", "Error updating the account"))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-xl font-semibold text-[#1a1a4b]">{tr("Actualiza tu Cuenta", "Update your Account")}</h2>
        <p className="mb-6 text-sm text-gray-600">
          {tr("Te registraste con teléfono", "You signed up with your phone")}{" "}<strong>{currentPhone}</strong>{tr(". Para poder iniciar sesión con email y contraseña, debes completar esta información:", ". To sign in with email and password, please complete this information:")}
        </p>

        <form onSubmit={handleUpgrade} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div>
            <Label htmlFor="password">{tr("Contraseña", "Password")}</Label>
            <Input
              id="password"
              type="password"
              placeholder={tr("Mínimo 6 caracteres", "At least 6 characters")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div>
            <Label htmlFor="confirmPassword">{tr("Confirmar Contraseña", "Confirm Password")}</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder={tr("Confirma tu contraseña", "Confirm your password")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onCancel} disabled={loading} className="flex-1 bg-transparent">
              {tr("Cancelar", "Cancel")}
            </Button>
            <Button type="submit" disabled={loading} className="flex-1 bg-[#1a1a4b] hover:bg-[#151538]">
              {loading ? "Actualizando..." : tr("Actualizar Cuenta", "Update Account")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
