// Textos de las gift cards creadas desde el panel. Sin dependencias para poder probarlo.

/** El panel guarda "Membresía Signature × 1 mes · <texto>": al correo solo va el texto. */
export function giftCardMessageForEmail(stored: string | null | undefined): string {
  const text = (stored || "").trim()
  if (!text) return ""
  return text.replace(/^Membresía [^·\n]*?(?:\s·\s*|$)/, "").trim()
}

export function isValidRecipientEmail(email: string | null | undefined): boolean {
  return !!email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}
