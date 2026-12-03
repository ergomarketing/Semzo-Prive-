import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { render } from "@react-email/components";
import { EmailServiceProduction, buildGiftCardRecipientEmail, buildMembershipRenewedEmail, buildSepaChargeFailedEmail, buildSepaManualPaidEmail } from "@/app/lib/email-service-production";
import { mapStripeStatusToInternal } from "@/lib/membership-state-mapper";
import { isIdentityVerified } from "@/lib/identity-status";
import { syncMembershipFromStripe } from "@/app/api/membership/activate/orchestrator";
import { adminNotifications } from "@/lib/admin-notifications";
import { logEmail } from "@/lib/email-logger";
import { addCreditToProgress, deleteLedgerEntry, insertLedgerEntries } from "@/lib/ownership-credit-ledger";
import { forfeitUserCredit } from "@/lib/ownership-credit-carry";
import { notifyReadyToFinalize } from "@/lib/ownership-ready-email";
import {
  claimStripeEvent,
  markStripeEventDone,
  markStripeEventFailed,
  MAX_EVENT_ATTEMPTS,
} from "@/lib/stripe-event-state";
import { getInvoiceSubscriptionId } from "@/lib/stripe-invoice";
import { closeColeccionaSale } from "@/lib/ownership-sale-close";
import { klaviyoTrackForUser } from "@/lib/klaviyo";
import { registerOwnershipMode } from "@/lib/ownership-register-mode";
import { getNextBagState } from "@/lib/next-bag-queue";
import { sendNextBagQueuedEmail } from "@/lib/next-bag-email";
import { creditPassPurchase } from "@/lib/ownership-pass-credit";
import AdminNotificationEmail from "@/emails/templates/admin-notification";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  // Version fijada intencionalmente; el paquete "stripe" solo declara el tipo
  // literal de la version mas reciente, por eso se castea aqui.
  apiVersion: "2024-12-18.acacia" as Stripe.LatestApiVersion,
});

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET!;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Cierra la venta de una compra Colecciona pagada por Checkout (idempotente).
// Si algo falla se lanza el error: el webhook devuelve 500 y Stripe reintenta.
async function closeColeccionaSaleFromSession(session: Stripe.Checkout.Session) {
  const progressId = session.metadata?.ownership_progress_id;
  if (!progressId) {
    console.error("[colecciona_purchase] sesión sin ownership_progress_id", { session_id: session.id });
    return;
  }
  const result = await closeColeccionaSale(supabase, {
    progressId,
    amountPaidCents: session.amount_total || 0,
    paymentRef: session.id,
  });
  if (!result.ok) {
    // Pago recibido pero no se puede cerrar la venta: avisar al admin, no reintentar en bucle.
    console.error("[colecciona_purchase] no se pudo cerrar la venta", { session_id: session.id, reason: result.reason });
    await supabase.from("admin_notifications").insert({
      type: "colecciona_sale_error",
      priority: "high",
      title: "Pago Colecciona recibido pero la venta no se pudo cerrar",
      message: `Sesión ${session.id}: ${result.reason}. Revisa el pago en Stripe y cierra la venta a mano.`,
      metadata: { stripe_session_id: session.id, reason: result.reason, ownership_progress_id: progressId },
    });
  }
}

