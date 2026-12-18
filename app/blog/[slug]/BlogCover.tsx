"use client"

import Link from "next/link"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import { useTranslations, useLocale } from "next-intl"
import type { BlogPost } from "@/utils/blog"
import { getBlogCategory } from "@/lib/blog-categories"
import { coverLayout, coverSubtitle, type ImageSize } from "@/lib/blog-cover"

/**
 * Portada del articulo, estilo revista: titulo grande centrado, firma y frase en cursiva.
 * Las fotos horizontales grandes van a todo el ancho con el titulo encima; las horizontales pequenas
 * van enteras y grandes bajo el titulo; las verticales se muestran enteras (nunca recortadas) sobre
 * un fondo desenfocado de la misma foto.
 */
export default function BlogCover({ post, size }: { post: BlogPost; size: ImageSize | null }) {
  const t = useTranslations("blog")
  const locale = useLocale()
  const category = getBlogCategory(post.category)
  const subtitle = coverSubtitle(post.excerpt || "")
  const date = post.created_at
    ? new Date(post.created_at).toLocaleDateString(locale === "en" ? "en-GB" : "es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : ""

  const layout = post.image_url ? coverLayout(size) : null
  const { width, height } = size ?? { width: 1200, height: 1500 }

  const backLink = (
    <Link
      href="/blog"
      className="inline-flex items-center gap-2 text-sm text-white/85 transition-colors hover:text-white"
    >
      <ArrowLeft className="h-4 w-4" />
      {t("backToBlog")}
    </Link>
  )

  const heading = (
    <div className="mx-auto w-full max-w-4xl text-center text-white">
      <Link
        href={category ? `/blog/seccion/${category.slug}` : "/blog"}
        className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-pastel hover:text-white"
      >
        {category ? category.label : t("badge")}
      </Link>
      <h1 className="mt-4 text-balance font-serif text-3xl leading-tight drop-shadow-sm md:text-5xl xl:text-6xl">
        {post.title}
      </h1>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] md:text-sm">
        {t("byline", { author: post.author })}
        {date && (
          <>
            <span className="mx-3 font-normal text-white/60">|</span>
            {date}
          </>
        )}
      </p>
      {subtitle && (
        <p className="mx-auto mt-6 max-w-2xl text-balance font-serif text-base italic text-white/90 md:mt-8 md:text-lg">
          {subtitle}
        </p>
      )}
    </div>
  )

  if (layout === "wide") {
    return (
      <header className="w-full bg-indigo-dark pt-16">
        <div className="grid">
          <div
            className="relative w-full overflow-hidden md:max-h-[calc(100svh-4rem)] md:[grid-area:1/1]"
            style={{ aspectRatio: `${width} / ${height}` }}
          >
            <Image src={post.image_url!} alt={post.title} fill sizes="100vw" className="object-cover" priority />
            <div className="absolute inset-0 hidden bg-[#1e2d3c]/55 md:block" />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-indigo-dark to-transparent md:hidden" />
          </div>
          <div className="relative flex flex-col px-5 pb-10 md:px-10 md:py-8 md:[grid-area:1/1]">
            <div className="py-4 md:py-0">{backLink}</div>
            <div className="flex flex-1 items-center md:py-8">{heading}</div>
          </div>
        </div>
      </header>
    )
  }

  if (layout === "framed") {
    return (
      <header className="w-full bg-indigo-dark pt-16">
        <div className="px-5 pb-10 pt-6 md:px-10 md:pb-16 md:pt-8">
          <div className="mb-8 md:mb-10">{backLink}</div>
          {heading}
          <div className="mx-auto mt-10 w-full max-w-4xl md:mt-14">
            <Image
              src={post.image_url!}
              alt={post.title}
              width={width}
              height={height}
              sizes="(min-width: 1024px) 896px, 100vw"
              className="h-auto w-full shadow-2xl"
              priority
            />
          </div>
        </div>
      </header>
    )
  }

  if (layout === "tall") {
    return (
      <header className="relative w-full overflow-hidden bg-indigo-dark pt-16">
        <div className="absolute inset-0 hidden md:block" aria-hidden="true">
          <Image src={post.image_url!} alt="" fill sizes="20vw" className="scale-110 object-cover blur-2xl" />
          <div className="absolute inset-0 bg-[#1e2d3c]/70" />
        </div>
        <div className="relative md:grid md:min-h-[calc(100svh-4rem)] md:grid-cols-[1fr_auto] md:items-center md:gap-10 md:px-10 md:py-8 lg:gap-16 lg:px-16">
          <div className="relative md:order-2">
            <Image
              src={post.image_url!}
              alt={post.title}
              width={width}
              height={height}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="h-auto w-full md:max-h-[calc(100svh-8rem)] md:w-auto md:max-w-[44vw] md:shadow-2xl"
              priority
            />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-indigo-dark to-transparent md:hidden" />
          </div>
          <div className="relative -mt-6 px-5 pb-10 md:order-1 md:mt-0 md:flex md:flex-col md:self-stretch md:px-0 md:pb-0">
            <div className="mb-5 md:mb-0">{backLink}</div>
            <div className="flex flex-1 items-center">{heading}</div>
          </div>
        </div>
      </header>
    )
  }

  return (
    <header className="w-full bg-indigo-dark pt-16">
      <div className="px-5 py-6 md:px-10 md:pb-16">
        <div className="mb-8">{backLink}</div>
        {heading}
      </div>
    </header>
  )
}
