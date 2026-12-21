"use client"

import { LegalDoc } from "@/app/components/legal-doc"
import { useLocale } from "@/providers/IntlProvider"
import { buildConditionsBlocks, COLECCIONA_CONDITIONS_VERSION } from "@/lib/colecciona-legal"
import { buildConditionsBlocksEn, EN_CONDITIONS_VERSION } from "@/lib/colecciona-legal-en"

export function Conditions() {
  const { locale } = useLocale()
  const english = locale === "en" && EN_CONDITIONS_VERSION === COLECCIONA_CONDITIONS_VERSION
  return (
    <>
      {english && (
        <p className="mb-6 rounded-lg bg-rose-nude/20 px-4 py-3 text-sm text-indigo-dark">
          Translation for your convenience. The legally binding version of these terms is the Spanish one.
        </p>
      )}
      <LegalDoc blocks={english ? buildConditionsBlocksEn() : buildConditionsBlocks()} />
    </>
  )
}
