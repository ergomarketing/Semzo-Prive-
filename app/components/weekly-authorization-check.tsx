"use client"

import { useLocale } from "next-intl"
import { autochargeConsentText, autochargeConsentTextEn } from "@/lib/colecciona-autocharge"

/** Casilla obligatoria para activar Colecciona con pase semanal. El texto es el mismo que queda guardado. */
export function WeeklyAuthorizationCheck({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  const isEnglish = useLocale() === "en"
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#b08d57]/40 bg-rose-nude/30 p-3 text-left text-xs leading-relaxed text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <strong className="mb-1 block text-indigo-dark">
          {isEnglish ? "Required for Colecciona Mode with a weekly pass" : "Necesario para el Modo Colecciona con pase semanal"}
        </strong>
        {isEnglish ? (
          <>
            {autochargeConsentTextEn()}
            <span className="mt-2 block text-slate-500">
              Translation for your convenience. The legally binding text, which is the one recorded, is in Spanish:
            </span>
            <span lang="es" className="mt-1 block text-slate-500">{autochargeConsentText()}</span>
          </>
        ) : (
          autochargeConsentText()
        )}
      </span>
    </label>
  )
}
