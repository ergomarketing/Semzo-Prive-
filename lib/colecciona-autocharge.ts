/**
 * Renovacion automatica del pase semanal en Modo Colecciona (socias Petite).
 *
 * Una socia Petite que pasa a Colecciona se queda el bolso semana a semana: cada pase semanal se cobra solo
 * (con aviso previo) hasta que compra el bolso, lo devuelve o cancela. Este archivo reune lo comun:
 * la autorizacion de la socia, los importes y quien esta cubierta por la renovacion automatica.
 */
import type { SupabaseClient } from "@supabase/supabase-js"
import { getClientIp, recordLegalAcceptance } from "@/lib/legal-acceptance"
import {
  MAX_UNPAID_WEEKS,
  consentCoversArrears,
  owesLatestWeek,
  type PassWeek,
  type WeeklyAuthorization,
} from "@/lib/pass-week-rules"

export const AUTOCHARGE_CONTEXT = "colecciona_pass_autocharge"
export const AUTOCHARGE_REVOKED_CONTEXT = "colecciona_pass_autocharge_revoked"
export const AUTOCHARGE_DOCUMENT = "Autorización de renovación semanal del pase (Modo Colecciona)"
/** v2: añade cobrar los pases atrasados (hasta 3). Las autorizaciones v1 siguen valiendo para el cobro semanal. */
export const AUTOCHARGE_VERSION = "v2"

/** Tope de renovaciones seguidas por bolso: evita cobros sin fin; al llegar se avisa a administracion. */
export const MAX_AUTO_RENEWALS = 8
export const PASS_DAYS = 7

/** Precio del pase semanal por categoria, IVA incluido, en centimos. */
export const PASS_PRICE_CENTS: Record<string, number> = {
  essentiel: 5200,
  signature: 9900,
  prive: 13700,
}

