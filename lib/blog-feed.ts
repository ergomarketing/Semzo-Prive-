/** Entradas de los canales RSS del blog. Sin imports, para poder probarlo con node. */
const BASE_URL = "https://semzoprive.com"

type FeedPost = { title: string; excerpt?: string; image_url?: string; created_at?: string }

export const escapeXml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")

export function imageType(url: string): string {
  const extension = url.split("?")[0].split(".").pop()?.toLowerCase()
  return extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg"
}

export function feedItem(post: FeedPost, publicSlug: string, hashtags = "", maxTitle = Infinity): string {
  const url = `${BASE_URL}/blog/${encodeURIComponent(publicSlug)}`
  const title = post.title.length > maxTitle ? `${post.title.slice(0, maxTitle - 3)}...` : post.title
  const excerpt = (post.excerpt || "").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim().slice(0, 300)
  const description = [excerpt, hashtags].filter(Boolean).join(" ")
  const image = post.image_url?.startsWith("/") ? `${BASE_URL}${post.image_url}` : post.image_url
  return `
    <item>
      <title>${escapeXml(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(description)}</description>
      <pubDate>${new Date(post.created_at || 0).toUTCString()}</pubDate>${
        image ? `\n      <enclosure url="${escapeXml(image)}" type="${imageType(image)}" length="0" />` : ""
      }
    </item>`
}
