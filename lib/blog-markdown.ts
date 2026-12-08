/** Lee un archivo .md subido desde el panel. Sin imports, para poder probarlo con node. */
export type MarkdownPost = {
  title: string
  slug: string
  author: string
  excerpt: string
  image_url: string
  category: string | null
  content: string
  created_at?: string
}

const day = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

// "date" del archivo: hoy = se publica ya; otro dia = a las 9:00 de ese dia (si es futuro, queda programado).
function publishDate(value: string, now: Date): string | undefined {
  const date = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
  if (!date || date === day(now)) return undefined
  const when = new Date(`${date}T09:00`)
  return Number.isNaN(when.getTime()) ? undefined : when.toISOString()
}

export function parseMarkdownPost(text: string, now = new Date()): MarkdownPost | null {
  const clean = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n")
  const match = clean.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/)

  const meta: Record<string, string> = {}
  for (const line of (match?.[1] ?? "").split("\n")) {
    const colon = line.indexOf(":")
    if (colon > 0) meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim().replace(/^["']|["']$/g, "")
  }

  const content = (match ? match[2] : clean).trim()
  const title = (meta.title || content.match(/^#(?!#)\s*(.+)$/m)?.[1] || "").trim()
  if (!title || !content) return null

  const created_at = publishDate(meta.date || "", now)
  return {
    title,
    slug: meta.slug || "",
    author: meta.author || "Semzo Privé",
    excerpt: meta.excerpt || "",
    image_url: meta.image || "",
    category: meta.category || null,
    content,
    ...(created_at ? { created_at } : {}),
  }
}
