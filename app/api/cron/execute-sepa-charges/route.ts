/**
 * CRON JOB: Ejecutar cargos SEPA por no devolución (inmediatamente tras el aviso previo)
 *
 * Ejecuta diariamente, después de check-overdue-returns. Busca reservas que:
 *  - Siguen en estado "overdue"
 *  - Ya recibieron el aviso previo obligatorio (sepa_pre_notice_sent_at no nulo)
 *  - No han sido cargadas todavía (sepa_charged_at IS NULL)
 *
 * Se cobra cuando ha pasado el plazo anunciado en el aviso (SEPA_PRENOTICE_DAYS). Antes se
 * re-verifica el motivo (lib/non-return-rules.ts: 3 impagos de la cuota, o membresia cancelada
 * con el periodo pagado ya terminado, o inexistente); si la socia vuelve a estar al dia, se omite el cargo para revisión manual.
 *
 * Para cada una, ejecuta un cargo off-session con el mandato SEPA firmado por la socia
 * (profiles.sepa_payment_method_id) por el valor real del bolso (bags.retail_price).
 * Solo cobra si existe mandato SEPA guardado; si no, marca el fallo para revisión manual.
 *
 * Frecuencia: Diaria (sugerido: 10:00 AM CET, después de check-overdue-returns)
 * Endpoint: /api/cron/execute-sepa-charges
 */

import { createClient } from "@supabase/supabase-js"
import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { sendSepaExecutionEmail, sendSepaExecutionAdminEmail } from "@/lib/emails/send-sepa-execution-email"
import { adminNotifications } from "@/lib/admin-notifications"
import { SEPA_PRENOTICE_DAYS } from "@/lib/sepa-notice"
import { isAuthorizedCron } from "@/lib/cron-auth"
import { mustChargeIfNotReturned } from "@/lib/non-return-rules"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-02-24.acacia",
})

