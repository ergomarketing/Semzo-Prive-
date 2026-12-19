/**
 * Renovacion automatica del pase semanal (Modo Colecciona, socias Petite). Lo ejecuta el cron diario.
 *
 * Por cada reserva con pase Petite cuyo pase termina en <= 2 dias (o ya termino) y cuyo bolso la socia tiene en
 * Colecciona con autorizacion vigente:
 *   1. Avisa por correo del cobro (una sola vez por vencimiento).
 *   2. Pasadas >= 20 h desde el aviso, cuando el pase ya termino, cobra el pase de ese bolso con la tarjeta
 *      guardada (cobro sin la socia presente). Si falla reintenta cada dia, hasta 3 intentos.
 *   3. Si cobra: alarga la reserva 7 dias, suma el credito Colecciona y avisa.
 *   4. Si agota los intentos de una semana: avisa a la socia y a administracion y la reserva vence (se le pide la
 *      devolucion). Mientras conserve el bolso se vuelve a intentar con el pase de la semana siguiente, hasta
 *      3 pases sin pagar (despues manda el vencimiento normal de la membresia). Con la devolucion ya en Correos
 *      no se cobra.
 *   5. Cuando una semana se cobra, las atrasadas (hasta 3, autorizacion v2) se cobran aparte, una a una.
 *
 * Idempotencia: colecciona_pass_renewals tiene (reserva, fin del pase) unico y cada intento usa una clave de
 * idempotencia de Stripe distinta solo cuando el intento anterior fallo de verdad.
 */
import Stripe from "stripe"
import type { SupabaseClient } from "@supabase/supabase-js"
import {
  MAX_AUTO_RENEWALS,
  PASS_DAYS,
  PASS_PRICE_CENTS,
  getArrearsConsentedProgressIds,
  getConsentedProgressIds,
  normalizePassTier,
} from "@/lib/colecciona-autocharge"
import { creditPassPurchase } from "@/lib/ownership-pass-credit"
import { arrearsToCollect, isReturnOnItsWay, nextRenewalWeek, owesLatestWeek, type PassWeek } from "@/lib/pass-week-rules"
import {
  sendArrearsCollected,
  sendRenewalFailed,
  sendRenewalGaveUp,
  sendRenewalNotice,
  sendRenewalSuccess,
} from "@/lib/colecciona-renewal-emails"

const HOUR = 3_600_000
const DAY = 24 * HOUR
const NOTICE_LEAD_MS = 2 * DAY
const MIN_NOTICE_BEFORE_CHARGE_MS = 20 * HOUR
const RETRY_GAP_MS = 20 * HOUR
// Hasta donde mirar atras: el maximo de semanas autorizadas mas un margen.
const LOOKBACK_MS = (MAX_AUTO_RENEWALS + 2) * PASS_DAYS * DAY
const MAX_ATTEMPTS = 3

export interface RenewalRunSummary {
  candidates: number
  notices: number
  charged: number
  failed: number
  gaveUp: number
  skipped: number
  errors: string[]
}

type WeekRow = PassWeek & { id: string; reservation_id: string; ownership_progress_id: string; amount_cents: number; attempts: number }

/** Datos de la semana que se esta cobrando, para cuando hay que rendirse. */
type WeekContext = { periodEnd: Date; endDate: string | null; unpaidWeeks: number; closedWeeks: number }

type RenewalRow = {
  id: string
  status: string
  attempts: number
  notice_sent_at: string | null
  last_attempt_at: string | null
  stripe_payment_intent_id: string | null
  amount_cents: number
  period_end: string
}

/**
 * Decide si toca cobrar ahora. Solo si el pase ya termino, el aviso salio hace >= 20 h, han pasado >= 20 h
 * desde el ultimo intento, quedan intentos y la fila esta lista (notified/failed).
 */
