/**
 * Programacion de articulos: un articulo "publicado" con fecha futura no se ve hasta que llega
 * esa hora. No hace falta ninguna tarea automatica. Sin imports, para poder probarlo con node.
 */
type Schedulable = { published?: boolean; created_at?: string }
export type PostStatus = "draft" | "scheduled" | "published"

export function postStatus(post: Schedulable, now = new Date()): PostStatus {
  if (!post.published) return "draft"
  return post.created_at && new Date(post.created_at) > now ? "scheduled" : "published"
}

export const isLive = (post: Schedulable, now = new Date()) => postStatus(post, now) === "published"

/** La fecha elegida para programar, solo si es futura. */
export function scheduleDate(value: string, now = new Date()): string | null {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime()) && date > now ? date.toISOString() : null
}

/** Valor para un campo de fecha y hora, en la hora local de quien edita. */
export function toInputValue(iso?: string): string {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return ""
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
