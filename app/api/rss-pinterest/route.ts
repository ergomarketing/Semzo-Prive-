import { NextResponse } from "next/server"
import { listPosts } from "@/lib/blog-supabase"
import { publicBlogSlug } from "@/lib/blog-slug-map"
import { feedItem } from "@/lib/blog-feed"

export const revalidate = 3600

const HASHTAGS = "#bolsosdelujo #modasostenible #alquilerdebolsos #lujoconsciente #fashionrental"
// Solo los ultimos: si Pinterest publica pines automaticos, evita que suba todo el archivo de golpe.
const MAX_ITEMS = 5

export async function GET() {
  try {
    const baseUrl = "https://semzoprive.com"
    const posts = (await listPosts()).filter((p) => p.image_url).slice(0, MAX_ITEMS)
    const rssItems = posts.map((post) => feedItem(post, publicBlogSlug(post.slug), HASHTAGS, 100)).join("")

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Semzo Privé - Bolsos de Lujo</title>
    <link>${baseUrl}</link>
    <description>Alquila bolsos de diseñador: Chanel, Dior, Louis Vuitton y más.</description>
    <language>es</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${rssItems}
  </channel>
</rss>`

    return new NextResponse(rss, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    })
  } catch (error) {
    console.error("Error generating Pinterest RSS feed:", error)
    return new NextResponse("Error generating Pinterest RSS feed", { status: 500 })
  }
}
