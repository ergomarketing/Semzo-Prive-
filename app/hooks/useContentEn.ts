"use client"

import { useEffect, useState } from "react"
import { useLocale } from "next-intl"
import type { ContentTranslation } from "@/lib/content-translation"

type ContentEn = { bags: Record<string, ContentTranslation>; reviews: Record<string, ContentTranslation> }

/** Traducciones de bolsos y reseñas. Solo se descargan cuando la web está en inglés. */
export function useContentEn(): { isEnglish: boolean; content: ContentEn | null } {
  const isEnglish = useLocale() === "en"
  const [content, setContent] = useState<ContentEn | null>(null)

  useEffect(() => {
    if (!isEnglish) return
    void import("@/messages/content-en.json").then((mod) => setContent(mod.default as ContentEn))
  }, [isEnglish])

  return { isEnglish, content }
}
