/** Mientras el correo de confirmacion enviado sea mas reciente que esto, registrarse otra vez con el mismo correo no genera otro enlace. */
export const VENTANA_CONFIRMACION_MS = 5 * 60 * 1000

type UsuarioAuth = { email_confirmed_at?: string | null; confirmation_sent_at?: string | null } | null | undefined

/**
 * Cada enlace de confirmacion nuevo invalida el anterior. Si la cuenta sigue sin confirmar y el correo salio hace
 * poco, repetir el registro solo deja a la persona con enlaces que ya no valen.
 */
export function confirmacionReciente(user: UsuarioAuth, ahora: number = Date.now()): boolean {
  if (!user || user.email_confirmed_at || !user.confirmation_sent_at) return false
  const enviado = Date.parse(user.confirmation_sent_at)
  if (Number.isNaN(enviado)) return false
  const transcurrido = ahora - enviado
  return transcurrido >= 0 && transcurrido < VENTANA_CONFIRMACION_MS
}

/** El enlace de confirmacion ya se uso, caduco o lo sustituyo uno mas nuevo (Supabase: otp_expired). */
export function esEnlaceCaducado(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  if (error.code === "otp_expired") return true
  return /expired|invalid or has expired|token not found/i.test(error.message || "")
}
