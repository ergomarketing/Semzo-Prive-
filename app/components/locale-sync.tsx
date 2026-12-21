"use client"

import { useEffect } from "react"
import { useAuth } from "@/app/hooks/useAuth"
import { createClient } from "@/lib/supabase"
import { useLocale } from "@/providers/IntlProvider"

/**
 * Apunta el idioma elegido en la web (cookie y cuenta de la socia) para que sus correos salgan en él.
 * Solo cuenta una elección hecha con el selector: si nunca lo ha tocado, no se cambia nada.
 */
export default function LocaleSync() {
  const { locale } = useLocale()
  const { user } = useAuth()

  useEffect(() => {
    let chosen: string | null = null
    try {
      chosen = localStorage.getItem("semzo_locale")
    } catch {
      return
    }
    if (chosen !== "en" && chosen !== "es") return
    document.cookie = `semzo_locale=${chosen}; path=/; max-age=31536000; SameSite=Lax`
    if (!user || user.user_metadata?.semzo_locale === chosen) return
    void createClient()?.auth.updateUser({ data: { semzo_locale: chosen } })
  }, [locale, user])

  return null
}
