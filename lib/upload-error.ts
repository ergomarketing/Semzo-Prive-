/** Texto que ve administración cuando no se puede subir una imagen. */
export function describeUploadError(status: number, detail?: string | null): string {
  if (status === 401) return "Tu sesión ha caducado. Cierra sesión, vuelve a entrar y sube la foto otra vez."
  if (status === 413) return "La foto pesa demasiado. Tiene que ocupar menos de 4,5 MB."
  const base = `No se pudo subir la imagen (error ${status})`
  return detail ? `${base}: ${detail}` : `${base}.`
}