export async function GET(request: NextRequest) {
  try {
    if (!isAuthorizedCron(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log("[SEPA CHARGE CRON] Iniciando ejecución de cargos SEPA vencidos...")

    const { data: dueReservations, error: reservationsError } = await supabaseAdmin
      .from("reservations")
      .select(
        `
        id,
        user_id,
        bag_id,
        end_date,
        total_amount,
        status,
        sepa_pre_notice_sent_at,
        sepa_charged_at,
        profiles!inner(id, email, full_name, first_name, last_name, stripe_customer_id, sepa_payment_method_id),
        bags!inner(id, name, brand, status, retail_price, retail_price_updated_at)
      `,
      )
      .in("status", ["overdue"])
      .not("sepa_pre_notice_sent_at", "is", null)
      // No se cobra hasta que ha pasado el plazo anunciado en el aviso previo (lib/sepa-notice.ts)
      .lte("sepa_pre_notice_sent_at", new Date(Date.now() - SEPA_PRENOTICE_DAYS * 24 * 60 * 60 * 1000).toISOString())
      .is("sepa_charged_at", null)
      .is("sepa_charge_payment_intent_id", null)

    if (reservationsError) {
      console.error("[SEPA CHARGE CRON] Error consultando reservas:", reservationsError)
      return NextResponse.json({ success: false, error: reservationsError.message }, { status: 500 })
    }

    if (!dueReservations || dueReservations.length === 0) {
      console.log("[SEPA CHARGE CRON] No hay cargos pendientes de ejecutar")
      return NextResponse.json({ success: true, message: "No hay cargos pendientes", processed: 0 })
    }

    // Re-verificar que sigue habiendo motivo de cobro (pudo pagar o volver a darse de alta entre el aviso y hoy):
    // 3 impagos de la cuota, o membresia cancelada / inexistente. Misma regla que el aviso previo.
    const candidateUserIds = [...new Set(dueReservations.map((r) => r.user_id))]
    const { data: memberships, error: membershipsError } = await supabaseAdmin
      .from("user_memberships")
      .select("user_id, status, failed_payment_count, end_date")
      .in("user_id", candidateUserIds)

    if (membershipsError) {
      console.error("[SEPA CHARGE CRON] Error consultando membresías:", membershipsError)
      return NextResponse.json({ success: false, error: membershipsError.message }, { status: 500 })
    }

    const membershipByUserId = new Map((memberships || []).map((m) => [m.user_id, m]))
    const chargeableUserIds = new Set(
      candidateUserIds.filter((userId) => mustChargeIfNotReturned(membershipByUserId.get(userId))),
    )

    console.log(`[SEPA CHARGE CRON] ${dueReservations.length} reserva(s) con aviso enviado, verificando condición vigente`)

    const results = []

    for (const reservation of dueReservations) {
      const profile = reservation.profiles as any
      const bag = reservation.bags as any

      if (!profile || !bag) {
        console.warn(`[SEPA CHARGE CRON] Reserva ${reservation.id}: datos incompletos, se omite`)
        continue
      }

      // The bag can be marked returned in inventory without the reservation being closed;
      // never charge for a bag that is physically back.
      if (bag.status !== "rented") {
        console.log(
          `[SEPA CHARGE CRON] Reserva ${reservation.id}: el bolso ya no está alquilado (status=${bag.status}), se omite el cargo`,
        )
        results.push({ reservationId: reservation.id, success: false, error: "bolso_ya_devuelto" })
        continue
      }

      // La socia ha vuelto a estar al dia (p. ej. pago la membresia): no se cobra, requiere revisión manual
      if (!chargeableUserIds.has(reservation.user_id)) {
        console.log(
          `[SEPA CHARGE CRON] Reserva ${reservation.id}: la socia vuelve a estar al día, se omite el cargo`,
        )
        results.push({ reservationId: reservation.id, success: false, error: "condicion_ya_no_vigente" })
        continue
      }

      const customerName =
        profile.full_name || `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || "Cliente"
      const bagName = `${bag.brand} ${bag.name}`.trim()
      const amount = Number(bag.retail_price) || Number(reservation.total_amount) || 500

      // Sin mandato SEPA firmado no se puede cobrar automáticamente: se marca para revisión manual.
      if (!profile.sepa_payment_method_id || !profile.stripe_customer_id) {
        console.warn(`[SEPA CHARGE CRON] Reserva ${reservation.id}: sin mandato SEPA, requiere revisión manual`)
        const noMandateError = "Sin mandato SEPA guardado (profiles.sepa_payment_method_id vacío)"
        await supabaseAdmin
          .from("reservations")
          .update({
            sepa_charge_failed_at: new Date().toISOString(),
            sepa_charge_error: noMandateError,
          })
          .eq("id", reservation.id)

        await adminNotifications
          .notifySepaChargeFailed({
            userName: customerName,
            userEmail: profile.email || "sin email",
            bagName,
            bagBrand: bag.brand,
            reservationId: reservation.id,
            amount,
            reason: "sin_mandato_sepa",
            errorDetail: noMandateError,
          })
          .catch((err) => console.error("[SEPA CHARGE CRON] Error notificando al admin:", err))

        results.push({ reservationId: reservation.id, success: false, error: "sin_mandato_sepa" })
        continue
      }

      try {
        const paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(amount * 100),
          currency: "eur",
          customer: profile.stripe_customer_id,
          payment_method: profile.sepa_payment_method_id,
          payment_method_types: ["sepa_debit"],
          off_session: true,
          confirm: true,
          description: `No devolución bolso ${bagName} — reserva ${reservation.id}`,
          metadata: {
            reservation_id: reservation.id,
            bag_id: reservation.bag_id,
            user_id: reservation.user_id,
            reason: "non_return_sepa_mandate",
          },
        })

        if (paymentIntent.status === "succeeded" || paymentIntent.status === "processing") {
          await supabaseAdmin
            .from("reservations")
            .update({
              sepa_charged_at: new Date().toISOString(),
              sepa_charge_amount: amount,
              sepa_charge_payment_intent_id: paymentIntent.id,
            })
            .eq("id", reservation.id)

          // El SEPA suele quedar "processing" varios dias y puede fallar despues (fondos insuficientes):
          // a la socia NO se le dice "cargo ejecutado / el bolso es tuyo" hasta que Stripe confirma el cobro
          // (webhook payment_intent.succeeded). Solo si ya viene confirmado se avisa aqui.
          if (profile.email && paymentIntent.status === "succeeded") {
            const emailResult = await sendSepaExecutionEmail({
              to: profile.email,
              customerName,
              bagName,
              amountCharged: amount,
              reservationId: reservation.id,
              paymentIntentId: paymentIntent.id,
            })
            if (emailResult.success) {
              await supabaseAdmin
                .from("reservations")
                .update({ sepa_execution_email_sent_at: new Date().toISOString() })
                .eq("id", reservation.id)
            }
          }

          await sendSepaExecutionAdminEmail({
            customerName,
            customerEmail: profile.email || "sin email",
            bagName,
            amountCharged: amount,
            reservationId: reservation.id,
            paymentIntentId: paymentIntent.id,
          })

          console.log(`[SEPA CHARGE CRON] ✅ Cargo ejecutado para reserva ${reservation.id}: ${amount}€`)

          // BLINDAJE ANTIFRAUDE: si el precio de reventa usado para el cargo no se
          // actualiza hace mucho, el importe cobrado puede no reflejar el valor real
          // de mercado del bolso. Avisar al admin sin bloquear el cargo ya ejecutado.
          const STALE_PRICE_DAYS = 180
          if (bag.retail_price_updated_at) {
            const daysSinceUpdate = Math.floor(
              (Date.now() - new Date(bag.retail_price_updated_at).getTime()) / (1000 * 60 * 60 * 24),
            )
            if (daysSinceUpdate > STALE_PRICE_DAYS) {
              await adminNotifications
                .notifyStaleRetailPrice({
                  bagName: bag.name,
                  bagBrand: bag.brand,
                  bagId: bag.id,
                  lastUpdatedDaysAgo: daysSinceUpdate,
                  chargedAmount: amount,
                  reservationId: reservation.id,
                })
                .catch((err) => console.error("[SEPA CHARGE CRON] Error notificando precio desactualizado:", err))
            }
          }

          results.push({ reservationId: reservation.id, success: true, amount, paymentIntentId: paymentIntent.id })
        } else {
          throw new Error(`Estado inesperado del PaymentIntent: ${paymentIntent.status}`)
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido"
        console.error(`[SEPA CHARGE CRON] Error cobrando reserva ${reservation.id}:`, errorMessage)

        await supabaseAdmin
          .from("reservations")
          .update({
            sepa_charge_failed_at: new Date().toISOString(),
            sepa_charge_error: errorMessage,
          })
          .eq("id", reservation.id)

        await adminNotifications
          .notifySepaChargeFailed({
            userName: customerName,
            userEmail: profile.email || "sin email",
            bagName,
            bagBrand: bag.brand,
            reservationId: reservation.id,
            amount,
            reason: "error_stripe",
            errorDetail: errorMessage,
          })
          .catch((err) => console.error("[SEPA CHARGE CRON] Error notificando al admin:", err))

        results.push({ reservationId: reservation.id, success: false, error: errorMessage })
      }
    }

    const successCount = results.filter((r) => r.success).length
    const failCount = results.filter((r) => !r.success).length

    console.log(`[SEPA CHARGE CRON] Completado: ${successCount} cobrados, ${failCount} fallidos/sin mandato`)

    return NextResponse.json({
      success: true,
      processed: dueReservations.length,
      charged: successCount,
      failed: failCount,
      results,
    })
  } catch (error) {
    console.error("[SEPA CHARGE CRON] Error crítico:", error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Error desconocido" },
      { status: 500 },
    )
  }
}