export function canChargeNow(input: {
  now: Date
  periodEnd: Date
  noticeSentAt: Date | null
  lastAttemptAt: Date | null
  attempts: number
  status: string
}): boolean {
  if (!input.noticeSentAt) return false
  if (input.status !== "notified" && input.status !== "failed") return false
  if (input.attempts >= MAX_ATTEMPTS) return false
  if (input.periodEnd.getTime() > input.now.getTime()) return false
  if (input.now.getTime() - input.noticeSentAt.getTime() < MIN_NOTICE_BEFORE_CHARGE_MS) return false
  if (input.lastAttemptAt && input.now.getTime() - input.lastAttemptAt.getTime() < RETRY_GAP_MS) return false
  return true
}

function getStripe(): Stripe {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "2024-12-18.acacia" as Stripe.LatestApiVersion })
}

const formatDay = (d: Date) =>
  d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" })

async function notifyAdmin(
  supabase: SupabaseClient,
  title: string,
  message: string,
  metadata: Record<string, unknown>,
  priority: "high" | "medium" = "high",
) {
  const { error } = await supabase
    .from("admin_notifications")
    .insert({ type: "colecciona_pass_renewal", priority, title, message, metadata })
  if (error) console.error("[colecciona-renewal] No se pudo avisar a administracion:", error.message)
}

/**
 * Tarjeta con la que cobrar: la de la suscripcion de la socia (la que paga la cuota cada mes), si no la
 * predeterminada del cliente y, como ultimo recurso, la primera tarjeta guardada.
 */
async function resolvePaymentMethod(stripe: Stripe, customerId: string, subscriptionId?: string | null): Promise<string | null> {
  if (subscriptionId) {
    try {
      const sub = await stripe.subscriptions.retrieve(subscriptionId)
      const fromSub = sub.default_payment_method
      if (fromSub) return typeof fromSub === "string" ? fromSub : fromSub.id
    } catch {
      // Si la suscripcion ya no existe se sigue con las otras opciones.
    }
  }
  const customer = await stripe.customers.retrieve(customerId)
  if (customer.deleted) return null
  const def = customer.invoice_settings?.default_payment_method
  if (def) return typeof def === "string" ? def : def.id
  const list = await stripe.paymentMethods.list({ customer: customerId, type: "card", limit: 1 })
  return list.data[0]?.id ?? null
}