export function normalizePassTier(raw: unknown): "essentiel" | "signature" | "prive" | null {
  const t = String(raw ?? "")
    .toLowerCase()
    .replace(/^l'/, "")
    .replace(/['’]/g, "")
    .trim()
  if (t === "essentiel" || t === "lessentiel") return "essentiel"
  if (t === "signature") return "signature"
  if (t === "prive" || t === "privé") return "prive"
  return null
}

export function formatEurosFromCents(cents: number): string {
  const euros = cents / 100
  return Number.isInteger(euros) ? String(euros) : euros.toFixed(2).replace(".", ",")
}

/** Texto exacto que acepta la socia; se guarda tal cual en legal_acceptances (text_snapshot). */
export function autochargeConsentText(): string {
  return (
    "Renovación automática del pase semanal. Si conservo el bolso al terminar mi pase semanal, autorizo a " +
    "SEMZO PRIVÉ a cobrar en mi tarjeta guardada, cada semana, el importe del pase correspondiente a ese bolso " +
    "(52 €, 99 € o 137 €, IVA incluido, según su categoría), hasta que complete la compra del bolso, lo devuelva, " +
    "cancele el Modo Colecciona o cancele mi membresía. Recibiré un aviso por correo antes de cada cobro y cada " +
    "pase pagado suma crédito Colecciona por su importe íntegro. El número máximo de renovaciones automáticas " +
    `seguidas es ${MAX_AUTO_RENEWALS}; después tendré que comprar el bolso o devolverlo. Si un cobro semanal no ` +
    "pudiera realizarse, autorizo a recuperarlo más adelante en la misma tarjeta, hasta un máximo de " +
    `${MAX_UNPAID_WEEKS} pases atrasados mientras conserve el bolso; con ${MAX_UNPAID_WEEKS} pases sin pagar no se ` +
    "acumularán más y seguirán las condiciones normales de mi membresía. Puedo revocar esta " +
    "autorización en cualquier momento desde mi panel o escribiendo a info@semzoprive.com: la revocación evita " +
    "los cobros futuros, pero no me exime de devolver el bolso al terminar el pase en curso."
  )
}

/** Traducción orientativa para la web en inglés. La que vale y se guarda es la española de arriba. */
export function autochargeConsentTextEn(): string {
  return (
    "Automatic renewal of the weekly pass. If I keep the bag when my weekly pass ends, I authorise " +
    "SEMZO PRIVÉ to charge my saved card, each week, the price of the pass for that bag " +
    "(€52, €99 or €137, VAT included, depending on its category), until I complete the purchase of the bag, return it, " +
    "cancel Colecciona Mode or cancel my membership. I will receive an email notice before each charge and each " +
    "paid pass adds Colecciona credit for its full amount. The maximum number of consecutive automatic renewals " +
    `is ${MAX_AUTO_RENEWALS}; after that I will have to buy the bag or return it. If a weekly charge cannot ` +
    "be made, I authorise it to be recovered later on the same card, up to a maximum of " +
    `${MAX_UNPAID_WEEKS} overdue passes while I keep the bag; with ${MAX_UNPAID_WEEKS} unpaid passes no more will ` +
    "accrue and the normal conditions of my membership will apply. I may revoke this " +
    "authorisation at any time from my dashboard or by writing to info@semzoprive.com: revoking it stops " +
    "future charges, but does not release me from returning the bag when the current pass ends."
  )
}

export const AUTOCHARGE_REQUIRED_MESSAGE =
  "Para el Modo Colecciona con pase semanal tienes que autorizar el cobro semanal."

/** La autorizacion que la socia acaba de marcar en esta peticion; null si no la marco. */
export function authorizationFromRequest(request: Request, accepted: unknown): WeeklyAuthorization | null {
  if (accepted !== true) return null
  return { acceptedAt: new Date().toISOString(), ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") }
}

/** Guarda la autorizacion sobre un Colecciona concreto, con el texto exacto que se le mostro. */
export async function recordWeeklyAuthorization(
  supabase: SupabaseClient,
  input: { userId: string; progressId: string; bagId: string; authorization: WeeklyAuthorization },
): Promise<boolean> {
  const id = await recordLegalAcceptance(supabase, {
    userId: input.userId,
    context: AUTOCHARGE_CONTEXT,
    document: AUTOCHARGE_DOCUMENT,
    documentVersion: AUTOCHARGE_VERSION,
    referenceId: input.progressId,
    textSnapshot: autochargeConsentText(),
    ipAddress: input.authorization.ipAddress,
    userAgent: input.authorization.userAgent,
    metadata: { bag_id: input.bagId, accepted_at: input.authorization.acceptedAt, source: "colecciona_start" },
  })
  return id !== null
}

/**
 * De todas las aceptaciones/revocaciones de cada progreso, la mas reciente manda.
 * Devuelve los ids de progreso con la autorizacion vigente.
 */
export async function getConsentedProgressIds(
  supabase: SupabaseClient,
  progressIds: string[],
): Promise<Set<string>> {
  return new Set((await getLatestConsents(supabase, progressIds)).keys())
}

/** Progresos cuya autorizacion vigente ya incluye cobrar pases atrasados (v2 en adelante). */
export async function getArrearsConsentedProgressIds(
  supabase: SupabaseClient,
  progressIds: string[],
): Promise<Set<string>> {
  const latest = await getLatestConsents(supabase, progressIds)
  return new Set([...latest].filter(([, version]) => consentCoversArrears(version)).map(([id]) => id))
}

/** Progreso -> version de la autorizacion vigente. Los revocados no aparecen. */
async function getLatestConsents(supabase: SupabaseClient, progressIds: string[]): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>()
  if (progressIds.length === 0) return result
  const { data, error } = await supabase
    .from("legal_acceptances")
    .select("reference_id, context, document_version, accepted_at")
    .in("context", [AUTOCHARGE_CONTEXT, AUTOCHARGE_REVOKED_CONTEXT])
    .in("reference_id", progressIds)
    .order("accepted_at", { ascending: true })
  if (error) throw error
  // Orden ascendente: la ultima fila de cada progreso decide.
  for (const row of data ?? []) {
    const id = String(row.reference_id)
    if (row.context === AUTOCHARGE_CONTEXT) result.set(id, (row.document_version as string | null) ?? null)
    else result.delete(id)
  }
  return result
}

/**
 * Reservas cubiertas por la renovacion automatica (autorizacion vigente, Colecciona activo del mismo bolso,
 * membresia activa y por debajo del tope). Los recordatorios de devolucion de esas reservas no se envian:
 * a cambio la socia recibe el aviso del cobro.
 */
export async function getAutoRenewalCoveredReservationIds(
  supabase: SupabaseClient,
  reservations: { id: string; user_id: string; bag_id: string }[],
): Promise<Set<string>> {
  const covered = new Set<string>()
  if (reservations.length === 0) return covered
  try {
    const userIds = [...new Set(reservations.map((r) => r.user_id))]
    const { data: progresses } = await supabase
      .from("ownership_progress")
      .select("id, user_id, bag_id")
      .eq("mode", "collect")
      .eq("status", "active")
      .in("user_id", userIds)
    const progressByKey = new Map((progresses ?? []).map((p) => [`${p.user_id}|${p.bag_id}`, p.id as string]))
    const progressIds = [...progressByKey.values()]
    if (progressIds.length === 0) return covered

    const [consented, membershipsRes, weeksRes] = await Promise.all([
      getConsentedProgressIds(supabase, progressIds),
      supabase.from("user_memberships").select("user_id, status").in("user_id", userIds),
      supabase
        .from("colecciona_pass_renewals")
        .select("reservation_id, ownership_progress_id, period_end, status")
        .in("ownership_progress_id", progressIds),
    ])
    if (weeksRes.error) throw weeksRes.error
    const weeks = (weeksRes.data ?? []) as (PassWeek & { reservation_id: string; ownership_progress_id: string })[]
    const activeUsers = new Set((membershipsRes.data ?? []).filter((m) => m.status === "active").map((m) => m.user_id))

    for (const r of reservations) {
      const progressId = progressByKey.get(`${r.user_id}|${r.bag_id}`)
      if (!progressId) continue
      if (!consented.has(progressId)) continue
      if (!activeUsers.has(r.user_id)) continue
      // Si la ultima semana quedo sin cobrar, la reserva vuelve al circuito normal de devolucion.
      if (owesLatestWeek(weeks.filter((w) => w.reservation_id === r.id))) continue
      const closed = weeks.filter((w) => w.ownership_progress_id === progressId && (w.status === "succeeded" || w.status === "gave_up"))
      if (closed.length >= MAX_AUTO_RENEWALS) continue
      covered.add(r.id)
    }
  } catch (err) {
    // Si no se puede saber, no se cubre a nadie: lo seguro es que el recordatorio de devolucion salga como siempre.
    console.error("[colecciona-autocharge] No se pudo calcular quien esta cubierta:", err)
    return new Set<string>()
  }
  return covered
}
