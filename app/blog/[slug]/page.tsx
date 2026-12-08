import { notFound, permanentRedirect } from "next/navigation"
import BlogContent from "./BlogContent"
import type { Metadata } from "next"
import { dbBlogSlug, publicBlogSlug } from "@/lib/blog-slug-map"
import { readImageSize, type ImageSize } from "@/lib/blog-cover"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

type PageProps = {
  params: Promise<{ slug: string }>
}

interface BlogPost {
  slug: string
  title: string
  created_at?: string
  updated_at?: string
  author: string
  excerpt: string
  image_url?: string
  content: string
  published?: boolean
  category?: string | null
}

// Una URL con espacios alrededor del slug (/blog/%20%20mi-articulo) nunca
// coincide con un articulo. Se redirige a la URL limpia en vez de dar 404.
function redirectIfPaddedSlug(rawSlug: string) {
  let decoded: string
  try {
    decoded = decodeURIComponent(rawSlug)
  } catch {
    return
  }
  const trimmed = decoded.trim()
  if (trimmed && trimmed !== decoded) {
    permanentRedirect(`/blog/${encodeURIComponent(trimmed)}`)
  }
}

async function getPost(slug: string): Promise<BlogPost | null> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SITE_URL || "https://semzoprive.com"}/api/blog?slug=${encodeURIComponent(dbBlogSlug(slug))}`,
      {
        next: { revalidate: 300 },
      }
    )

    if (!response.ok) return null
    return response.json()
  } catch {
    return null
  }
}

// Medidas de la portada (para saber si es horizontal o vertical): solo se lee la cabecera de la foto.
const coverSizes = new Map<string, ImageSize>()

async function getCoverSize(imageUrl?: string): Promise<ImageSize | null> {
  if (!imageUrl) return null
  const url = imageUrl.startsWith("/") ? `https://semzoprive.com${imageUrl}` : imageUrl
  const cached = coverSizes.get(url)
  if (cached) return cached
  try {
    const response = await fetch(url, {
      headers: { Range: "bytes=0-262143" },
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return null
    const size = readImageSize(new Uint8Array(await response.arrayBuffer()))
    if (size) coverSizes.set(url, size)
    return size
  } catch {
    return null // sin medidas se usa la portada que nunca recorta
  }
}

// Meta description: extracto limpio (sin markdown ni saltos) y cortado en palabra entera, max. 155.
function metaDescription(text: string) {
  const clean = text
    .replace(/[*_#`>]/g, "")
    .replace(/\s+/g, " ")
    .replace(/desde 59,99\s?€\/mes/g, "desde 19,99 €/mes")
    .trim()
  if (clean.length <= 155) return clean
  const cut = clean.slice(0, 154)
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s.,;:—-]+$/, "")}…`
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { slug } = await props.params
  redirectIfPaddedSlug(slug)
  const post = await getPost(slug)

  // CAUSA RAIZ del "Excluida por noindex" en GSC:
  // Antes, si getPost fallaba (network, slug inexistente, timeout) devolviamos
  // metadata con robots: noindex. Google cachea ese estado y la URL queda
  // marcada como NO indexable de forma persistente, aunque luego la pagina
  // renderice correctamente.
  //
  // Solucion: si no hay post, llamar notFound() devuelve HTTP 404 limpio.
  // Google trata 404 mucho mejor que noindex:
  //  - No consume crawl budget en revisitas.
  //  - Si despues la URL vuelve a existir, se reindexa sin friccion.
  //  - No queda "envenenada" la URL en el indice.
  if (!post) {
    notFound()
  }

  const url = `https://semzoprive.com/blog/${publicBlogSlug(post.slug)}`
  const excerpt = metaDescription(post.excerpt || post.title)
  const baseTitle = post.title.trim().replace(/\.$/, "")
  const seoTitle = `${baseTitle} | SEMZO Magazine`
  const imageUrl =
    post.image_url || "https://semzoprive.com/images/hero-luxury-bags.jpeg"

  return {
    title: { absolute: seoTitle.length <= 60 ? seoTitle : baseTitle },
    description: excerpt,

    alternates: {
      canonical: url,
    },

    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-snippet": -1,
        "max-image-preview": "large",
        "max-video-preview": -1,
      },
    },

    openGraph: {
      type: "article",
      locale: "es_ES",
      url,
      siteName: "Semzo Privé",
      title: post.title,
      description: excerpt,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: excerpt,
      images: [imageUrl],
    },
  }
}

export default async function BlogPostPage(props: PageProps) {
  const { slug } = await props.params
  redirectIfPaddedSlug(slug)
  const post = await getPost(slug)

  if (!post) {
    notFound() // 🔥 Corrige Soft 404 real
  }

  const url = `https://semzoprive.com/blog/${slug}`
  const coverSize = await getCoverSize(post.image_url)

  const blogPostingSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt || post.title,
      image: post.image_url || "https://semzoprive.com/images/hero-luxury-bags.jpeg",
      datePublished: post.created_at,
      dateModified: post.updated_at || post.created_at,
    inLanguage: "es-ES",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    author: {
      "@type": "Organization",
      name: "Semzo Privé",
      url: "https://semzoprive.com",
    },
    publisher: {
      "@type": "Organization",
      name: "Semzo Privé",
      url: "https://semzoprive.com",
      logo: {
        "@type": "ImageObject",
        url: "https://semzoprive.com/images/sp-monogram-v2.png",
      },
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(blogPostingSchema),
        }}
      />
      <BlogContent post={post} slug={slug} coverSize={coverSize} />
    </>
  )
}
