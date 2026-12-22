import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { requireAdminAuth } from "@/lib/admin-auth"
import { avisarListaDeEspera } from "@/lib/avisos-envio"

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

export async function POST(request: Request) {
  const authError = await requireAdminAuth()
  if (authError) return authError
  try {
    const { entryId } = await request.json()

    if (!(await avisarListaDeEspera(supabase, entryId))) {
      return NextResponse.json({ error: "No se pudo enviar el correo" }, { status: 502 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error notifying user:", error)
    return NextResponse.json({ error: "Error al enviar notificación" }, { status: 500 })
  }
}
