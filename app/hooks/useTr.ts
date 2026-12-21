"use client"

import { useLocale } from "@/providers/IntlProvider"
import { tr } from "@/lib/tr"

/** Vuelve a pintar el componente cuando cambia el idioma y devuelve tr(es, en). */
export function useTr() {
  useLocale()
  return tr
}
