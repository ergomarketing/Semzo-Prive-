import { NextResponse } from "next/server"
// FUENTE: la misma tabla que /blog (antes se leian dos articulos antiguos que ya no existen)
import { listPosts } from "@/lib/blog-supabase"
import { publicBlogSlug } from "@/lib/blog-slug-map"
import { feedItem } from "@/lib/blog-feed"

export const revalidate = 3600 // los articulos programados entran en menos de una hora

export async function GET() {
  try {
    const baseUrl = "https://semzoprive.com"
    const posts = await listPosts()
    const rssItems = posts.map((post) => feedItem(post, publicBlogSlug(post.slug))).join("")

    const rss = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Semzo Privé Magazine - Blog de Lujo Consciente</title>
    <link>${baseUrl}/blog</link>
    <description>Artículos editoriales sobre lujo consciente, bolsos de diseñador y nuevas formas de consumir moda.</description>
    <language>es-ES</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${baseUrl}/api/rss" rel="self" type="application/rss+xml" />${rssItems}
  </channel>
</rss>`

    return new NextResponse(rss, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      },
    })
  } catch (error) {
    console.error("Error generating RSS feed:", error)
    return new NextResponse("Error generating RSS feed", { status: 500 })
  }
}
