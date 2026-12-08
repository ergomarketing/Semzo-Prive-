"use client"

import { autochargeConsentText } from "@/lib/colecciona-autocharge"

/** Casilla obligatoria para activar Colecciona con pase semanal. El texto es el mismo que queda guardado. */
export function WeeklyAuthorizationCheck({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#b08d57]/40 bg-rose-nude/30 p-3 text-left text-xs leading-relaxed text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <strong className="mb-1 block text-indigo-dark">Necesario para el Modo Colecciona con pase semanal</strong>
        {autochargeConsentText()}
      </span>
    </label>
  )
}
