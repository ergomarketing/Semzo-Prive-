import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { Resend } from "resend"
import { requireAdminAuth } from "@/lib/admin-auth"
import { logEmail } from "@/lib/email-logger"
import { getResendApiKey } from "@/lib/resend-api-key"
import { rewriteLeadEmailLinks } from "@/lib/email-tracking"
import { localizeEmail } from "@/lib/email-locale"

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)
const resend = new Resend(getResendApiKey())

function renderTemplate(template: string, vars: Record<string, string>): string {
  return Object.entries(vars).reduce(
    (str, [key, value]) => str.replaceAll(`{{${key}}}`, value),
    template
  )
}

export async function POST() {
  const authError = await requireAdminAuth()
  if (authError) return authError
  const now = new Date().toISOString()

  const { data: pendingEmails, error } = await supabase
    .from("email_sequence_log")
    .select("*, leads(*)")
    .eq("status", "pending")
    .lte("scheduled_for", now)
    .order("scheduled_for", { ascending: true })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!pendingEmails || pendingEmails.length === 0)
    return NextResponse.json({ ok: true, sent: 0, message: "Nada pendiente" })

  const { data: templates, error: tplError } = await supabase
    .from("email_templates")
    .select("id, subject, body_html")
    .eq("active", true)

  if (tplError || !templates)
    return NextResponse.json({ error: "Error cargando templates" }, { status: 500 })

  const templateMap = Object.fromEntries(templates.map((t) => [t.id, t]))

  let sent = 0
  let skipped = 0
  let failed = 0

  for (const row of pendingEmails) {
    const lead = row.leads as any

    // Saltar solo si el lead se dio de baja explícitamente.
    if (!lead || lead.status === "unsubscribed") {
      await supabase.from("email_sequence_log").update({ status: "skipped" }).eq("id", row.id)
      skipped++
      continue
    }

    const template = templateMap[row.email_number]
    if (!template) { skipped++; continue }

    const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com"
    const ctaDestination = row.email_number <= 2 ? `${appUrl}/catalog` : `${appUrl}/membresias`

    const vars = {
      name: lead.name || "",
      cta_url: `${appUrl}/api/track/click?lid=${lead.id}&eid=${row.id}&url=${encodeURIComponent(ctaDestination)}`,
      unsubscribe_url: `${appUrl}/api/webhooks/unsubscribe?lid=${lead.id}`,
      tracking_pixel: `<img src="${appUrl}/api/track/open?lid=${lead.id}&eid=${row.id}" width="1" height="1" style="display:none" />`,
    }

    const subject = renderTemplate(template.subject, vars)
    const bodyHtml = rewriteLeadEmailLinks(renderTemplate(template.body_html, vars), {
      appUrl,
      leadId: lead.id,
      sequenceRowId: row.id,
      unsubscribeUrl: vars.unsubscribe_url,
    })

    const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9f6f1;font-family:Georgia,serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9f6f1;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;max-width:600px;width:100%;">
        <tr><td style="background:#1a1f3a;padding:24px 40px;text-align:center;">
          <span style="color:#c9a96e;font-family:Georgia,serif;font-size:18px;letter-spacing:4px;">SEMZO PRIVÉ</span>
        </td></tr>
        <tr><td style="padding:40px;color:#1a1f3a;font-size:16px;line-height:1.7;">
          ${bodyHtml}${vars.tracking_pixel}
        </td></tr>
        <tr><td style="background:#f9f6f1;padding:24px 40px;text-align:center;font-size:12px;color:#999;">
          © SEMZO Privé · <a href="${vars.unsubscribe_url}" style="color:#999;">Darse de baja</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

    try {
      const { data: sendData } = await resend.emails.send({
        from: process.env.FROM_EMAIL || "SEMZO Privé <hola@semzoprive.com>",
        to: [lead.email],
        ...(await localizeEmail({ subject, html }, { to: lead.email })),
      })

      await supabase
        .from("email_sequence_log")
        .update({ status: "sent", sent_at: new Date().toISOString() })
        .eq("id", row.id)

      await logEmail({
        recipientEmail: lead.email,
        recipientName: lead.name || null,
        subject,
        emailType: `lead_sequence_${row.email_number}`,
        status: "sent",
        resendId: sendData?.id ?? null,
        metadata: { leadId: lead.id, email_number: row.email_number, manual_trigger: true },
      })

      if (row.email_number === 5) {
        await supabase
          .from("leads")
          .update({ status: "subscribed", subscribed_at: new Date().toISOString() })
          .eq("id", lead.id)
          .eq("status", "lead")

        await supabase.from("newsletter_subscriptions").upsert(
          {
            email: lead.email,
            name: lead.name || null,
            status: "active",
            subscribed_at: new Date().toISOString(),
          },
          { onConflict: "email", ignoreDuplicates: false }
        )
      }

      sent++
    } catch (err) {
      await supabase
        .from("email_sequence_log")
        .update({ status: "failed", error_message: String(err) })
        .eq("id", row.id)
      failed++
    }
  }

  return NextResponse.json({ ok: true, sent, skipped, failed })
}
