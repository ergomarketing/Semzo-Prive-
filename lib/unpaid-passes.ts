/**
 * Pases semanales sin pagar (Modo Colecciona, socias Petite): lo que la socia debe mientras conserva el bolso.
 * Lo leen el panel de administracion (pendientes, ficha, listado) y el panel de la socia.
 * Solo cuentan las reservas en curso: con el bolso devuelto el pase deja de aparecer como deuda.
 */
import type { SupabaseClient } from "@supabase/supabase-js"
import { summarizeUnpaidPasses } from "@/lib/pass-week-rules"

export type UnpaidPasses = { weeks: number; totalCents: number }

const IN_COURSE = ["active", "confirmed", "overdue"]

/** Deuda de pases por socia. Si falla la consulta devuelve vacio: es informacion, nunca debe romper una pantalla. */
export async function getUnpaidPassesByUser(supabase: SupabaseClient, userIds?: string[]): Promise<Map<string, UnpaidPasses>> {
  const result = new Map<string, UnpaidPasses>()
  try {
    let query = supabase
      .from("colecciona_pass_renewals")
      .select("user_id, reservation_id, status, amount_cents")
      .in("status", ["gave_up", "failed"])
    if (userIds) {
      if (userIds.length === 0) return result
      query = query.in("user_id", userIds)
    }
    const { data: rows, error } = await query
    if (error) throw error
    if (!rows || rows.length === 0) return result

    const { data: inCourse, error: reservationsError } = await supabase
      .from("reservations")
      .select("id")
      .in("id", [...new Set(rows.map((r) => r.reservation_id as string))])
      .in("status", IN_COURSE)
    if (reservationsError) throw reservationsError
    const live = new Set((inCourse ?? []).map((r) => r.id as string))

    const byUser = new Map<string, { status: string; amount_cents: number }[]>()
    for (const row of rows) {
      if (!live.has(row.reservation_id as string)) continue
      const list = byUser.get(row.user_id as string) ?? []
      list.push({ status: row.status as string, amount_cents: row.amount_cents as number })
      byUser.set(row.user_id as string, list)
    }
    for (const [userId, list] of byUser) result.set(userId, summarizeUnpaidPasses(list))
  } catch (err) {
    console.error("[unpaid-passes] No se pudo leer la deuda de pases:", err)
    return new Map()
  }
  return result
}

/** "2 pases · 104 €" */
export function describeUnpaidPasses(u: UnpaidPasses): string {
  const euros = u.totalCents / 100
  const amount = Number.isInteger(euros) ? String(euros) : euros.toFixed(2).replace(".", ",")
  return `${u.weeks} ${u.weeks === 1 ? "pase" : "pases"} · ${amount} €`
}
