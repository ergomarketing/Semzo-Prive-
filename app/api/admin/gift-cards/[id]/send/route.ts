import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { requireAdminAuth } from "@/lib/admin-auth"
import { sendGiftCardEmail } from "@/lib/gift-card-admin-email"

// Enviar (o reenviar) al destinatario el correo de una gift card ya creada.
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await requireAdminAuth()
  if (authError) return authError

  const { id } = await params
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const result = await sendGiftCardEmail(supabase, id)

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 })
  return NextResponse.json({ success: true, to: result.to })
}
