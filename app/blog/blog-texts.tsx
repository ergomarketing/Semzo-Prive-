"use client"

import { useTranslations } from "next-intl"

export function BlogHero() {
  const t = useTranslations("blog")
  return (
    <div className="relative z-10 mx-auto max-w-4xl px-5 text-center text-white">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-pastel">{t("badge")}</p>
      <h1 className="mt-4 text-balance font-serif text-3xl leading-tight drop-shadow-sm md:text-5xl xl:text-6xl">
        {t("heroTitle")}
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-balance font-serif text-base italic text-white/90 md:mt-7 md:text-xl">
        {t("heroSubtitle")}
      </p>
    </div>
  )
}

export function BlogSectionIntro() {
  const t = useTranslations("blog")
  return <p className="text-lg text-indigo-dark/70 mb-8">{t("sectionIntro")}</p>
}

export function BlogEmptyState() {
  const t = useTranslations("blog")
  return (
    <div className="text-center py-12">
      <p className="text-gray-500 text-lg">{t("emptyTitle")}</p>
      <p className="text-sm text-gray-400 mt-2">{t("emptySubtitle")}</p>
    </div>
  )
}