export async function runColeccionaPassRenewals(supabase: SupabaseClient, now = new Date()): Promise<RenewalRunSummary> {
  const summary: RenewalRunSummary = { candidates: 0, notices: 0, charged: 0, failed: 0, gaveUp: 0, skipped: 0, errors: [] }
  const stripe = getStripe()

  const { data: reservations, error } = await supabase
    .from("reservations")
    .select("id, user_id, bag_id, bag_pass_id, status, membership_type, pass_expires_at, end_date")
    .not("bag_pass_id", "is", null)
    .in("status", ["active", "confirmed", "overdue"])
    .not("pass_expires_at", "is", null)
    .lte("pass_expires_at", new Date(now.getTime() + NOTICE_LEAD_MS).toISOString())
    .gte("pass_expires_at", new Date(now.getTime() - LOOKBACK_MS).toISOString())
  if (error) throw error

  const petite = (reservations ?? []).filter((r) => String(r.membership_type || "").toLowerCase() === "petite")
  summary.candidates = petite.length
  if (petite.length === 0) return summary

  const userIds = [...new Set(petite.map((r) => r.user_id))]
  const bagIds = [...new Set(petite.map((r) => r.bag_id))]
  const passIds = [...new Set(petite.map((r) => r.bag_pass_id))]

  const [progressRes, membershipsRes, profilesRes, bagsRes, passesRes] = await Promise.all([
    supabase.from("ownership_progress").select("id, user_id, bag_id, purchase_price").eq("mode", "collect").eq("status", "active").in("user_id", userIds),
    supabase.from("user_memberships").select("user_id, status, stripe_customer_id, stripe_subscription_id").in("user_id", userIds),
    supabase.from("profiles").select("id, email, first_name, last_name, stripe_customer_id").in("id", userIds),
    supabase.from("bags").select("id, name, brand").in("id", bagIds),
    supabase.from("bag_passes").select("id, pass_tier").in("id", passIds),
  ])
  const progressByKey = new Map((progressRes.data ?? []).map((p) => [`${p.user_id}|${p.bag_id}`, p]))
  const membershipByUser = new Map((membershipsRes.data ?? []).map((m) => [m.user_id, m]))
  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]))
  const bagById = new Map((bagsRes.data ?? []).map((b) => [b.id, b]))
  const tierByPass = new Map((passesRes.data ?? []).map((p) => [p.id, p.pass_tier]))

  const progressIds = (progressRes.data ?? []).map((p) => p.id as string)
  const consented = await getConsentedProgressIds(supabase, progressIds)
  const arrearsConsented = await getArrearsConsentedProgressIds(supabase, progressIds)
  const { data: weekRows, error: weeksError } = progressIds.length
    ? await supabase
        .from("colecciona_pass_renewals")
        .select("id, reservation_id, ownership_progress_id, period_end, status, amount_cents, attempts")
        .in("ownership_progress_id", progressIds)
    : { data: [] as WeekRow[], error: null }
  // Sin saber que semanas ya se intentaron no se puede cobrar con seguridad.
  if (weeksError) throw weeksError
  const allWeeks = (weekRows ?? []) as WeekRow[]
  const { data: shipmentRows, error: shipmentsError } = await supabase
    .from("shipments")
    .select("reservation_id, return_status")
    .in("reservation_id", petite.map((r) => r.id))
  if (shipmentsError) throw shipmentsError
  const returning = new Set(
    (shipmentRows ?? []).filter((s) => isReturnOnItsWay(s.return_status as string | null)).map((s) => String(s.reservation_id)),
  )

  for (const r of petite) {
    try {
      const progress = progressByKey.get(`${r.user_id}|${r.bag_id}`)
      const membership = membershipByUser.get(r.user_id)
      const profile = profileById.get(r.user_id)
      const bag = bagById.get(r.bag_id)
      const tier = normalizePassTier(tierByPass.get(r.bag_pass_id))

      // Condiciones para renovar: Colecciona activo de ESTE bolso, autorizacion vigente, membresia activa y bajo el tope.
      if (!progress || !consented.has(progress.id) || membership?.status !== "active" || !profile?.email || !bag || !tier) {
        summary.skipped++
        continue
      }
      const weeks = allWeeks.filter((w) => w.reservation_id === r.id)
      // Pases atrasados que se cobran junto a esta semana: solo con la autorizacion v2 y hasta 3.
      const arrears = arrearsConsented.has(progress.id) ? arrearsToCollect(weeks) : []
      const closedWeeks = allWeeks.filter(
        (w) => w.ownership_progress_id === progress.id && (w.status === "succeeded" || w.status === "gave_up"),
      ).length
      // Con el bolso ya de vuelta no se cobra; solo se termina de comprobar un cobro que ya estuviera en marcha.
      if (returning.has(r.id) && !weeks.some((w) => w.status === "charging" || w.status === "processing")) {
        summary.skipped++
        continue
      }
      const periodEnd = nextRenewalWeek({
        passExpiresAt: new Date(r.pass_expires_at as string),
        weeks,
        closedWeeks,
        maxWeeks: MAX_AUTO_RENEWALS,
        now,
      })
      if (!periodEnd) {
        summary.skipped++
        continue
      }

      const amountCents = PASS_PRICE_CENTS[tier]
      const week: WeekContext = {
        periodEnd,
        endDate: (r.end_date as string | null) ?? null,
        unpaidWeeks: weeks.filter((w) => w.status === "gave_up").length,
        closedWeeks,
      }
      const name = (profile.first_name as string) || "socia"
      const bagName = `${bag.brand} ${bag.name}`.trim()
      const base = { to: profile.email as string, name, bagName, reservationId: r.id as string }

      // Fila del vencimiento (unica por reserva + fin del pase): se crea una vez.
      let { data: row } = await supabase
        .from("colecciona_pass_renewals")
        .select("id, status, attempts, notice_sent_at, last_attempt_at, stripe_payment_intent_id, amount_cents, period_end")
        .eq("reservation_id", r.id)
        .eq("period_end", periodEnd.toISOString())
        .maybeSingle()
      if (!row) {
        const { error: insertError } = await supabase.from("colecciona_pass_renewals").insert({
          user_id: r.user_id,
          reservation_id: r.id,
          ownership_progress_id: progress.id,
          bag_id: r.bag_id,
          pass_tier: tier,
          amount_cents: amountCents,
          period_end: periodEnd.toISOString(),
        })
        // Una carrera con otra ejecucion deja la fila ya creada: se vuelve a leer.
        if (insertError && insertError.code !== "23505") throw insertError
        const again = await supabase
          .from("colecciona_pass_renewals")
          .select("id, status, attempts, notice_sent_at, last_attempt_at, stripe_payment_intent_id, amount_cents, period_end")
          .eq("reservation_id", r.id)
          .eq("period_end", periodEnd.toISOString())
          .single()
        row = again.data
      }
      if (!row) throw new Error("No se pudo leer la fila de renovacion")
      const current = row as RenewalRow

      if (current.status === "succeeded" || current.status === "gave_up") {
        summary.skipped++
        continue
      }

      // 1) Aviso previo (una vez).
      if (!current.notice_sent_at) {
        const sent = await sendRenewalNotice({
          ...base,
          amountCents,
          chargeDate: formatDay(new Date(Math.max(periodEnd.getTime(), now.getTime() + DAY))),
          afterUnpaid: owesLatestWeek(weeks),
          arrears: arrears.length > 0 ? { weeks: arrears.length, cents: arrears.reduce((sum, a) => sum + a.amount_cents, 0) } : undefined,
          renewalsDone: closedWeeks,
          maxRenewals: MAX_AUTO_RENEWALS,
        })
        if (sent) {
          await supabase
            .from("colecciona_pass_renewals")
            .update({ notice_sent_at: now.toISOString(), status: "notified", updated_at: now.toISOString() })
            .eq("id", current.id)
          summary.notices++
        } else {
          summary.errors.push(`aviso no enviado a ${profile.email}`)
        }
        continue // nunca se cobra en la misma ejecucion que el aviso
      }

      const noticeAge = now.getTime() - new Date(current.notice_sent_at).getTime()
      const sinceLast = current.last_attempt_at ? now.getTime() - new Date(current.last_attempt_at).getTime() : Infinity

      // 2) Cobro en proceso, o que se quedo a medias (la ejecucion se cortó): se comprueba en Stripe antes de nada.
      const stuckCharging = current.status === "charging" && sinceLast >= 2 * HOUR
      if ((current.status === "processing" || stuckCharging) && current.stripe_payment_intent_id) {
        const pi = await stripe.paymentIntents.retrieve(current.stripe_payment_intent_id)
        if (pi.status === "succeeded") {
          await finishSuccess(supabase, current, r, pi.id, amountCents, periodEnd, base, now)
          summary.charged++
          await collectArrears(supabase, stripe, arrears, { customerId: (membership?.stripe_customer_id as string | null) || (profile.stripe_customer_id as string | null), subscriptionId: (membership?.stripe_subscription_id as string | null) ?? null, reservation: r, base, now, summary })
        } else if (pi.status === "processing") {
          summary.skipped++
        } else {
          await registerFailure(supabase, current, base, amountCents, `Stripe: ${pi.status}`, now, summary, bagName, profile.email as string, r.id as string, week)
        }
        continue
      }
      if (stuckCharging) {
        // Sin cobro creado en Stripe: se libera para el siguiente intento (misma clave de idempotencia).
        await supabase.from("colecciona_pass_renewals").update({ status: "notified", updated_at: now.toISOString() }).eq("id", current.id)
        summary.skipped++
        continue
      }

      // 3) Cobro. Solo si: el pase ya termino, el aviso salio hace >= 20 h, ha pasado >= 20 h desde el ultimo
      // intento y quedan intentos. Cualquier otra cosa espera a la siguiente ejecucion.
      if (
        !canChargeNow({
          now,
          periodEnd,
          noticeSentAt: new Date(current.notice_sent_at),
          lastAttemptAt: current.last_attempt_at ? new Date(current.last_attempt_at) : null,
          attempts: current.attempts,
          status: current.status,
        })
      ) {
        summary.skipped++
        continue
      }

      // Bloqueo optimista: solo una ejecucion pasa de notified/failed a charging.
      const { data: locked } = await supabase
        .from("colecciona_pass_renewals")
        .update({ status: "charging", last_attempt_at: now.toISOString(), updated_at: now.toISOString() })
        .eq("id", current.id)
        .eq("status", current.status)
        .select("id")
      if (!locked || locked.length === 0) {
        summary.skipped++
        continue
      }

      const customerId = (membership?.stripe_customer_id as string | null) || (profile.stripe_customer_id as string | null)
      try {
        const paymentMethod = customerId
          ? await resolvePaymentMethod(stripe, customerId, (membership?.stripe_subscription_id as string | null) ?? null)
          : null
        if (!customerId || !paymentMethod) {
          await registerFailure(supabase, current, base, amountCents, "Sin tarjeta guardada", now, summary, bagName, profile.email as string, r.id as string, week)
          continue
        }
        const pi = await stripe.paymentIntents.create(
          {
            amount: amountCents,
            currency: "eur",
            customer: customerId,
            payment_method: paymentMethod,
            off_session: true,
            confirm: true,
            description: `Renovación semanal del pase · ${bagName} · reserva ${r.id}`,
            metadata: {
              type: "colecciona_pass_renewal",
              renewal_id: current.id,
              reservation_id: r.id as string,
              user_id: r.user_id as string,
              bag_id: r.bag_id as string,
              ownership_progress_id: progress.id as string,
            },
          },
          // Misma clave si el intento anterior no llego a resolverse (red): nunca se cobra dos veces el mismo intento.
          { idempotencyKey: `colecciona-renewal-${current.id}-${current.attempts + 1}` },
        )
        await supabase.from("colecciona_pass_renewals").update({ stripe_payment_intent_id: pi.id }).eq("id", current.id)
        if (pi.status === "succeeded") {
          await finishSuccess(supabase, current, r, pi.id, amountCents, periodEnd, base, now)
          summary.charged++
          await collectArrears(supabase, stripe, arrears, { customerId, subscriptionId: (membership?.stripe_subscription_id as string | null) ?? null, reservation: r, base, now, summary })
        } else if (pi.status === "processing") {
          await supabase.from("colecciona_pass_renewals").update({ status: "processing", updated_at: now.toISOString() }).eq("id", current.id)
        } else {
          await registerFailure(supabase, current, base, amountCents, `Stripe: ${pi.status}`, now, summary, bagName, profile.email as string, r.id as string, week)
        }
      } catch (err) {
        const stripeErr = err as Stripe.errors.StripeError
        const isCardProblem =
          stripeErr?.type === "StripeCardError" || !!stripeErr?.payment_intent || stripeErr?.code === "authentication_required"
        if (isCardProblem) {
          await registerFailure(
            supabase, current, base, amountCents,
            `${stripeErr.code || stripeErr.type}: ${stripeErr.message}`.slice(0, 300), now, summary, bagName, profile.email as string, r.id as string, week,
          )
        } else {
          // Fallo de red o de la API: no cuenta como intento; el siguiente usa la misma clave de idempotencia.
          await supabase.from("colecciona_pass_renewals").update({ status: current.status, updated_at: now.toISOString() }).eq("id", current.id)
          throw err
        }
      }
    } catch (err) {
      summary.errors.push(`${r.id}: ${err instanceof Error ? err.message : String(err)}`)
      console.error("[colecciona-renewal] Error procesando", r.id, err)
    }
  }
  return summary
}

