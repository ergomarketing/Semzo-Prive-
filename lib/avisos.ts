// Contenido de los avisos automáticos (lista de espera y verificación pendiente). Sin dependencias para poder probarlo.
import type { BrandEmailOptions } from "@/app/lib/email-layout"

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export interface Aviso {
  subject: string
  text: string
  email: BrandEmailOptions
}

export function correoBolsoDisponible(bolso: string, url: string): Aviso {
  return {
    subject: `¡El bolso ${bolso} está disponible!`,
    text: `Hola,\n\nEl bolso ${bolso} que estabas esperando ahora está disponible para alquilar.\n\nHaz tu reserva: ${url}\n\nSemzo Privé`,
    email: {
      heading: "Tu bolso ya está disponible",
      bodyHtml: `<p>Hola,</p><p>El bolso <strong>${escapeHtml(bolso)}</strong> que estabas esperando ahora está disponible para alquilar.</p>`,
      cta: { label: "Reservar mi bolso", url },
    },
  }
}

export function correoVerificacion(nombre: string, url: string): Aviso {
  const saludo = nombre ? `Hola ${nombre},` : "Hola,"
  const texto =
    "Aún no has completado tu verificación de identidad. Tu pago se procesó correctamente, pero necesitamos verificar tu identidad para activar tu acceso completo."
  return {
    subject: "Recordatorio: completa tu verificación de identidad",
    text: `${saludo}\n\n${texto}\n\nComplétala aquí: ${url}\n\nSemzo Privé`,
    email: {
      heading: "Completa tu verificación de identidad",
      bodyHtml: `<p>${escapeHtml(saludo)}</p><p>${texto}</p>`,
      cta: { label: "Completar verificación", url },
      footerNote: "La verificación solo toma 2-3 minutos. Si tienes algún problema, escríbenos a soporte@semzoprive.com.",
    },
  }
}

const ESPERA_MS = 72 * 60 * 60 * 1000

/** Socias que llevan más de 72 horas pendientes de verificar, sin repetir. */
export function pendientesDeRecordar(filas: Array<{ user_id: string; created_at: string }>, now: Date): string[] {
  const antiguas = filas.filter((fila) => now.getTime() - Date.parse(fila.created_at) > ESPERA_MS)
  return [...new Set(antiguas.map((fila) => fila.user_id))]
}
