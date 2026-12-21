import { apiEn } from "@/lib/api-messages"
import { tr } from "@/lib/tr"

/** Aviso del servidor en el idioma elegido; si no está en la lista se muestra tal cual. */
export function trMsg(message: string): string {
  return tr(message, apiEn(message) ?? message)
}
