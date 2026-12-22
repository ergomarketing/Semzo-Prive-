import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { promoteStuckMemberships } from "@/lib/membership-safety-net"
import { fetchProfilesById } from "@/lib/profile-lookup"
import { isAuthorizedCron } from "@/lib/cron-auth"
import { isIdentityVerified } from "@/lib/identity-status"
import { correoVerificacion, pendientesDeRecordar } from "@/lib/avisos"
import { enviarAviso } from "@/lib/avisos-envio"
import { firstNameOf } from "@/lib/service-emails/render"

// CRITICAL: No cache - cron job
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    // Verify cron secret
    if (!isAuthorizedCron(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Cliente de servicio: un cron no tiene sesion y con la clave anonima RLS
    // devolvia 0 filas. membership_intents no tiene relacion con profiles, asi que
    // los perfiles se leen aparte (fetchProfilesById).
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

    // Red de seguridad: promueve membresias atascadas que ya cumplen las 3 condiciones.
    // Va PRIMERO y aislada: es lo critico y no debe depender de que los recordatorios
    // de abajo funcionen (antes un error de consulta devolvia 500 y nunca llegaba aqui).
    let safetyNet = null
    try {
      safetyNet = await promoteStuckMemberships()
    } catch (safetyErr: any) {
      console.error("[v0] Safety net failed:", safetyErr?.message)
    }

    // Membresías pagadas que llevan más de 72h sin verificar identidad: un solo recordatorio por persona.
    const { data: pending, error } = await supabase
      .from("user_memberships")
      .select("user_id, created_at")
      .in("status", ["pending_verification", "paid_pending_verification"])

    if (error) {
      console.error("Error fetching pending verifications:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const userIds = pendientesDeRecordar(pending || [], new Date())
    const profiles = await fetchProfilesById(supabase, userIds)
    const site = process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com"
    let remindersSent = 0

    for (const userId of userIds) {
      const profile = profiles[userId]
      if (!profile?.email || (await isIdentityVerified(supabase, userId))) continue

      const { data: previous } = await supabase
        .from("email_logs")
        .select("id")
        .eq("email_type", "recordatorio_verificacion")
        .eq("status", "sent")
        .eq("recipient_email", profile.email.toLowerCase().trim())
        .limit(1)
      if (previous?.length) continue

      const aviso = correoVerificacion(firstNameOf(profile.full_name), `${site}/dashboard`)
      if (await enviarAviso(profile.email, aviso, "recordatorio_verificacion")) remindersSent++
    }

    return NextResponse.json({ success: true, reminders_sent: remindersSent, safety_net: safetyNet })
  } catch (error: any) {
    console.error("[v0] Error in check-pending-verifications cron:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