/**
 * Pases atrasados (semanas que se rindieron sin cobrar): cuando la tarjeta ya ha funcionado con la semana en curso
 * se cobran uno a uno, del mas antiguo al mas nuevo. Cada uno es un cobro aparte y suma su credito, pero no
 * alarga la reserva. Si falla, el pase sigue como atrasado (visible en administracion y en el panel de la socia).
 */
async function collectArrears(
  supabase: SupabaseClient,
  stripe: Stripe,
  rows: WeekRow[],
  ctx: {
    customerId: string | null
    subscriptionId: string | null
    reservation: { id: string; user_id: string; bag_id: string }
    base: { to: string; name: string; bagName: string; reservationId: string }
    now: Date
    summary: RenewalRunSummary
  },
) {
  if (rows.length === 0 || !ctx.customerId) return
  try {
    const paymentMethod = await resolvePaymentMethod(stripe, ctx.customerId, ctx.subscriptionId)
    if (!paymentMethod) return
    for (const row of rows) {
      // Bloqueo optimista: solo una ejecucion pasa del pase atrasado a "charging".
      const { data: locked } = await supabase
        .from("colecciona_pass_renewals")
        .update({ status: "charging", last_attempt_at: ctx.now.toISOString(), updated_at: ctx.now.toISOString() })
        .eq("id", row.id)
        .eq("status", "gave_up")
        .select("id")
      if (!locked || locked.length === 0) continue
      try {
        const pi = await stripe.paymentIntents.create(
          {
            amount: row.amount_cents,
            currency: "eur",
            customer: ctx.customerId,
            payment_method: paymentMethod,
            off_session: true,
            confirm: true,
            description: `Pase atrasado · ${ctx.base.bagName} · reserva ${ctx.reservation.id}`,
            metadata: {
              type: "colecciona_pass_arrears",
              renewal_id: row.id,
              reservation_id: ctx.reservation.id,
              user_id: ctx.reservation.user_id,
              bag_id: ctx.reservation.bag_id,
            },
          },
          // Cada intento sobre el mismo pase atrasado usa su propia clave: un fallo no se repite por idempotencia.
          { idempotencyKey: `colecciona-arrears-${row.id}-${row.attempts}` },
        )
        if (pi.status === "succeeded") {
          await supabase
            .from("colecciona_pass_renewals")
            .update({ status: "succeeded", stripe_payment_intent_id: pi.id, charged_at: ctx.now.toISOString(), attempts: row.attempts + 1, last_error: null, updated_at: ctx.now.toISOString() })
            .eq("id", row.id)
          let accumulated: number | null = null
          try {
            const credit = await creditPassPurchase(supabase, { userId: ctx.reservation.user_id, sessionId: pi.id, amountPaidCents: row.amount_cents })
            if (credit.credited) accumulated = credit.accumulated
          } catch (err) {
            await notifyAdmin(supabase, "Colecciona: pase atrasado cobrado pero no se sumó el crédito",
              `Se cobraron ${row.amount_cents / 100} € (${pi.id}) del pase atrasado de la reserva ${ctx.reservation.id} pero el crédito falló: ${err instanceof Error ? err.message : String(err)}. Súmalo a mano.`,
              { reservation_id: ctx.reservation.id, payment_intent: pi.id })
          }
          await sendArrearsCollected({ ...ctx.base, amountCents: row.amount_cents, weekLabel: formatDay(new Date(row.period_end)), accumulated })
          ctx.summary.charged++
        } else {
          await supabase
            .from("colecciona_pass_renewals")
            .update({ status: "gave_up", attempts: row.attempts + 1, last_error: `Stripe: ${pi.status}`, updated_at: ctx.now.toISOString() })
            .eq("id", row.id)
        }
      } catch (err) {
        const stripeErr = err as Stripe.errors.StripeError
        await supabase
          .from("colecciona_pass_renewals")
          .update({ status: "gave_up", attempts: row.attempts + 1, last_error: `${stripeErr?.code || stripeErr?.type || "error"}: ${stripeErr?.message || String(err)}`.slice(0, 300), updated_at: ctx.now.toISOString() })
          .eq("id", row.id)
        ctx.summary.errors.push(`pase atrasado ${row.id}: ${stripeErr?.message || String(err)}`)
      }
    }
  } catch (err) {
    // El cobro de la semana en curso ya esta hecho: un fallo aqui no debe romperlo.
    console.error("[colecciona-renewal] Error cobrando pases atrasados", ctx.reservation.id, err)
    ctx.summary.errors.push(`pases atrasados ${ctx.reservation.id}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/** Cobro confirmado: alarga el pase 7 dias, suma el credito y avisa. Cada paso falla por separado y avisa a administracion. */
async function finishSuccess(
  supabase: SupabaseClient,
  row: RenewalRow,
  reservation: { id: string; user_id: string; bag_id: string; status: string },
  paymentIntentId: string,
  amountCents: number,
  periodEnd: Date,
  base: { to: string; name: string; bagName: string; reservationId: string },
  now: Date,
) {
  await supabase
    .from("colecciona_pass_renewals")
    .update({ status: "succeeded", stripe_payment_intent_id: paymentIntentId, charged_at: now.toISOString(), attempts: row.attempts + 1, last_error: null, updated_at: now.toISOString() })
    .eq("id", row.id)

  const newEnd = new Date(periodEnd.getTime() + PASS_DAYS * DAY)
  const { error: extendError } = await supabase
    .from("reservations")
    .update({
      pass_expires_at: newEnd.toISOString(),
      end_date: newEnd.toISOString(),
      reminder_2d_sent_at: null,
      overdue_1d_sent_at: null,
      ...(reservation.status === "overdue" ? { status: "active" } : {}),
      updated_at: now.toISOString(),
    })
    .eq("id", reservation.id)
  if (extendError) {
    await notifyAdmin(supabase, "Colecciona: pase cobrado pero no se alargó la reserva",
      `Se cobraron ${amountCents / 100} € (${paymentIntentId}) pero falló alargar la reserva ${reservation.id}: ${extendError.message}. Alárgala a mano 7 días.`,
      { reservation_id: reservation.id, payment_intent: paymentIntentId })
  }

  let accumulated: number | null = null
  try {
    const credit = await creditPassPurchase(supabase, { userId: reservation.user_id, sessionId: paymentIntentId, amountPaidCents: amountCents })
    if (credit.credited) accumulated = credit.accumulated
  } catch (err) {
    await notifyAdmin(supabase, "Colecciona: pase cobrado pero no se sumó el crédito",
      `Se cobraron ${amountCents / 100} € (${paymentIntentId}) a la reserva ${reservation.id} pero el crédito falló: ${err instanceof Error ? err.message : String(err)}. Súmalo a mano.`,
      { reservation_id: reservation.id, payment_intent: paymentIntentId })
  }

  await sendRenewalSuccess({ ...base, amountCents, newEndDate: formatDay(newEnd), accumulated })
}

/** Cobro fallido: cuenta el intento y avisa; al tercero se rinde, avisa a la socia y a administracion. */
async function registerFailure(
  supabase: SupabaseClient,
  row: RenewalRow,
  base: { to: string; name: string; bagName: string; reservationId: string },
  amountCents: number,
  reason: string,
  now: Date,
  summary: RenewalRunSummary,
  bagName: string,
  email: string,
  reservationId: string,
  week: WeekContext,
) {
  const attempts = row.attempts + 1
  const gaveUp = attempts >= MAX_ATTEMPTS
  await supabase
    .from("colecciona_pass_renewals")
    .update({ status: gaveUp ? "gave_up" : "failed", attempts, last_error: reason, updated_at: now.toISOString() })
    .eq("id", row.id)

  if (gaveUp) {
    summary.gaveUp++
    // La reserva vence ya (puede tener un plazo mas largo): el cron de vencidas le pide la devolucion.
    if (week.endDate && new Date(week.endDate) > week.periodEnd) {
      await supabase
        .from("reservations")
        .update({ end_date: week.periodEnd.toISOString(), updated_at: now.toISOString() })
        .eq("id", reservationId)
    }
    const willRetry = week.closedWeeks + 1 < MAX_AUTO_RENEWALS
    const unpaid = week.unpaidWeeks + 1
    await sendRenewalGaveUp({ ...base, amountCents, willRetry })
    await notifyAdmin(supabase, "Colecciona: no se pudo cobrar la renovación del pase",
      `${email} · ${bagName}: ${attempts} intentos fallidos (${reason}). Semanas sin cobrar: ${unpaid} (${(unpaid * amountCents) / 100} €). Reserva ${reservationId}. Contacta con la socia: debe comprar el bolso o devolverlo.${willRetry ? " Si lo conserva, la semana que viene se vuelve a intentar." : " Ya no habrá más cobros automáticos."}`,
      { reservation_id: reservationId, renewal_id: row.id, reason })
  } else {
    summary.failed++
    await sendRenewalFailed({ ...base, amountCents, attemptsLeft: MAX_ATTEMPTS - attempts })
  }
}
