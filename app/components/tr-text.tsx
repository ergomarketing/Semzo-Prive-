"use client"

import type { ReactNode } from "react"
import { useLocale } from "@/providers/IntlProvider"
import { useTr } from "@/app/hooks/useTr"

/** Para páginas de servidor: se genera en español (lo que ve Google) y cambia en el navegador. */
export function T({ es, en }: { es: string; en: string }) {
  const tr = useTr()
  return <>{tr(es, en)}</>
}

/** Para bloques que solo existen en español (enlaces al Magazine). */
export function HideInEnglish({ children }: { children: ReactNode }) {
  const { locale } = useLocale()
  return locale === "en" ? null : <>{children}</>
}