// Protege contra epoch null/undefined devuelto por Stripe
function safeTimestamp(epoch: number | null | undefined): string {
  if (epoch === null || epoch === undefined || isNaN(epoch)) {
    return new Date().toISOString();
  }
  const d = new Date(epoch * 1000);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// Stripe movió current_period_start/end del objeto Subscription a nivel raíz
// hacia subscription.items.data[].current_period_end en versiones recientes
// de la API. Leemos primero el item (fuente actual) y caemos al campo raíz
// como fallback por compatibilidad con integraciones/tipos antiguos.
// Nota: los tipos del SDK de Stripe (npm "stripe") todavía no declaran
// current_period_end/start en SubscriptionItem aunque la API sí los devuelve
// en runtime (verificado contra la API real). Se castea a "any" solo para
// leer estos dos campos puntuales.
function getSubscriptionPeriodEnd(subscription: Stripe.Subscription): number | null {
  const item = subscription.items?.data?.[0] as unknown as { current_period_end?: number } | undefined;
  if (typeof item?.current_period_end === "number") return item.current_period_end;
  const rootPeriodEnd = (subscription as unknown as { current_period_end?: number }).current_period_end;
  return typeof rootPeriodEnd === "number" ? rootPeriodEnd : null;
}

function getSubscriptionPeriodStart(subscription: Stripe.Subscription): number | null {
  const item = subscription.items?.data?.[0] as unknown as { current_period_start?: number } | undefined;
  if (typeof item?.current_period_start === "number") return item.current_period_start;
  const rootPeriodStart = (subscription as unknown as { current_period_start?: number }).current_period_start;
  return typeof rootPeriodStart === "number" ? rootPeriodStart : null;
}

/**
 * ============================================================
 * WEBHOOK
 * ============================================================
 */
export async function POST(req: NextRequest) {
  let event: Stripe.Event;

  try {
    const body = await req.text();
    const signature = req.headers.get("stripe-signature")!;
    event = stripe.webhooks.constructEvent(body, signature, endpointSecret);
  } catch (err: any) {
    console.error("❌ Invalid signature:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const now = new Date().toISOString();

  // IDEMPOTENCIA: el evento solo queda 'done' tras procesarse bien.
  // 'failed' y 'processing' abandonado se reintentan; 'done' se ignora.
  let claim;
  try {
    claim = await claimStripeEvent(supabase, event);
  } catch (claimErr) {
    console.error("❌ No se pudo registrar el evento:", event.id, claimErr);
    return NextResponse.json({ error: "Event registration failed" }, { status: 500 });
  }

  if (claim.action === "skip_done") {
    return NextResponse.json({ received: true, skipped: "already_processed" });
  }

  if (claim.action === "skip_in_progress") {
    return NextResponse.json({ error: "Event is being processed" }, { status: 409 });
  }

  // Agotados los intentos: 200 para que Stripe deje de reintentar (el aviso al admin ya salio).
  if (claim.action === "skip_exhausted") {
    return NextResponse.json({ received: true, skipped: "max_attempts_reached" });
  }

  if (claim.attempt > 1) {
    console.warn("[stripe-webhook] Reintentando evento", event.id, event.type, "intento", claim.attempt);
  }

  try {
    switch (event.type) {

      /**
       * ============================================================
       * 1️⃣ ACTIVACIÓN INICIAL — ÚNICO PUNTO DE CREACIÓN
       * ============================================================
       */
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        // --- PAGO MANUAL de un cargo por no devolucion que el banco rechazo (desde el panel de la socia) ---
        if (session.mode === "payment" && session.metadata?.type === "non_return_manual_payment") {
          const manualReservationId = session.metadata?.reservation_id;
          if (session.payment_status === "paid" && manualReservationId) {
            const { data: paidRows } = await supabase
              .from("reservations")
              .update({
                sepa_manual_paid_at: now,
                sepa_charged_at: now,
                sepa_charge_error: null,
              })
              .eq("id", manualReservationId)
              .is("sepa_manual_paid_at", null)
              .select("id");
            if (paidRows && paidRows.length > 0) {
              await supabase.from("admin_notifications").insert({
                type: "sepa_manual_payment_received",
                priority: "high",
                title: "Pago manual recibido por bolso no devuelto",
                message: `La socia ha completado a mano el pago de ${(session.amount_total || 0) / 100} € (reserva ${manualReservationId}, sesión ${session.id}). Revisa el bolso y la factura.`,
                metadata: { reservation_id: manualReservationId, stripe_session_id: session.id },
              });

              // Confirmacion a la socia (variante "pago manual"); una sola vez gracias al .is(null) de arriba.
              const { data: paidRes } = await supabase
                .from("reservations")
                .select("user_id, bags(brand, name)")
                .eq("id", manualReservationId)
                .maybeSingle();
              const { data: paidProfile } = await supabase
                .from("profiles")
                .select("email, full_name, first_name, last_name")
                .eq("id", paidRes?.user_id || "")
                .maybeSingle();
              if (paidProfile?.email) {
                const paidBag = (paidRes as any)?.bags;
                const paidName =
                  paidProfile.full_name || `${paidProfile.first_name || ""} ${paidProfile.last_name || ""}`.trim() || "Cliente";
                const paidEmail = buildSepaManualPaidEmail({
                  fullName: paidName,
                  bagName: paidBag ? `${paidBag.brand} ${paidBag.name}`.trim() : "tu bolso",
                  amount: (session.amount_total || 0) / 100,
                });
                const paidSent = await EmailServiceProduction.getInstance().sendWithResend({
                  to: paidProfile.email,
                  subject: paidEmail.subject,
                  html: paidEmail.html,
                });
                await logEmail({
                  recipientEmail: paidProfile.email,
                  recipientName: paidName,
                  subject: paidEmail.subject,
                  emailType: "sepa_manual_paid",
                  status: paidSent ? "sent" : "failed",
                  metadata: { reservationId: manualReservationId },
                });
              }
            }
          }
          break;
        }

        // --- COMPRA DEL BOLSO EN MODO COLECCIONA (Checkout, pago único) ---
        // Si el pago es asíncrono (payment_status != paid) se cierra en
        // checkout.session.async_payment_succeeded.
        if (session.mode === "payment" && session.metadata?.type === "colecciona_purchase") {
          if (session.payment_status === "paid") {
            await closeColeccionaSaleFromSession(session);
          } else {
            console.log("[colecciona_purchase] pago aún no confirmado, se espera async_payment_succeeded", {
              session_id: session.id,
              payment_status: session.payment_status,
            });
          }
          break;
        }

        // --- COMPRA DIRECTA DE BOLSO COLECCIONA (mode: payment, pago único) ---
        if (
          session.mode === "payment" &&
          session.payment_status === "paid" &&
          session.metadata?.type === "bag_direct_purchase"
        ) {
          const bagId = session.metadata?.bag_id;
          const userId = session.metadata?.user_id;

          console.log("[v0] [bag_direct_purchase_webhook] checkout.session.completed received", {
            session_id: session.id,
            user_id: userId,
            bag_id: bagId,
            amount_total: session.amount_total,
          });

          if (!bagId || !userId) {
            console.error("[v0] [bag_direct_purchase_webhook] missing bag_id or user_id in metadata", {
              session_id: session.id,
            });
            break;
          }

          // Idempotencia: si ya se registró esta sesión, no repetir el efecto
          const { data: existingSale } = await supabase
            .from("admin_notifications")
            .select("id")
            .eq("type", "bag_direct_purchase")
            .contains("metadata", { stripe_session_id: session.id })
            .maybeSingle();

          if (existingSale) {
            console.log("[v0] [bag_direct_purchase_webhook] duplicate detected, skipping", {
              session_id: session.id,
            });
            break;
          }

          // El bolso sale del inventario de alquiler: pasa a estado "colecciona" (vendido)
          const { error: bagUpdateError } = await supabase
            .from("bags")
            .update({ status: "colecciona", updated_at: now })
            .eq("id", bagId);

          if (bagUpdateError) {
            console.error("[v0] [bag_direct_purchase_webhook] failed to update bag status", {
              session_id: session.id,
              bag_id: bagId,
              error: bagUpdateError.message,
            });
          }

          const { data: profile } = await supabase
            .from("profiles")
            .select("email, full_name")
            .eq("id", userId)
            .maybeSingle();

          const { data: bag } = await supabase
            .from("bags")
            .select("name, brand, purchase_price")
            .eq("id", bagId)
            .maybeSingle();

          await supabase.from("admin_notifications").insert({
            type: "bag_direct_purchase",
            priority: "normal",
            title: `Compra directa — ${bag?.brand || ""} ${bag?.name || ""}`.trim(),
            message: `${profile?.full_name || profile?.email || userId} compró el bolso ${bag?.brand || ""} ${bag?.name || ""} por ${(session.amount_total || 0) / 100}€`,
            metadata: {
              user_id: userId,
              email: profile?.email,
              bag_id: bagId,
              amount_total: (session.amount_total || 0) / 100,
              stripe_session_id: session.id,
            },
          });

          console.log("[v0] [bag_direct_purchase_webhook] bag marked as colecciona (sold) OK", {
            session_id: session.id,
            bag_id: bagId,
            user_id: userId,
          });

          break;
        }

        // --- PASE DE BOLSO (mode: payment) ---
        if (session.mode === "payment" && session.payment_status === "paid") {
          const giftCardId = session.metadata?.gift_card_id;
          const userId = session.metadata?.user_id;
          const intentId = session.metadata?.intent_id;

          console.log("[v0] [bag_pass_webhook] checkout.session.completed received", {
            session_id: session.id,
            user_id: userId,
            intent_id: intentId,
            amount_total: session.amount_total,
            gift_card_id: giftCardId,
          });

          // Consumir gift card si había una aplicada parcialmente
          // Fuente de verdad: membership_intents.gift_card_applied_cents
          // (no usar listLineItems — el unit_amount es el precio ya descontado, no el original)
          if (giftCardId && userId && intentId) {
            const { data: intent } = await supabase
              .from("membership_intents")
              .select("gift_card_applied_cents")
              .eq("id", intentId)
              .maybeSingle();

            const giftCardConsumedCents = intent?.gift_card_applied_cents || 0;

            if (giftCardConsumedCents > 0) {
              const { data: rpcResult } = await supabase.rpc("consume_gift_card_atomic", {
                p_gift_card_id: giftCardId,
                p_amount: giftCardConsumedCents,  // EN CENTAVOS
                p_user_id: userId,
                p_reference_id: session.id,       // cs_xxx — idempotencia
                p_reference_type: "bag_pass",
              });
              console.log("[v0] [bag_pass_webhook] gift card consumed:", { giftCardConsumedCents, rpcResult });
            }
          }

          // CREACION DEL PASE EN bag_passes (lo que faltaba)
          if (userId) {
            // Idempotencia por session.id: si ya existe un pase comprado en esta sesión, no duplicar
            const { data: existingPass } = await supabase
              .from("bag_passes")
              .select("id")
              .eq("user_id", userId)
              .eq("stripe_session_id", session.id)
              .maybeSingle();

            if (existingPass) {
              console.log("[v0] [bag_pass_webhook] duplicate detected, skipping insert", {
                session_id: session.id,
                existing_pass_id: existingPass.id,
              });
              break;
            }

            // Resolver pass_tier: fuente principal = membership_intents.membership_type
            let passTierRaw: string | null = null;
            if (intentId) {
              const { data: intent } = await supabase
                .from("membership_intents")
                .select("membership_type")
                .eq("id", intentId)
                .maybeSingle();
              if (intent?.membership_type) {
                passTierRaw = intent.membership_type;
                console.log("[v0] [bag_pass_webhook] tier from membership_intents", { intent_id: intentId, tier: passTierRaw });
              }
            }

            // Fallback por amount_total
            const amountCents = session.amount_total || 0;
            if (!passTierRaw) {
              if (amountCents === 5200) passTierRaw = "lessentiel";
              else if (amountCents === 9900) passTierRaw = "signature";
              else if (amountCents === 14900) passTierRaw = "prive";
              console.log("[v0] [bag_pass_webhook] tier from amount fallback", { amount_cents: amountCents, tier: passTierRaw });
            }

            if (!passTierRaw) {
              console.error("[v0] [bag_pass_webhook] could not resolve pass_tier, aborting insert", {
                session_id: session.id,
                amount_cents: amountCents,
                intent_id: intentId,
              });
              break;
            }

            // Normalizar a valores aceptados por la columna pass_tier
            const normalizedTier = passTierRaw.toLowerCase().replace(/^l'/, "").replace("'", "");
            const dbTier = normalizedTier === "essentiel" ? "lessentiel" : normalizedTier;

            const price = amountCents / 100;

            // INSERT del pase (la idempotencia ya se chequeo arriba con break)
            let insertedPass: { id: string; used_for_reservation_id?: string | null } | null = null;

            const { data: newPass, error: insertError } = await supabase
              .from("bag_passes")
              .insert({
                user_id: userId,
                pass_tier: dbTier,
                status: "available",
                price,
                purchased_at: now,
                expires_at: null,
                stripe_session_id: session.id,
              })
              .select("id")
              .single();

            if (insertError) {
              console.error("[v0] [bag_pass_webhook] insert bag_passes FAILED", {
                session_id: session.id,
                user_id: userId,
                pass_tier: dbTier,
                error: insertError.message,
                code: insertError.code,
              });
            } else {
              insertedPass = newPass;
              console.log("[v0] [bag_pass_webhook] bag_pass created OK", {
                session_id: session.id,
                user_id: userId,
                pass_id: newPass?.id,
                pass_tier: dbTier,
                price,
              });

              // Notificar admin (mismo patron que /api/bag-passes/purchase)
              const { data: profile } = await supabase
                .from("profiles")
                .select("email, full_name")
                .eq("id", userId)
                .maybeSingle();

              await supabase.from("admin_notifications").insert({
                type: "bag_pass_purchase",
                priority: "normal",
                title: `Compra de Pase - ${dbTier.toUpperCase()}`,
                message: `${profile?.full_name || profile?.email || userId} compró 1 pase ${dbTier} (Stripe)`,
                metadata: {
                  user_id: userId,
                  email: profile?.email,
                  pass_tier: dbTier,
                  quantity: 1,
                  total_price: price,
                  payment_method: "stripe",
                  stripe_session_id: session.id,
                  bag_pass_id: newPass?.id,
                },
              });
            }

            // RESERVA AUTOMATICA: si la compra incluyo bagId, crear reserva
            // vinculando el pase recien creado al bolso elegido.
            const bagId = (session.metadata as any)?.bag_id;
            let passReservationCreated = false;
            // "Proximo bolso": si la socia aun tiene otro bolso, la reserva queda EN COLA (sale al confirmar la
            // devolucion del actual). Si ya no esta en la ventana de 7 dias, el pase queda disponible sin reserva.
            const nextBagState = bagId && insertedPass?.id ? await getNextBagState(supabase, userId) : null;
            const skipForQueue = !!nextBagState && nextBagState.hasBagInHand && !nextBagState.canQueue;
            if (skipForQueue) {
              console.warn("[v0] [bag_pass_webhook] bolso en curso fuera de ventana: pase queda disponible sin reserva", {
                session_id: session.id,
                user_id: userId,
                reason: nextBagState?.reason,
              });
            }
            if (bagId && insertedPass?.id && !insertedPass.used_for_reservation_id && !skipForQueue) {
              try {
                const startDate = new Date();
                const endDate = new Date();
                endDate.setDate(endDate.getDate() + 7); // 1 pase = 1 semana

                const { data: reservationId, error: rpcError } = await supabase.rpc(
                  "create_reservation_atomic",
                  {
                    p_user_id: userId,
                    p_bag_id: bagId,
                    p_pass_id: insertedPass.id,
                    p_start_date: startDate.toISOString(),
                    p_end_date: endDate.toISOString(),
                    p_membership_type: "petite",
                    p_rental_days: 7,
                    p_status: nextBagState?.hasBagInHand ? "queued" : "confirmed",
                  }
                );

                if (rpcError) {
                  // PASS_NOT_AVAILABLE = ya se uso (webhook reenviado) → idempotente, NO-OP
                  if (rpcError.message?.includes("PASS_NOT_AVAILABLE")) {
                    console.log("[v0] [bag_pass_webhook] reserva ya creada previamente (NO-OP)", {
                      session_id: session.id,
                      pass_id: insertedPass.id,
                    });
                  } else {
                    console.error("[v0] [bag_pass_webhook] RPC reserva FAILED", {
                      session_id: session.id,
                      bag_id: bagId,
                      pass_id: insertedPass.id,
                      error: rpcError.message,
                    });
                  }
                } else {
                  passReservationCreated = true;
                  if (nextBagState?.hasBagInHand) await sendNextBagQueuedEmail(supabase, { userId, bagId });
                  console.log("[v0] [bag_pass_webhook] reserva auto creada OK", {
                    session_id: session.id,
                    reservation_id: reservationId,
                    bag_id: bagId,
                    pass_id: insertedPass.id,
                  });
                }
              } catch (resvErr: any) {
                console.error("[v0] [bag_pass_webhook] reserva auto exception (continua, webhook 200)", {
                  session_id: session.id,
                  error: resvErr?.message,
                });
              }
            }

            // --- MODO COLECCIONA con pases ---
            // 1) Si la socia eligio Colecciona en el catalogo, se registra ahora que la reserva existe.
            // 2) Todo pase pagado con dinero suma al Colecciona activo (incluido el de este bolso).
            // Un fallo aqui no debe tumbar el webhook (el pase y la reserva ya estan hechos): se avisa al admin.
            try {
              const chosenMode = (session.metadata as any)?.ownership_mode;
              if (passReservationCreated && bagId && chosenMode === "collect" && !nextBagState?.hasBagInHand) {
                const registered = await registerOwnershipMode(supabase, userId, bagId, "collect");
                if (!registered.ok) {
                  throw new Error(`No se pudo activar Colecciona (${registered.code || registered.status}): ${registered.message}`);
                }
              }
              const passCredit = await creditPassPurchase(supabase, {
                userId,
                sessionId: session.id,
                amountPaidCents: session.amount_total || 0,
              });
              if (passCredit.credited) {
                console.log("[v0] [bag_pass_webhook] crédito Colecciona por pase", {
                  session_id: session.id,
                  added: passCredit.added,
                  accumulated: passCredit.accumulated,
                });
              }
            } catch (ownershipErr: any) {
              console.error("[v0] [bag_pass_webhook] Colecciona (pase) falló:", ownershipErr?.message);
              await supabase.from("admin_notifications").insert({
                type: "colecciona_pass_error",
                priority: "high",
                title: "Colecciona: no se pudo registrar el modo o el crédito de un pase",
                message: `Sesión ${session.id} (usuario ${userId}): ${ownershipErr?.message}. Revisa y corrige a mano.`,
                metadata: { stripe_session_id: session.id, user_id: userId, bag_id: bagId },
              });
            }
          } else {
            console.error("[v0] [bag_pass_webhook] missing user_id in session metadata", {
              session_id: session.id,
            });
          }

          break;
        }

        if (
          session.mode !== "subscription" ||
          session.payment_status !== "paid" ||
          !session.subscription
        ) {
          break;
        }

        const subscription = await stripe.subscriptions.retrieve(
          session.subscription as string
        );

        // gift_card_id puede estar en subscription.metadata o en session.metadata
        const giftCardId =
          subscription.metadata?.gift_card_id ||
          session.metadata?.gift_card_id;

        // user_id puede estar en subscription.metadata o en session.metadata
        let userId: string | undefined =
          subscription.metadata?.user_id ||
          session.metadata?.user_id;
        const membershipType =
          subscription.metadata?.membership_type ||
          session.metadata?.membership_type ||
          "essentiel";

        if (!userId) {
          console.error("❌ Missing user_id in subscription/session metadata — fallback to customer metadata");
          const customerId = session.customer as string;
          const customer = await stripe.customers.retrieve(customerId);
          if (customer.deleted) { break; }
          const supabaseUserId = (customer as Stripe.Customer).metadata?.supabase_user_id;
          if (!supabaseUserId) { break; }
          userId = supabaseUserId;
        }

        // Derivar billing_cycle desde metadatos o desde el precio de Stripe
        const billingCycle: string =
          subscription.metadata?.billing_cycle ||
          session.metadata?.billing_cycle ||
          (membershipType === "petite" ? "weekly" : "monthly");

        // Guardar stripe_customer_id en profiles (dato basico, no estado de negocio)
        const customerId = session.customer as string;
        await supabase
          .from("profiles")
          .update({
            stripe_customer_id: customerId,
            updated_at: now,
          })
          .eq("id", userId);

        // Crear/actualizar user_memberships (FUENTE DE VERDAD para estado de membresia)
        const startDate = new Date(safeTimestamp(getSubscriptionPeriodStart(subscription)));
        // Siempre usar current_period_end real de Stripe. Petite es mensual en Stripe
        // aunque maneje pases semanales internamente.
        const endDate = new Date(safeTimestamp(getSubscriptionPeriodEnd(subscription)));

        // REGLA DE ORO: Identity → SEPA → Active.
        // NO marcar "active" aqui aunque Stripe diga subscription.status="active".
        // El estado correcto tras pago es "paid_pending_verification".
        // resume-onboarding promueve a "active" solo cuando Identity + SEPA estan OK.
        await supabase
          .from("user_memberships")
          .upsert(
            {
              user_id: userId,
              stripe_customer_id: customerId,
              stripe_subscription_id: subscription.id,
              membership_type: membershipType,
              billing_cycle: billingCycle,
              status: "paid_pending_verification",
              start_date: startDate.toISOString(),
              end_date: endDate.toISOString(),
              // Una recontratacion reutiliza la fila: limpiar el rastro de la
              // suscripcion anterior (cancelacion programada, periodo y reservas).
              cancel_at_period_end: false,
              canceled_at: null,
              current_period_end: endDate.toISOString(),
              can_make_reservations: false,
              failed_payment_count: 0,
              dunning_status: null,
              updated_at: now,
            },
            { onConflict: "user_id" }
          );

        // Consumir gift card si habia una aplicada.
        // FUENTE DE VERDAD: membership_intents.gift_card_applied_cents
        // (calculado en create-intent cuando el usuario pulsó Pagar).
        // Si gift_card_id no vino en los metadatos de Stripe (flujo mixto),
        // lo buscamos en el intent de BD como fallback.
        let resolvedGiftCardId = giftCardId;
        let resolvedIntentId: string | null = null;

        const { data: activeIntent } = await supabase
          .from("membership_intents")
          .select("id, gift_card_code, gift_card_applied_cents")
          .eq("user_id", userId)
          .gt("gift_card_applied_cents", 0)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        resolvedIntentId = activeIntent?.id || null;

        // Si el webhook no trajo gift_card_id en metadata, buscar en BD por código
        if (!resolvedGiftCardId && activeIntent?.gift_card_code) {
          const { data: cardByCode } = await supabase
            .from("gift_cards")
            .select("id")
            .ilike("code", activeIntent.gift_card_code)
            .limit(1)
            .maybeSingle();
          resolvedGiftCardId = cardByCode?.id || null;
        }

        if (resolvedGiftCardId && (activeIntent?.gift_card_applied_cents ?? 0) > 0) {
          const giftCardConsumedCents = activeIntent!.gift_card_applied_cents;
          const { error: consumeError } = await supabase.rpc("consume_gift_card_atomic", {
            p_gift_card_id: resolvedGiftCardId,
            p_amount: giftCardConsumedCents,  // EN CENTAVOS
            p_user_id: userId,
            p_reference_id: session.id,
            p_reference_type: "membership",
          });

          if (!consumeError && resolvedIntentId) {
            // Marcar el intent con gift_card_consumed_at para trazabilidad
            await supabase
              .from("membership_intents")
              .update({
                gift_card_consumed_at: now,
                updated_at: now,
              })
              .eq("id", resolvedIntentId);
          }

          if (consumeError) {
            console.error("[WEBHOOK] consume_gift_card_atomic failed:", consumeError.message);
          }
        }

        // Marcar el intent como paid_pending_verification
        // para que identity/create-session pueda encontrarlo
        // Si no existe intent previo, crear uno ahora
        const { data: existingIntent } = await supabase
          .from("membership_intents")
          .select("id")
          .eq("user_id", userId)
          .in("status", ["initiated", "pending_payment", "pending", "created"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingIntent?.id) {
          await supabase
            .from("membership_intents")
            .update({
              status: "paid_pending_verification",
              stripe_subscription_id: subscription.id,
              paid_at: now,
              updated_at: now,
            })
            .eq("id", existingIntent.id);
        } else {
          // Crear intent si no existía — incluir todos los campos NOT NULL
          await supabase.from("membership_intents").insert({
            user_id: userId,
            membership_type: membershipType,
            billing_cycle: "monthly",
            amount_cents: 0,
            original_amount_cents: 0,
            status: "paid_pending_verification",
            stripe_subscription_id: subscription.id,
            initiated_at: now,
            paid_at: now,
            created_at: now,
            updated_at: now,
          });
        }

        // Recontratacion con identidad y SEPA ya hechos: no llegara otro evento
        // de identidad, asi que se promueve aqui con el orquestador existente
        // (unica fuente de reglas). Si falta identidad o SEPA se mantiene
        // "paid_pending_verification" y resume-onboarding sigue siendo el camino.
        try {
          const stripeActive =
            subscription.status === "active" || subscription.status === "trialing";

          if (stripeActive) {
            const hasIdentity = await isIdentityVerified(supabase, userId);
            const { data: sepaProfile } = await supabase
              .from("profiles")
              .select("sepa_payment_method_id")
              .eq("id", userId)
              .maybeSingle();
            const hasSepa = !!sepaProfile?.sepa_payment_method_id;

            console.log("[WEBHOOK] checkout.session.completed: pre-check promocion", {
              userId,
              stripe_active: stripeActive,
              identity_verified: hasIdentity,
              sepa_mandate: hasSepa,
            });

            if (hasIdentity && hasSepa) {
              const synced = await syncMembershipFromStripe(subscription);
              if (!synced.success) {
                console.error("[WEBHOOK] syncMembershipFromStripe failed:", synced.error);
              }
            }
          }
        } catch (syncErr: any) {
          console.error("[WEBHOOK] promocion tras checkout fallo:", syncErr?.message);
        }

        // El correo "Tu membresía está activa" (y el aviso al admin) ya NO sale aquí:
        // antes se mandaba en cuanto se cobraba, aunque faltara verificar la identidad.
        // Ahora lo envía el orquestador cuando la membresía pasa de verdad a 'active'
        // (lib/membership-activated-email.tsx).

        console.log("✅ Membership ACTIVATED:", userId);
        break;
      }

      // Pagos con confirmación diferida (algunos métodos de pago a plazos/transferencia):
      // la compra Colecciona se cierra cuando Stripe confirma el cobro.
      case "checkout.session.async_payment_succeeded": {
        const asyncSession = event.data.object as Stripe.Checkout.Session;
        if (asyncSession.mode === "payment" && asyncSession.metadata?.type === "colecciona_purchase") {
          await closeColeccionaSaleFromSession(asyncSession);
        }
        break;
      }

      /**
       * ============================================================
       * 2️⃣ RENOVACIÓN EXITOSA — NO CREA, SOLO ACTUALIZA
       * ============================================================
       */
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        const invoiceSubscriptionId = getInvoiceSubscriptionId(invoice);

        // ============================================================
        // MODO COLECCIONA — Acumular credito hacia la compra del bolso
        // ============================================================
        // Se ejecuta SIEMPRE que haya pago exitoso (incluida 1a cuota).
        // No bloquea ni interfiere con el flujo de renovacion de abajo.
        try {
          if (invoiceSubscriptionId && invoice.amount_paid && invoice.amount_paid > 0) {
            const subId = invoiceSubscriptionId;

            const { data: mem } = await supabase
              .from("user_memberships")
              .select("user_id")
              .eq("stripe_subscription_id", subId)
              .single();

            if (mem?.user_id) {
              // Buscar ownership_progress activo en modo collect (solo uno por user)
              const { data: progress } = await supabase
                .from("ownership_progress")
                .select("id, purchase_price, bag_id")
                .eq("user_id", mem.user_id)
                .eq("mode", "collect")
                .eq("status", "active")
                .order("started_at", { ascending: false })
                .limit(1)
                .maybeSingle();

              if (progress?.id && progress.purchase_price != null && invoice.id) {
                // Libro por factura: se inserta PRIMERO. Si la factura ya estaba
                // (evento repetido o ya contada en otro progreso), no se suma nada.
                const [entry] = await insertLedgerEntries(supabase, [
                  {
                    ownership_progress_id: progress.id,
                    user_id: mem.user_id,
                    stripe_invoice_id: invoice.id,
                    amount_cents: invoice.amount_paid,
                    source: "collect_invoice",
                  },
                ]);

                if (entry) {
                  try {
                    const result = await addCreditToProgress(
                      supabase,
                      progress.id,
                      invoice.amount_paid / 100,
                      Number(progress.purchase_price),
                    );
                    console.log("[v0] ownership_progress credit:", {
                      user_id: mem.user_id,
                      bag_id: progress.bag_id,
                      invoice_id: invoice.id,
                      added: invoice.amount_paid / 100,
                      total: result.accumulated,
                      ready_to_finalize: result.reachedPrice,
                    });
                    // Nunca se marca completed aqui: solo el cierre de la venta (ownership-sale-close).
                    if (result.reachedPrice) {
                      await notifyReadyToFinalize(supabase, mem.user_id, progress.bag_id);
                    }
                  } catch (creditErr) {
                    // Sin crédito sumado no debe quedar la factura reservada en el libro.
                    await deleteLedgerEntry(supabase, invoice.id);
                    throw creditErr;
                  }
                } else {
                  console.log("[v0] ownership_progress credit omitido (factura ya registrada):", invoice.id);
                }
              }
            }
          }
        } catch (err) {
          // Nunca bloquear el webhook por la acumulación. Solo log.
          console.error("[v0] ownership_progress accumulation error:", err);
        }
        // ============================================================
        // FIN MODO COLECCIONA
        // ============================================================

        if (
          invoice.billing_reason === "subscription_create" ||
          !invoiceSubscriptionId
        ) {
          break;
        }

        const subscriptionId = invoiceSubscriptionId as string;

        // 🔒 Resolver user_id desde DB (NO desde metadata)
        const { data: membership } = await supabase
          .from("user_memberships")
          .select("user_id, billing_cycle, membership_type, status")
          .eq("stripe_subscription_id", subscriptionId)
          .single();

        if (!membership?.user_id) {
          console.error("❌ Membership not found for renewal");
          break;
        }

        // RECUPERACION DE MOROSIDAD: si la membresia estaba en past_due/unpaid
        // (ya habia superado onboarding en su momento) y ahora llega un pago
        // exitoso, se reactiva a "active". Esto NO viola la REGLA DE ORO de
        // no promover a "active" desde Stripe durante el onboarding inicial:
        // past_due/unpaid solo ocurre DESPUES de haber estado activa, nunca
        // durante paid_pending_verification/pending_sepa/initiated.
        const isRecoveringFromDelinquency =
          membership.status === "past_due" || membership.status === "unpaid";

        const subscription = await stripe.subscriptions.retrieve(
          subscriptionId
        );

        // Recalcular end_date según billing_cycle guardado
        const renewalBillingCycle: string =
          subscription.metadata?.billing_cycle ||
          membership?.billing_cycle ||
          (membership?.membership_type === "petite" ? "weekly" : "monthly");

        const renewalStart = new Date(safeTimestamp(getSubscriptionPeriodStart(subscription)));
        const renewalEnd =
          renewalBillingCycle === "weekly"
            ? new Date(renewalStart.getTime() + 7 * 24 * 60 * 60 * 1000)
            : new Date(safeTimestamp(getSubscriptionPeriodEnd(subscription)));

        // REGLA DE ORO: NO promover a "active" desde aqui EXCEPTO recuperacion
        // de morosidad (ver isRecoveringFromDelinquency arriba). Para cualquier
        // otro estado (paused, cancelling, cancelled, pending_*, initiated) se
        // respeta el estado actual: el status "active" inicial SOLO se otorga
        // en resume-onboarding, membership/activate u orchestrator.
        const renewalUpdatePayload: Record<string, unknown> = {
          billing_cycle: renewalBillingCycle,
          start_date: renewalStart.toISOString(),
          end_date: renewalEnd.toISOString(),
          failed_payment_count: 0,
          dunning_status: null,
          past_due_since: null,
          suspended_at: null,
          updated_at: now,
        };
        if (isRecoveringFromDelinquency) {
          renewalUpdatePayload.status = "active";
          renewalUpdatePayload.can_make_reservations = true;
        }

        await supabase
          .from("user_memberships")
          .update(renewalUpdatePayload)
          .eq("stripe_subscription_id", subscriptionId);

        if (isRecoveringFromDelinquency) {
          console.log("✅ Membership RECOVERED from delinquency to active:", membership.user_id);
        }

        // Sincronizar la reserva activa del bolso actual con el nuevo periodo.
        // Sin esto, reservations.end_date queda con la fecha del ciclo anterior
        // y el cron auto-update-reservation-status la marca como "overdue"
        // (devolucion vencida) aunque la socia ya pago la renovacion y sigue
        // con el mismo bolso. Tambien revierte una reserva que ya hubiera
        // caido en overdue por este mismo motivo antes de que llegara el pago.
        await supabase
          .from("reservations")
          .update({
            status: "active",
            end_date: renewalEnd.toISOString(),
            updated_at: now,
          })
          .eq("user_id", membership.user_id)
          .in("status", ["active", "overdue"])
          .or("is_admin_rent.is.null,is_admin_rent.eq.false");

        // payment_history no tiene UNIQUE en stripe_invoice_id (el upsert con
        // onConflict fallaba en silencio) y amount es integer: se guarda en centimos.
        // Es solo historial: un fallo aqui no debe romper la renovacion.
        try {
          const { data: existingPayment } = await supabase
            .from("payment_history")
            .select("id")
            .eq("stripe_invoice_id", invoice.id)
            .maybeSingle();

          if (!existingPayment) {
            const { error: paymentHistoryError } = await supabase.from("payment_history").insert({
              user_id: membership.user_id,
              stripe_invoice_id: invoice.id,
              amount: invoice.amount_paid || 0,
              currency: invoice.currency,
              status: "paid",
              description: invoice.number ? `Factura ${invoice.number}` : "Renovacion de membresia",
              payment_date: now,
              created_at: now,
            });
            if (paymentHistoryError) {
              console.warn("[WEBHOOK] No se pudo guardar payment_history (no bloquea):", paymentHistoryError.message);
            }
          }
        } catch (paymentHistoryErr) {
          console.warn("[WEBHOOK] payment_history fallo (no bloquea):", paymentHistoryErr);
        }

        // EMAIL AL USUARIO: Renovación confirmada
        const { data: renewProfile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", membership.user_id)
          .single();

        if (renewProfile?.email) {
          const amount = invoice.amount_paid ? (invoice.amount_paid / 100).toFixed(2) : "—";
          const invoiceNumber = invoice.number || "";
          const emailService = EmailServiceProduction.getInstance();
          // Plantilla de Erika (lib/service-emails/payment-family.ts). Fecha de la proxima renovacion = fin del periodo.
          const periodEnd = invoice.lines?.data?.[0]?.period?.end;
          const renewedEmail = buildMembershipRenewedEmail({
            fullName: renewProfile.full_name,
            membershipType: membership.membership_type,
            amount,
            nextRenewalDate: periodEnd
              ? new Date(periodEnd * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })
              : "—",
          });
          await emailService.sendWithResend({
            to: renewProfile.email,
            subject: renewedEmail.subject,
            html: renewedEmail.html,
          })
            .then((sent) =>
              logEmail({
                recipientEmail: renewProfile.email,
                recipientName: renewProfile.full_name || null,
                subject: "Renovación confirmada — Semzo Privé",
                emailType: "membership_renewed",
                status: sent ? "sent" : "failed",
                metadata: { invoiceNumber },
              }),
            )
            .catch((err) => console.error("[stripe-webhook] Error enviando email de renovación:", err));
        }

        // AVISO ADMIN: renovación cobrada
        if (renewProfile?.email) {
          await adminNotifications
            .notifyMembershipRenewed({
              userName: renewProfile.full_name || renewProfile.email,
              userEmail: renewProfile.email,
              membershipType: membership.membership_type || "—",
              amount: invoice.amount_paid ? invoice.amount_paid / 100 : 0,
              invoiceNumber: invoice.number || undefined,
            })
            .catch((err) => console.error("[stripe-webhook] Error notificando renovación al admin:", err));
        }

        console.log("✅ Membership RENEWED:", membership.user_id);
        break;
      }

      /**
       * ============================================================
       * 3️⃣ CAMBIO DE ESTADO / CANCELACIÓN
       * ============================================================
       */
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;

        const { data: membership } = await supabase
          .from("user_memberships")
          .select("user_id, status, past_due_since")
          .eq("stripe_subscription_id", subscription.id)
          .single();

        if (!membership?.user_id) break;

        // REGLA DE ORO: NUNCA promover a "active" desde un webhook durante el
        // ONBOARDING. Stripe puede mandar subscription.status="active" inmediatamente
        // tras el primer pago, antes de que el usuario haya completado Identity/SEPA.
        // Si propagamos ese status ahi, sobrescribimos "paid_pending_verification" y
        // se rompe el flujo.
        //
        // EXCEPCION ACOTADA — recuperacion de morosidad: si la membresia YA estaba
        // "active" en algun momento y cayo a past_due/unpaid por un pago fallido,
        // y Stripe ahora confirma status="active" (pago regularizado), SI se propaga.
        // Esto nunca puede colisionar con el caso de onboarding porque past_due/unpaid
        // solo ocurre despues de haber estado activa.
        //
        // Para cualquier otro caso, solo propagamos estados de degradacion / cancelacion
        // reales via mapStripeStatusToInternal (vocabulario interno unificado).
        const stripeStatus = subscription.status;
        const wasRecoveringFromDelinquency =
          stripeStatus === "active" &&
          (membership.status === "past_due" || membership.status === "unpaid");
        const internalStatus = wasRecoveringFromDelinquency
          ? "active"
          : mapStripeStatusToInternal(stripeStatus);

        // SIEMPRE persistir las banderas de cancelacion de Stripe (espejo).
        // No son fuente de verdad para eligibilidad, pero si para auditoria
        // y para que admin vea exactamente que dice Stripe sin tener que ir
        // al dashboard.
        const stripeCancelAtPeriodEnd = subscription.cancel_at_period_end === true;
        const stripeCanceledAt = subscription.canceled_at
          ? new Date(subscription.canceled_at * 1000).toISOString()
          : null;
        const stripeCurrentPeriodEndEpoch = getSubscriptionPeriodEnd(subscription);
        const stripeCurrentPeriodEnd = stripeCurrentPeriodEndEpoch
          ? new Date(stripeCurrentPeriodEndEpoch * 1000).toISOString()
          : null;

        const updatePayload: Record<string, unknown> = {
          membership_type:
            subscription.metadata?.membership_type || "petite",
          cancel_at_period_end: stripeCancelAtPeriodEnd,
          canceled_at: stripeCanceledAt,
          current_period_end: stripeCurrentPeriodEnd,
          updated_at: now,
        };

        // Solo propagar status si es un estado de degradacion legitimo,
        // o si es la excepcion acotada de recuperacion de morosidad.
        // active de Stripe fuera de esos casos -> internalStatus=null -> no se
        // sobrescribe el local (protege el flujo de onboarding).
        if (internalStatus) {
          updatePayload.status = internalStatus;
          // Si Stripe dice canceled, expired o past_due (moroso), retiramos el
          // permiso de crear nuevas reservas. can_make_reservations=false es
          // DEFENSA EN PROFUNDIDAD: canCreateReservations() ya bloquea por
          // status (hard block), pero si algun codigo futuro/legacy consulta
          // solo el flag sin pasar por esa funcion, debe reflejar la realidad.
          // El acceso (end_date) se mantiene segun current_period_end para
          // no cortar de golpe.
          if (
            internalStatus === "cancelled" ||
            internalStatus === "expired" ||
            internalStatus === "past_due"
          ) {
            updatePayload.can_make_reservations = false;
          }
          // Inicio del impago (para el periodo de gracia y los avisos). Solo la primera vez.
          if (internalStatus === "past_due" && !(membership as any).past_due_since) {
            updatePayload.past_due_since = now;
          }
          // Recuperacion de morosidad: limpiar contadores de dunning y
          // restaurar el permiso de reservar. IMPORTANTE: tambien hay que
          // sincronizar end_date con current_period_end aqui, porque
          // canCreateReservations() valida contra end_date (no contra
          // current_period_end). Si no se sincroniza, la socia queda con
          // status=active pero bloqueada por una end_date vieja.
          if (wasRecoveringFromDelinquency) {
            updatePayload.failed_payment_count = 0;
            updatePayload.dunning_status = null;
            updatePayload.past_due_since = null;
            updatePayload.suspended_at = null;
            updatePayload.can_make_reservations = true;
            if (stripeCurrentPeriodEnd) {
              updatePayload.end_date = stripeCurrentPeriodEnd;
            }
          }
        }

        await supabase
          .from("user_memberships")
          .update(updatePayload)
          .eq("stripe_subscription_id", subscription.id);

        console.log("ℹ️ Subscription updated:", {
          user_id: membership.user_id,
          stripe_status: stripeStatus,
          internal_status_applied: internalStatus,
          cancel_at_period_end: stripeCancelAtPeriodEnd,
          local_status_kept: !internalStatus ? membership.status : null,
        });

        // ============================================================
        // EMAIL DE CANCELACION
        // Disparar SOLO si:
        // - El evento es customer.subscription.deleted (cancelacion efectiva), O
        // - cancel_at_period_end paso de false a true (cancelacion programada)
        // Evitamos envios duplicados consultando user_memberships.cancel_at_period_end previo.
        // ============================================================
        try {
          const isHardCancel = event.type === "customer.subscription.deleted";
          const isScheduledCancel =
            event.type === "customer.subscription.updated" && stripeCancelAtPeriodEnd === true;

          if (isHardCancel || isScheduledCancel) {
            // Verificar idempotencia: solo enviar si no se ha enviado ya para esta cancelacion
            const { data: memData } = await supabase
              .from("user_memberships")
              .select("membership_type, cancellation_email_sent_at")
              .eq("stripe_subscription_id", subscription.id)
              .single();

            if (memData && !memData.cancellation_email_sent_at) {
              const { data: profile } = await supabase
                .from("profiles")
                .select("email, full_name, first_name, last_name")
                .eq("id", membership.user_id)
                .single();

              if (profile?.email) {
                const userName =
                  profile.full_name ||
                  `${profile.first_name || ""} ${profile.last_name || ""}`.trim() ||
                  "Cliente";

                const endDate = stripeCurrentPeriodEnd
                  ? new Date(stripeCurrentPeriodEnd).toLocaleDateString("es-ES", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "fin del periodo actual";

                // Mismo mapeo de etiquetas legibles que el resto de la app
                // (ver app/api/membership/activate/orchestrator.ts) para
                // que {{tier}} en el email de cancelacion no muestre el
                // slug interno (ej. "essentiel") sino el nombre de marca.
                const tierLabels: Record<string, string> = {
                  petite: "Petite",
                  essentiel: "L'Essentiel",
                  signature: "Signature",
                  prive: "Privé",
                };
                const tier =
                  tierLabels[memData.membership_type || ""] ||
                  memData.membership_type ||
                  "membresia";

                const emailService = EmailServiceProduction.getInstance();
                await emailService
                  .sendMembershipCancelledEmail({
                    userName,
                    userEmail: profile.email,
                    membershipType: tier,
                    endDate,
                  })
                  .catch((err) =>
                    console.error("[v0] Error enviando email cancelacion:", err),
                  );

                // Marcar enviado para idempotencia
                await supabase
                  .from("user_memberships")
                  .update({ cancellation_email_sent_at: now })
                  .eq("stripe_subscription_id", subscription.id);

                console.log("[v0] Email de cancelacion enviado a:", profile.email);
              }
            }
          }
        } catch (err) {
          console.error("[v0] Error en bloque email cancelacion:", err);
        }

        // Cancelacion efectiva: el credito acumulado en modo Colecciona se pierde.
        if (event.type === "customer.subscription.deleted") {
          try {
            const { error: lostCreditError } = await supabase
              .from("ownership_progress")
              .update({ status: "cancelled", updated_at: now })
              .eq("user_id", membership.user_id)
              .eq("mode", "collect")
              .eq("status", "active");
            if (lostCreditError) {
              console.error("[v0] Error anulando credito Colecciona al cancelar:", lostCreditError);
            }
            // El credito es saldo de la socia: con la baja se pierde, tambien el de intentos ya cancelados.
            await forfeitUserCredit(supabase, membership.user_id);
          } catch (err) {
            console.error("[v0] Error en bloque perdida de credito:", err);
          }

          // Klaviyo: evento "Membership Cancelled" (best-effort)
          await klaviyoTrackForUser(supabase, membership.user_id, {
            metric: "Membership Cancelled",
            properties: { subscription_id: subscription.id },
            uniqueId: `membership_cancelled:${subscription.id}`,
            profile: { properties: { membership_status: "cancelled" } },
          });
        }
        break;
      }

      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;

        // --- CARGO SEPA POR NO DEVOLUCION confirmado por el banco ---
        // Es cuando se avisa a la socia (antes, con el cobro aun "processing", seria prematuro: puede fallar).
        if (pi.metadata?.reason === "non_return_sepa_mandate" && pi.metadata?.reservation_id) {
          const sepaReservationId = pi.metadata.reservation_id;
          const { data: sepaRes } = await supabase
            .from("reservations")
            .select("id, sepa_execution_email_sent_at, bags(name, brand)")
            .eq("id", sepaReservationId)
            .maybeSingle();
          if (sepaRes && !sepaRes.sepa_execution_email_sent_at) {
            const { data: sepaProfile } = await supabase
              .from("profiles")
              .select("email, full_name, first_name, last_name")
              .eq("id", pi.metadata?.user_id || "")
              .maybeSingle();
            if (sepaProfile?.email) {
              const sepaBag = (sepaRes as any).bags;
              const { sendSepaExecutionEmail } = await import("@/lib/emails/send-sepa-execution-email");
              const sent = await sendSepaExecutionEmail({
                to: sepaProfile.email,
                customerName:
                  sepaProfile.full_name ||
                  `${sepaProfile.first_name || ""} ${sepaProfile.last_name || ""}`.trim() ||
                  "Cliente",
                bagName: sepaBag ? `${sepaBag.brand} ${sepaBag.name}`.trim() : "tu bolso",
                amountCharged: pi.amount / 100,
                reservationId: sepaReservationId,
                paymentIntentId: pi.id,
              });
              if (sent.success) {
                await supabase
                  .from("reservations")
                  .update({ sepa_execution_email_sent_at: now })
                  .eq("id", sepaReservationId);
              }
            }
          }
        }

        // --- GIFT CARD PURCHASE ---
        if (pi.metadata?.type === "gift_card") {
          const purchaserId = pi.metadata?.user_id;

          // Buscar la gift card por stripe_payment_intent_id (forma más precisa)
          // o por purchased_by + status + amount como fallback
          let giftCard = null;
          
          // Primero buscar por payment_intent_id (método preferido)
          const { data: giftCardByPI } = await supabase
            .from("gift_cards")
            .select("id, code, amount, personal_message, recipient_email, recipient_name, expires_at")
            .eq("stripe_payment_intent_id", pi.id)
            .eq("status", "pending")
            .maybeSingle();
          
          if (giftCardByPI) {
            giftCard = giftCardByPI;
          } else {
            // Fallback: buscar por purchased_by + amount (para gift cards antiguas)
            const amountCents = pi.amount;
            const { data: giftCardByAmount } = await supabase
              .from("gift_cards")
              .select("id, code, amount, personal_message, recipient_email, recipient_name, expires_at")
              .eq("purchased_by", purchaserId)
              .eq("status", "pending")
              .eq("amount", amountCents)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            
            giftCard = giftCardByAmount;
          }

          if (giftCard) {
            // Activar la gift card (gift_cards no tiene columna activated_at; incluirla hacía fallar el update)
            const { error: activateGiftError } = await supabase
              .from("gift_cards")
              .update({
                status: "active",
                stripe_payment_intent_id: pi.id,
                updated_at: now,
              })
              .eq("id", giftCard.id);
            if (activateGiftError) {
              console.error("[stripe-webhook] Error activando gift card:", activateGiftError.message);
            }

            // Enviar email al destinatario (usar datos del gift card, no de metadata)
            const giftRecipientEmail = giftCard.recipient_email || pi.metadata?.recipient_email;
            const giftRecipientName = giftCard.recipient_name || pi.metadata?.recipient_name;

            // Quien regala (la socia que compro la tarjeta), para "X ha pensado en ti"
            const { data: purchaserProfile } = await supabase
              .from("profiles")
              .select("full_name, first_name, email")
              .eq("id", purchaserId || "")
              .maybeSingle();
            const purchaserName = purchaserProfile?.full_name || purchaserProfile?.first_name || null;

            // Sin destinatario: la tarjeta (con el mismo diseño) se envía a la compradora para que la guarde o la reenvíe
            const sendToPurchaser = !giftRecipientEmail;
            const finalRecipientEmail = giftRecipientEmail || purchaserProfile?.email || null;
            const finalRecipientName = sendToPurchaser ? purchaserName : giftRecipientName;

            if (finalRecipientEmail) {
              const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com";
              const amountEuros = (giftCard.amount / 100).toFixed(0);
              const emailService = EmailServiceProduction.getInstance();

              // Plantilla de Erika (lib/service-emails/gift-card-recipient.ts)
              const giftEmail = buildGiftCardRecipientEmail({
                recipientName: finalRecipientName,
                purchaserName: sendToPurchaser ? null : purchaserName,
                amountEuros,
                code: giftCard.code,
                personalMessage: giftCard.personal_message,
                expiresAt: (giftCard as any).expires_at,
                redeemUrl: `${siteUrl}/membresias`,
              });
              const giftSubject = sendToPurchaser
                ? `Tu Gift Card de ${amountEuros}€ está lista · SEMZO PRIVÉ`
                : giftEmail.subject;

              await emailService.sendWithResend({
                to: finalRecipientEmail,
                subject: giftSubject,
                html: giftEmail.html,
              })
                .then((sent) =>
                  logEmail({
                    recipientEmail: finalRecipientEmail,
                    recipientName: finalRecipientName || null,
                    subject: giftSubject,
                    emailType: sendToPurchaser ? "gift_card_purchaser" : "gift_card_recipient",
                    status: sent ? "sent" : "failed",
                    metadata: { code: giftCard.code },
                  }),
                )
                .catch((err) => console.error("[stripe-webhook] Error enviando email de gift card:", err));
            }

            // Notificar al admin
            const adminEmailService = EmailServiceProduction.getInstance();
            const amountEurosAdmin = (giftCard.amount / 100).toFixed(0);
            await adminEmailService
              .sendWithResend({
                to: "mailbox@semzoprive.com",
                subject: `[Admin] Nueva Gift Card vendida - ${amountEurosAdmin}€`,
                html: await render(
                  <AdminNotificationEmail
                    title="Nueva Gift Card vendida"
                    rows={[
                      { label: "Codigo", value: giftCard.code },
                      { label: "Monto", value: `${amountEurosAdmin}€` },
                      { label: "Destinatario", value: `${finalRecipientName || "N/A"} (${finalRecipientEmail || "N/A"})` },
                      { label: "Fecha", value: new Date().toLocaleString("es-ES") },
                    ]}
                  />,
                ),
              })
              .then((sent) =>
                logEmail({
                  recipientEmail: "mailbox@semzoprive.com",
                  recipientName: "Admin",
                  subject: `[Admin] Nueva Gift Card vendida - ${amountEurosAdmin}€`,
                  emailType: "admin_gift_card_sold",
                  status: sent ? "sent" : "failed",
                  metadata: { code: giftCard.code },
                }),
              )
              .catch((err) => console.error("[stripe-webhook] Error notificando gift card al admin:", err));

          }
          break;
        }

        // --- REGULAR PAYMENT --- (no escribir estado en profiles)
        break;
      }

      case "payment_intent.processing": {
        // Estado de pago se refleja en user_memberships, no en profiles
        const piProcessing = event.data.object as Stripe.PaymentIntent;

        // Gift card pagada con SEPA: el cobro tarda dias, avisar al admin al iniciarse
        if (piProcessing.metadata?.type === "gift_card") {
          const { data: pendingGiftCard } = await supabase
            .from("gift_cards")
            .select("code, amount, recipient_name, recipient_email")
            .eq("stripe_payment_intent_id", piProcessing.id)
            .maybeSingle();

          const amountEurosPending = (piProcessing.amount / 100).toFixed(0);
          const subjectPending = `[Admin] Gift Card en proceso de cobro (SEPA) - ${amountEurosPending}€`;

          await EmailServiceProduction.getInstance()
            .sendWithResend({
              to: "mailbox@semzoprive.com",
              subject: subjectPending,
              html: await render(
                <AdminNotificationEmail
                  title="Gift Card pendiente de cobro"
                  rows={[
                    { label: "Codigo", value: pendingGiftCard?.code || "N/A" },
                    { label: "Monto", value: `${amountEurosPending}€` },
                    {
                      label: "Destinatario",
                      value: `${pendingGiftCard?.recipient_name || piProcessing.metadata?.recipient_name || "N/A"} (${pendingGiftCard?.recipient_email || piProcessing.metadata?.recipient_email || "N/A"})`,
                    },
                    { label: "Estado", value: "Pago SEPA en proceso. La gift card se activara al confirmarse el cobro." },
                    { label: "Payment Intent", value: piProcessing.id },
                    { label: "Fecha", value: new Date().toLocaleString("es-ES") },
                  ]}
                />,
              ),
            })
            .then((sent) =>
              logEmail({
                recipientEmail: "mailbox@semzoprive.com",
                recipientName: "Admin",
                subject: subjectPending,
                emailType: "admin_gift_card_processing",
                status: sent ? "sent" : "failed",
                metadata: { payment_intent_id: piProcessing.id },
              }),
            )
            .catch((err) => console.error("[stripe-webhook] Error notificando gift card en proceso:", err));
        }
        break;
      }

      // identity.verification_session.* events are handled exclusively
      // by /api/webhooks/stripe-identity to avoid duplicate processing
      case "identity.verification_session.verified":
      case "identity.verification_session.requires_input":
      case "identity.verification_session.canceled":
      case "identity.verification_session.processing":
        console.log("ℹ️ Identity event delegated to stripe-identity webhook:", event.type);
        break;

      // Bloques duplicados de payment_intent eliminados (ya manejados arriba)

      /**
       * ============================================================
       * PAGO FALLIDO - Notificar al usuario
       * ============================================================
       */
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        const amountDue = invoice.amount_due ? (invoice.amount_due / 100).toFixed(2) : undefined;

        // Buscar membresia y usuario por stripe_customer_id
        const { data: failedMembership } = await supabase
          .from("user_memberships")
          .select("user_id, failed_payment_count, membership_type, dunning_status")
          .eq("stripe_customer_id", customerId)
          .single();

        if (failedMembership) {
          // Incrementar contador de pagos fallidos en user_memberships
          const failedCount = (failedMembership.failed_payment_count || 0) + 1;
          // Vocabulario unificado con el cron de seguimiento (send-dunning-emails):
          // e1_sent -> e2_sent -> e3_sent. Si ya está en curso una secuencia
          // (e1_sent/e2_sent/e3_sent), NO la reiniciamos con cada reintento
          // automático de Stripe: el cron es quien avanza los pasos por fecha.
          const isFirstFailure = !failedMembership.dunning_status;
          const newDunningStatus = isFirstFailure ? "e1_sent" : failedMembership.dunning_status;

          await supabase
            .from("user_memberships")
            .update({
              failed_payment_count: failedCount,
              dunning_status: newDunningStatus,
              ...(isFirstFailure ? { past_due_since: now } : {}),
              updated_at: now,
            })
            .eq("user_id", failedMembership.user_id);

          // Klaviyo (solo analitica): un evento por cada intento fallido de cobro.
          await klaviyoTrackForUser(supabase, failedMembership.user_id, {
            metric: "Payment Failed",
            uniqueId: `payment-failed:${invoice.id}:${failedCount}`,
            value: invoice.amount_due ? invoice.amount_due / 100 : undefined,
            properties: {
              membership_type: failedMembership.membership_type || null,
              attempt: failedCount,
              first_failure: isFirstFailure,
            },
          });

          // Obtener datos de contacto del perfil (solo lectura de datos basicos)
          const { data: profile } = await supabase
            .from("profiles")
            .select("email, full_name, first_name, last_name")
            .eq("id", failedMembership.user_id)
            .single();

          if (profile) {
            const customerName = profile.full_name || 
              `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || 
              "Cliente";

          // Enviar email de pago fallido (E1) SOLO en el primer fallo de este ciclo.
          // Los reintentos automáticos de Stripe no deben re-disparar el E1;
          // el seguimiento posterior (E2/E3) lo gestiona el cron de dunning.
          if (isFirstFailure) {
            const emailService = EmailServiceProduction.getInstance();
            await emailService.sendPaymentFailedEmail({
              userEmail: profile.email,
              userName: customerName,
              amount: amountDue,
              reason: invoice.last_finalization_error?.message || "Metodo de pago rechazado",
              membershipType: failedMembership.membership_type || undefined,
            });
          }

          // AVISO ADMIN: pago fallido (en cada intento, para visibilidad)
          await adminNotifications
            .notifyPaymentFailed({
              userName: customerName,
              userEmail: profile.email,
              membershipType: failedMembership.membership_type || "—",
              amount: invoice.amount_due ? invoice.amount_due / 100 : 0,
              attemptCount: failedCount,
            })
            .catch((err) => console.error("[stripe-webhook] Error notificando pago fallido al admin:", err));

          console.log(`[Stripe Webhook] Pago fallido para usuario ${failedMembership.user_id}, intento #${failedCount}, dunning_status=${newDunningStatus}`);
          }
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const pi = event.data.object as Stripe.PaymentIntent;
        const piUserId = pi.metadata?.user_id;

        // CASO ESPECIAL: cargo por no devolución de bolso (cron execute-sepa-charges).
        // El PaymentIntent de SEPA suele quedar "processing" varios días y solo falla
        // después (fondos insuficientes, mandato revocado, etc.). Si no distinguimos
        // este caso, el fallo se trataría como un impago de membresía genérico y se
        // perdería el rastro del bolso no cobrado.
        if (pi.metadata?.reason === "non_return_sepa_mandate" && pi.metadata?.reservation_id) {
          const reservationId = pi.metadata.reservation_id;
          const errorDetail = pi.last_payment_error?.message || "Cargo SEPA fallido (fondos insuficientes u otro rechazo del banco)";

          // El cobro NO se hizo: se quita la marca de "cobrado" (la creaba el cron al lanzar el cargo) y, si es la
          // primera vez, se avisa a la socia para que complete el pago a mano desde su panel.
          await supabase
            .from("reservations")
            .update({
              sepa_charge_failed_at: now,
              sepa_charge_error: errorDetail,
              sepa_charged_at: null,
            })
            .eq("id", reservationId);

          const { data: failedProfile } = await supabase
            .from("profiles")
            .select("email, full_name, first_name, last_name")
            .eq("id", pi.metadata?.user_id || "")
            .single();

          const { data: failedReservation } = await supabase
            .from("reservations")
            .select("bags(name, brand)")
            .eq("id", reservationId)
            .single();

          const failedCustomerName = failedProfile?.full_name ||
            `${failedProfile?.first_name || ""} ${failedProfile?.last_name || ""}`.trim() ||
            "Socia";
          const failedBag = (failedReservation as any)?.bags;

          const { data: failureFlag } = await supabase
            .from("reservations")
            .select("sepa_failure_email_sent_at")
            .eq("id", reservationId)
            .maybeSingle();
          if (failedProfile?.email && !failureFlag?.sepa_failure_email_sent_at) {
            const failedEmail = buildSepaChargeFailedEmail({
              fullName: failedCustomerName,
              bagName: failedBag ? `${failedBag.brand} ${failedBag.name}`.trim() : "tu bolso",
              amount: pi.amount ? pi.amount / 100 : 0,
              payUrl: `${process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com"}/dashboard`,
            });
            const failedSent = await EmailServiceProduction.getInstance().sendWithResend({
              to: failedProfile.email,
              subject: failedEmail.subject,
              html: failedEmail.html,
            });
            await logEmail({
              recipientEmail: failedProfile.email,
              recipientName: failedCustomerName,
              subject: failedEmail.subject,
              emailType: "sepa_charge_failed",
              status: failedSent ? "sent" : "failed",
              metadata: { reservationId },
            });
            if (failedSent) {
              await supabase.from("reservations").update({ sepa_failure_email_sent_at: now }).eq("id", reservationId);
            }
          }

          await adminNotifications
            .notifySepaChargeFailed({
              userName: failedCustomerName,
              userEmail: failedProfile?.email || "sin email",
              bagName: failedBag?.name || "—",
              bagBrand: failedBag?.brand || "—",
              reservationId,
              amount: pi.amount ? pi.amount / 100 : 0,
              reason: "fondos_insuficientes_diferido",
              errorDetail,
            })
            .catch((err) => console.error("[stripe-webhook] Error notificando cargo SEPA no devolución fallido:", err));

          console.log(`[Stripe Webhook] Cargo SEPA por no devolución fallido para reserva ${reservationId}`);
          break;
        }

        if (piUserId) {
          // Actualizar failed_payment_count en user_memberships
          const { data: piMembership } = await supabase
            .from("user_memberships")
            .select("failed_payment_count, dunning_status")
            .eq("user_id", piUserId)
            .single();

          let piIsFirstFailure = false;
          if (piMembership) {
            const piFailedCount = (piMembership.failed_payment_count || 0) + 1;
            // Mismo vocabulario que el cron de seguimiento (e1_sent/e2_sent/e3_sent).
            // No reiniciar una secuencia de dunning ya en curso.
            piIsFirstFailure = !piMembership.dunning_status;
            const piNewDunningStatus = piIsFirstFailure ? "e1_sent" : piMembership.dunning_status;
            await supabase
              .from("user_memberships")
              .update({
                failed_payment_count: piFailedCount,
                dunning_status: piNewDunningStatus,
                ...(piIsFirstFailure ? { past_due_since: now } : {}),
                updated_at: now,
              })
              .eq("user_id", piUserId);
          }

          // Leer datos basicos del perfil para enviar email
          const { data: piProfile } = await supabase
            .from("profiles")
            .select("email, full_name, first_name, last_name")
            .eq("id", piUserId)
            .single();

          // Enviar E1 solo en el primer fallo de este ciclo (evita duplicar
          // el email en cada reintento automático de Stripe).
          if (piProfile && piIsFirstFailure) {
            const piCustomerName = piProfile.full_name || 
              `${piProfile.first_name || ""} ${piProfile.last_name || ""}`.trim() || 
              "Cliente";
            const emailService = EmailServiceProduction.getInstance();
            await emailService.sendPaymentFailedEmail({
              userEmail: piProfile.email,
              userName: piCustomerName,
              amount: pi.amount ? (pi.amount / 100).toFixed(2) : undefined,
              reason: pi.last_payment_error?.message || "Pago rechazado"
            });
          }
        }
        break;
      }

      /**
       * ============================================================
       * MANDATO SEPA REVOCADO POR EL BANCO — no confundir con
       * profiles.sepa_payment_method_id, que solo bloquea que NUESTRO
       * código lo vacíe. Esto detecta cuando la socia revoca el mandato
       * directamente con su banco, algo que ningún trigger de BD puede
       * impedir. Es nuestro seguro de cobro por no devolución: si deja de
       * ser válido hay que saberlo el mismo día, no cuando ya intentamos cobrar.
       * ============================================================
       */
      case "mandate.updated": {
        const mandate = event.data.object as Stripe.Mandate;

        if (mandate.type === "multi_use" && mandate.status === "inactive") {
          const paymentMethodId =
            typeof mandate.payment_method === "string" ? mandate.payment_method : mandate.payment_method?.id;

          if (paymentMethodId) {
            const { data: affectedProfile } = await supabase
              .from("profiles")
              .select("id, email, full_name, first_name, last_name")
              .eq("sepa_payment_method_id", paymentMethodId)
              .maybeSingle();

            if (affectedProfile) {
              const affectedName =
                affectedProfile.full_name ||
                `${affectedProfile.first_name || ""} ${affectedProfile.last_name || ""}`.trim() ||
                "Cliente";

              console.warn(
                `[SEPA MANDATE] Mandato revocado por el banco para ${affectedProfile.email} (payment_method: ${paymentMethodId})`
              );

              await adminNotifications
                .notifySepaMandateRevoked({
                  userName: affectedName,
                  userEmail: affectedProfile.email || "sin email",
                  paymentMethodId,
                })
                .catch((err) => console.error("[SEPA MANDATE] Error notificando al admin:", err));
            }
          }
        }
        break;
      }

      /**
       * Desvinculación explícita del método de pago SEPA (vía Stripe
       * Dashboard o API directa a Stripe, no vía nuestro código — el
       * trigger de BD ya bloquea que nuestro código lo vacíe). Señal
       * defensiva adicional para no depender solo de mandate.updated.
       */
      case "payment_method.detached": {
        const paymentMethod = event.data.object as Stripe.PaymentMethod;

        if (paymentMethod.type === "sepa_debit") {
          const { data: affectedProfile } = await supabase
            .from("profiles")
            .select("id, email, full_name, first_name, last_name")
            .eq("sepa_payment_method_id", paymentMethod.id)
            .maybeSingle();

          if (affectedProfile) {
            const affectedName =
              affectedProfile.full_name ||
              `${affectedProfile.first_name || ""} ${affectedProfile.last_name || ""}`.trim() ||
              "Cliente";

            console.warn(
              `[SEPA MANDATE] Método de pago SEPA desvinculado para ${affectedProfile.email} (payment_method: ${paymentMethod.id})`
            );

            await adminNotifications
              .notifySepaMandateRevoked({
                userName: affectedName,
                userEmail: affectedProfile.email || "sin email",
                paymentMethodId: paymentMethod.id,
              })
              .catch((err) => console.error("[SEPA MANDATE] Error notificando al admin:", err));
          }
        }
        break;
      }

      /**
       * ============================================================
       * BLINDAJE ANTIFRAUDE: límite de intentos fallidos al configurar
       * el mandato SEPA. Un IBAN inválido repetido a propósito (o un
       * intento de fraude probando cuentas robadas) hoy no dejaba
       * ningún rastro hasta el momento de cobrar. A partir de 3 fallos
       * se bloquea temporalmente (sepa_setup_blocked_at) y se avisa al
       * admin para revisión manual antes de dejar reservar de nuevo.
       * ============================================================
       */
      case "setup_intent.setup_failed": {
        const setupIntent = event.data.object as Stripe.SetupIntent;
        const userId = setupIntent.metadata?.user_id;

        if (userId && setupIntent.payment_method_types?.includes("sepa_debit")) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("id, email, full_name, sepa_setup_failed_count")
            .eq("id", userId)
            .maybeSingle();

          if (profile) {
            const newCount = (profile.sepa_setup_failed_count || 0) + 1;
            const SEPA_SETUP_FAILURE_LIMIT = 3;
            const shouldBlock = newCount >= SEPA_SETUP_FAILURE_LIMIT;

            await supabase
              .from("profiles")
              .update({
                sepa_setup_failed_count: newCount,
                ...(shouldBlock ? { sepa_setup_blocked_at: new Date().toISOString() } : {}),
              })
              .eq("id", userId);

            console.warn(`[SEPA SETUP] Fallo #${newCount} configurando mandato SEPA para ${profile.email}`);

            if (shouldBlock) {
              await adminNotifications
                .notifySepaSetupBlocked({
                  userName: profile.full_name || profile.email || userId,
                  userEmail: profile.email || "sin email",
                  userId,
                  failedAttempts: newCount,
                })
                .catch((err) => console.error("[SEPA SETUP] Error notificando al admin:", err));
            }
          }
        }
        break;
      }

      case "setup_intent.succeeded": {
        const setupIntent = event.data.object as Stripe.SetupIntent;
        const userId = setupIntent.metadata?.user_id;

        // Resetear el contador de fallos al tener éxito (ya no aplica el bloqueo)
        if (userId && setupIntent.payment_method_types?.includes("sepa_debit")) {
          await supabase
            .from("profiles")
            .update({ sepa_setup_failed_count: 0, sepa_setup_blocked_at: null })
            .eq("id", userId);
        }
        break;
      }

      default:
        break;
    }

    await markStripeEventDone(supabase, event.id);
    return NextResponse.json({ received: true });

  } catch (error) {
    console.error("❌ Webhook processing error:", error);
    await markStripeEventFailed(supabase, event.id, error);

    // Ultimo intento permitido: avisar al admin y cortar los reintentos (200).
    // El evento queda 'failed' en stripe_processed_events con su ultimo error.
    if (claim.attempt >= MAX_EVENT_ATTEMPTS) {
      const reason = error instanceof Error ? error.message : String(error);
      await supabase
        .from("admin_notifications")
        .insert({
          type: "stripe_event_exhausted",
          priority: "high",
          title: `Evento de Stripe sin procesar tras ${MAX_EVENT_ATTEMPTS} intentos (${event.type})`,
          message: `El evento ${event.id} (${event.type}) falló ${MAX_EVENT_ATTEMPTS} veces y se dejó de reintentar. Último error: ${reason.slice(0, 300)}. Revísalo en Stripe y reprocésalo a mano si hace falta.`,
          metadata: { stripe_event_id: event.id, event_type: event.type, last_error: reason.slice(0, 1000) },
        })
        .then(({ error: notifyError }) => {
          if (notifyError) console.error("[stripe-webhook] No se pudo avisar del evento agotado:", notifyError.message);
        });
      return NextResponse.json({ received: true, skipped: "max_attempts_reached" });
    }

    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 }
    );
  }
}
