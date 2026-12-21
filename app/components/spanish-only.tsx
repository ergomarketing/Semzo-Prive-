"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useLocale } from "@/providers/IntlProvider"

/** En inglés sustituye un contenido que solo existe en español por un aviso corto. */
export function SpanishOnlySection({ children }: { children: ReactNode }) {
  const t = useTranslations("blog")
  const { locale, setLocale } = useLocale()
  if (locale !== "en") return <>{children}</>

  return (
    <div className="mx-auto max-w-xl px-6 pt-40 pb-24 text-center">
      <h1 className="font-serif text-3xl md:text-4xl text-indigo-dark mb-4">{t("spanishOnlyTitle")}</h1>
      <p className="text-indigo-dark/70 mb-8">{t("spanishOnlyText")}</p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <Link href="/catalog" className="bg-indigo-dark text-white px-6 py-3 text-xs uppercase tracking-widest">
          {t("spanishOnlyCollection")}
        </Link>
        <button onClick={() => setLocale("es")} className="text-sm underline underline-offset-4 text-indigo-dark">
          {t("spanishOnlyCta")}
        </button>
      </div>
    </div>
  )
}

export function SpanishArticleNotice() {
  const t = useTranslations("blog")
  const { locale } = useLocale()
  if (locale !== "en") return null

  return (
    <p className="bg-rose-nude/20 px-4 py-3 text-center text-sm text-indigo-dark">{t("spanishArticleNotice")}</p>
  )
}
