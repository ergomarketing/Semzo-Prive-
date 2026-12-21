"use client"

import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { ArrowRight, Check, Copy } from "lucide-react"
import LpHeader from "../lp/lp-header"
import { GIFT_CARD_PROMO, giftCardPrice } from "@/lib/gift-card-rules"
import type { NavidadPlazo } from "@/lib/navidad-plazos"
import MembershipSection from "../components/membership-section"
import HowItWorks from "../components/how-it-works"
import "./navidad.css"

const CODIGO_DESCUENTO = "PRIVE50"
const VIDEO_MP4 = "/videos/navidad_hero_limpio.mp4"
const VIDEO_WEBM = "/videos/navidad_hero_limpio.webm"
const VIDEO_POSTER = "/images/navidad_hero_limpio_poster.jpg"

// React no emite el atributo `muted` en el HTML del servidor, así que iOS/Chrome
// bloquean el autoplay antes de hidratar. Forzamos muted y play() en el cliente,
// con reintento en la primera interacción si el navegador (p. ej. modo ahorro) lo impide.
function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    video.muted = true
    video.defaultMuted = true
    video.setAttribute("muted", "")
    video.setAttribute("playsinline", "")

    const tryPlay = () => {
      if (video.paused) video.play().catch(() => {})
    }
    const events = ["touchstart", "pointerdown", "scroll", "keydown"] as const
    const onInteract = () => {
      tryPlay()
      events.forEach((e) => window.removeEventListener(e, onInteract))
    }

    tryPlay()
    video.addEventListener("canplay", tryPlay)
    events.forEach((e) => window.addEventListener(e, onInteract, { passive: true }))
    const onVisible = () => document.visibilityState === "visible" && tryPlay()
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      video.removeEventListener("canplay", tryPlay)
      events.forEach((e) => window.removeEventListener(e, onInteract))
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])

  return (
    <video
      ref={ref}
      className="absolute inset-0 h-full w-full object-cover object-top"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster={VIDEO_POSTER}
      aria-hidden="true"
    >
      <source src={VIDEO_MP4} type="video/mp4" />
      <source src={VIDEO_WEBM} type="video/webm" />
    </video>
  )
}

const EYEBROW = "text-[10px] font-medium uppercase tracking-[0.25em] md:text-xs md:tracking-[0.35em]"

const brands = ["Chanel", "Dior", "Louis Vuitton", "Fendi", "Prada", "Saint Laurent", "Gucci", "Loewe", "Celine"]

const BAG_IMAGES = "https://h0ayghjex33jktep.public.blob.vercel-storage.com/bags"

// Las fotos de estudio con fondo gris claro se aclaran hasta blanco para que el fondo
// desaparezca con mix-blend-multiply y no se vea el recuadro de la foto dentro de la tarjeta.
const GREY_BACKDROP = "brightness-[1.09]"

// Los cuatro bolsos se muestran a la misma escala real. `widthCm` es el ancho que indica la
// ficha del catalogo y `bodyShare` la fraccion del ancho de la foto que ocupa el cuerpo del bolso.
const catalogBags = [
  {
    brand: "Chanel",
    model: "Chevron Sequin O-Case",
    image: `${BAG_IMAGES}/1794953402084-IMG-1056-cat-OLoY5aLztL0ig1mcC8VAHnHmpuyIkJ.webp`,
    widthCm: 24,
    bodyShare: 0.76,
    imageClass: GREY_BACKDROP,
  },
  {
    brand: "Saint Laurent",
    model: "Envelope",
    image: `${BAG_IMAGES}/1776865121814-ysl-envelope-en-alquiler-para-bodas-YXxqEikTAp2TBWmsMepBTGYvW84b2I.png`,
    widthCm: 19,
    bodyShare: 0.8,
    // La foto corta la cadena en el borde derecho: se difumina para que no se note el corte.
    imageClass: "[mask-image:linear-gradient(to_right,black_93%,transparent)]",
  },
  {
    brand: "Fendi",
    model: "Baguette",
    image: `${BAG_IMAGES}/1774549294262-alquila-Fendi-Baguette-con-una-membresia-en-marbella--s31woCl2aKmauUTb0Vq9bXXaL3vAff.jpg`,
    widthCm: 27,
    bodyShare: 0.62,
    imageClass: "",
  },
  {
    brand: "Karl Lagerfeld",
    model: "K/Studio",
    image: `${BAG_IMAGES}/1796065860715-IMG-1312-cat-HLo74HVeb7En24LVDFWBzriRusZNbJ.webp`,
    widthCm: 35,
    bodyShare: 0.85,
    imageClass: GREY_BACKDROP,
  },
]

const widestFrameCm = Math.max(...catalogBags.map((bag) => bag.widthCm / bag.bodyShare))

// Posiciones relativas a toda la seccion del hero. Los de la franja central van en px desde
// arriba o abajo para caer en el margen libre del texto a cualquier tamano de ventana, y solo
// se muestran en escritorio: en movil quedarian detras del parrafo.
const sparkles: { style: CSSProperties; desktopOnly?: boolean }[] = [
  { style: { top: "14%", left: "3%", width: 14, height: 14, animationDelay: "0s" } },
  { style: { top: 80, left: "30%", width: 10, height: 10, animationDelay: "2.7s" }, desktopOnly: true },
  { style: { top: "38%", left: "1.5%", width: 9, height: 9, animationDelay: "3.1s" } },
  { style: { top: "68%", left: "1.5%", width: 8, height: 8, animationDelay: "5.1s" } },
  { style: { top: 86, left: "55%", width: 8, height: 8, animationDelay: "4.2s" }, desktopOnly: true },
  { style: { bottom: 20, left: "56%", width: 11, height: 11, animationDelay: "1.3s" }, desktopOnly: true },
  { style: { bottom: "2%", left: "9%", width: 12, height: 12, animationDelay: "2s" } },
  { style: { bottom: 14, left: "40%", width: 9, height: 9, animationDelay: "3.6s" }, desktopOnly: true },
  { style: { top: "19%", right: "2%", width: 12, height: 12, animationDelay: "1.8s" }, desktopOnly: true },
  { style: { top: "56%", right: "1.2%", width: 9, height: 9, animationDelay: "0.6s" } },
  { style: { top: "73%", right: "8%", width: 10, height: 10, animationDelay: "4.8s" }, desktopOnly: true },
  { style: { top: "84%", right: "1.5%", width: 8, height: 8, animationDelay: "2.4s" } },
  { style: { bottom: "2.5%", right: "3.5%", width: 14, height: 14, animationDelay: "0.9s" } },
]

const nights = [
  {
    day: "24",
    month: "Diciembre",
    monthEn: "December",
    occasion: "Nochebuena",
    occasionEn: "Christmas Eve",
    brand: "Chanel",
    model: "Mini Flap Matelassé",
    image: `${BAG_IMAGES}/1776091343988-alquilar-un-chanel-en-marbella-qUDFup4KyGnOCfjcNR4FxSyDdG0CsR.jpeg`,
    // La foto corta la cadena arriba: se difumina para que no se note el corte.
    imageClass: "[mask-image:linear-gradient(to_bottom,transparent,black_12%)]",
    tier: "Privé",
  },
  {
    day: "31",
    month: "Diciembre",
    monthEn: "December",
    occasion: "Nochevieja",
    occasionEn: "New Year's Eve",
    brand: "Chanel",
    model: "Unchained Flap",
    image: `${BAG_IMAGES}/1794996714764-IMG-1020-cat-qZwoS2EJ11cg9WfYBVLummCK0UlwRJ.webp`,
    imageClass: `mix-blend-multiply ${GREY_BACKDROP}`,
    tier: "Privé",
  },
  {
    day: "06",
    month: "Enero",
    monthEn: "January",
    occasion: "Reyes",
    occasionEn: "Three Kings",
    brand: "Dior",
    model: "Saddle",
    image: "/images/dior-saddle-front.jpeg",
    imageClass: "",
    tier: "Privé",
  },
]

const giftFacts = [
  { label: "Formato", labelEn: "Format", value: "Digital", valueEn: "Digital" },
  { label: "Entrega", labelEn: "Delivery", value: "Al momento", valueEn: "Instant" },
]

const footerItems = [
  ["Envío gratis en 24–48 h", "Free shipping in 24–48 h"],
  ["Cambia de bolso cuando quieras", "Change bags whenever you like"],
  ["Certificado de autenticidad", "Certificate of authenticity"],
] as const

function trackEvent(name: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return
  const w = window as unknown as { dataLayer?: unknown[] }
  w.dataLayer = w.dataLayer || []
  w.dataLayer.push({ event: name, ...params })
}

const step = (i: number) => ({ "--nv-i": i }) as CSSProperties

function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<"idle" | "hidden" | "shown">("idle")

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // Lo que ya esta en pantalla al cargar no se oculta: evita un parpadeo.
    if (el.getBoundingClientRect().top < window.innerHeight) return

    setState("hidden")
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("shown")
          observer.disconnect()
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} data-state={state} style={{ transitionDelay: `${delay}ms` }} className={`nv-reveal ${className}`}>
      {children}
    </div>
  )
}

function NavidadHero({ plazo }: { plazo: NavidadPlazo }) {
  useTr()
  return (
    <section className="relative overflow-hidden bg-indigo-dark pt-16 text-white">
      <div aria-hidden="true" className="nv-glow pointer-events-none absolute inset-0">
        {sparkles.map(({ style, desktopOnly }, i) => (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className={`nv-twinkle absolute fill-gold-prive ${desktopOnly ? "hidden md:block" : ""}`}
            style={style}
          >
            <path d="M12 0c.5 7.2 4.3 11 12 12-7.7 1-11.5 4.8-12 12-.5-7.2-4.3-11-12-12 7.7-1 11.5-4.8 12-12z" />
          </svg>
        ))}
      </div>

      <div className="relative mx-auto flex max-w-[96rem] flex-col md:flex-row md:items-stretch md:justify-center md:gap-12 md:px-10 lg:gap-16 lg:px-16">
        <div
          className="nv-rise relative aspect-square max-h-[60svh] w-full md:order-2 md:aspect-auto md:max-h-none md:min-h-[min(80vh,62vw)] md:w-[min(45vh,34.875vw)] md:shrink-0 md:shadow-2xl"
          style={step(2)}
        >
          <HeroVideo />
        </div>

        <div className="relative flex w-full flex-col px-6 pb-12 pt-8 md:order-1 md:w-auto md:min-w-0 md:justify-center md:px-0 md:py-12">
          <h1
            className="nv-rise font-serif text-[clamp(2.75rem,14.5vw,3.5rem)] font-light leading-[0.95] tracking-tight md:whitespace-nowrap md:text-[clamp(3.75rem,9vw,8.5rem)]"
            style={step(1)}
          >
            {tr("Diciembre,", "December,")}
            <span className="block italic text-rose-pastel">{tr("sin elegir.", "why choose?")}</span>
          </h1>

          <p className="nv-rise mt-6 max-w-md text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl" style={step(3)}>
            {tr("Un bolso de diseñador para cada noche de diciembre. O el regalo que no se queda en el armario.", "A designer bag for every night in December. Or the gift that doesn't sit in the wardrobe.")}
          </p>

          <p className="nv-rise mt-3 max-w-md text-pretty text-sm leading-relaxed text-white/70 md:text-base" style={step(3)}>
            {tr("Chanel, Dior, Louis Vuitton, Fendi y más, desde 59 €/mes.", "Chanel, Dior, Louis Vuitton, Fendi and more, from €59/month.")}
          </p>

          <div className="nv-rise mt-6 flex gap-3 md:mt-8" style={step(4)}>
            <a
              href="#para-ti"
              onClick={() => trackEvent("navidad_hero_click", { target: "para_ti" })}
              className="group inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap bg-rose-pastel px-3 py-4 text-xs font-medium uppercase tracking-[0.2em] text-indigo-dark transition hover:bg-white sm:flex-none sm:px-9 sm:tracking-[0.3em]"
            >
              {tr("Para ti", "For you")}
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
            </a>
            <a
              href="#para-regalar"
              onClick={() => trackEvent("navidad_hero_click", { target: "para_regalar" })}
              className="group inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap border border-white/80 px-3 py-4 text-xs font-medium uppercase tracking-[0.2em] text-white transition hover:bg-white hover:text-indigo-dark sm:flex-none sm:px-9 sm:tracking-[0.3em]"
            >
              {tr("Para regalar", "To give")}
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
            </a>
          </div>

          {plazo && (
            <p className="nv-rise mt-4 max-w-md text-pretty text-xs leading-relaxed text-white/70 md:text-sm" style={step(5)}>
              {plazo === "nochebuena"
                ? tr("Pide antes del viernes 18 y lo recibes antes de Nochebuena.", "Order before Friday the 18th and receive it before Christmas Eve.")
                : tr("Pide antes del lunes 28 y lo recibes antes de Nochevieja.", "Order before Monday the 28th and receive it before New Year's Eve.")}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function CatalogRow() {
  useTr()
  return (
    <section aria-labelledby="nv-catalogo" className="bg-white px-6 py-10 md:px-10 md:py-16 lg:px-16">
      <h2 id="nv-catalogo" className="sr-only">
        {tr("Bolsos del catálogo", "Bags from the catalogue")}
      </h2>
      <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
        {catalogBags.map((bag, i) => (
            <li key={bag.model}>
              <Reveal delay={i * 90} className="h-full">
                <figure className="group h-full bg-rose-nude text-indigo-dark">
                  <div className="relative aspect-square overflow-hidden">
                    {/* El multiply va en el contenedor escalado: un transform aisla la mezcla de sus hijos. */}
                    <div
                      className="absolute inset-0 mix-blend-multiply"
                      style={{ transform: `scale(${bag.widthCm / bag.bodyShare / widestFrameCm})` }}
                    >
                      <Image
                        src={bag.image}
                        alt={`${bag.brand} ${bag.model}`}
                        fill
                        sizes="(max-width: 768px) 45vw, 22vw"
                        className={`object-contain transition-transform duration-700 group-hover:scale-105 ${bag.imageClass}`}
                      />
                    </div>
                  </div>
                <figcaption className="px-3 pb-5 pt-2 text-center md:pb-7">
                  <span className={`block text-indigo-dark/60 ${EYEBROW}`}>{bag.brand}</span>
                  <span className="mt-1 block font-serif text-lg italic md:text-2xl">{bag.model}</span>
                </figcaption>
              </figure>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  )
}

function BrandMarquee() {
  useTr()
  return (
    <div className="overflow-hidden bg-rose-pastel py-4 md:py-6">
      <p className="sr-only">{tr("Marcas disponibles:", "Brands available:")}{" "}{brands.join(", ")}.</p>
      <div className="nv-marquee" aria-hidden="true">
        {[...brands, ...brands].map((brand, i) => (
          <span key={`${brand}-${i}`} className="flex items-center whitespace-nowrap font-serif text-2xl italic text-indigo-dark md:text-4xl">
            {brand}
            <span className="mx-6 h-1.5 w-1.5 rotate-45 bg-indigo-dark/50 md:mx-10" />
          </span>
        ))}
      </div>
    </div>
  )
}

function Agenda() {
  useTr()
  return (
    <section className="overflow-hidden bg-rose-nude py-16 text-indigo-dark md:py-24">
      <div className="mx-auto max-w-7xl md:px-10 lg:px-16">
        <Reveal className="mb-10 flex flex-col gap-5 px-6 md:mb-14 md:flex-row md:items-end md:justify-between md:gap-12 md:px-0">
          <div>
            <p className={`mb-4 text-indigo-dark/60 ${EYEBROW}`}>{tr("La agenda de diciembre", "The December diary")}</p>
            <h2 className="text-balance font-serif text-4xl font-light leading-[1.05] md:text-6xl">
              {tr("Un bolso para", "A bag for")}{" "}<span className="italic">{tr("cada noche.", "every night.")}</span>
            </h2>
          </div>
          <div className="max-w-md md:pb-2">
            <p className="text-pretty text-base leading-relaxed text-indigo-dark/70">
              {tr("Tú pones el plan y eliges el bolso. Te lo enviamos a casa, lo llevas esa noche y lo cambias por el siguiente cuando quieras.", "You make the plan and choose the bag. We send it to your home, you carry it that night and swap it for the next one whenever you like.")}
            </p>
            <p className="mt-4 text-pretty font-serif text-lg leading-snug md:text-xl">
              {tr("Un bolso para cada noche con Petite: 19,99 €/mes sin permanencia + un Pase de Bolso de 7 días desde 52 €.", "A bag for every night with Petite: €19.99/month with no minimum term + a 7-day Bag Pass from €52.")}
            </p>
            <Link
              href="/catalog"
              onClick={() => trackEvent("navidad_agenda_click", { target: "catalog" })}
              className="group mt-6 inline-flex items-center justify-center gap-2 bg-indigo-dark px-7 py-4 text-xs font-medium uppercase tracking-[0.25em] text-white transition hover:bg-indigo-dark/85"
            >
              {tr("Elegir mi bolso para esa noche", "Choose my bag for that night")}
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>

        <div className="nv-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 lg:grid-cols-4 lg:pb-12">
          {nights.map((night, i) => (
            <Reveal key={night.day} delay={i * 90} className="w-[78%] shrink-0 snap-center md:w-auto lg:even:translate-y-12">
              <article className="group flex h-full flex-col bg-white p-5 shadow-[0_30px_60px_-40px_rgba(26,26,75,0.45)] md:p-6">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-serif text-7xl leading-[0.85] md:text-8xl">{night.day}</p>
                  <p className={`pt-1 text-right text-gold-prive ${EYEBROW}`}>{tr(night.month, night.monthEn)}</p>
                </div>
                <p className="mt-3 font-serif text-2xl italic text-indigo-dark/75">{tr(night.occasion, night.occasionEn)}</p>
                <div className="relative my-4 aspect-square overflow-hidden">
                  <Image
                    src={night.image}
                    alt={`${night.brand} ${night.model}`}
                    fill
                    sizes="(max-width: 768px) 78vw, (max-width: 1024px) 45vw, 22vw"
                    className={`object-contain transition-transform duration-700 group-hover:scale-105 ${night.imageClass}`}
                  />
                </div>
                <div className="mt-auto border-t border-indigo-dark/10 pt-4">
                  <p className={`text-indigo-dark/60 ${EYEBROW}`}>{night.brand}</p>
                  <p className="mt-1 font-serif text-xl">{night.model}</p>
                  <p className={`mt-2 text-gold-prive ${EYEBROW}`}>{tr("Pase", "")}{" "}{night.tier}{" "}{tr("· 7 días", "Pass · 7 days")}</p>
                </div>
              </article>
            </Reveal>
          ))}

          <Reveal delay={nights.length * 90} className="w-[78%] shrink-0 snap-center md:w-auto lg:even:translate-y-12">
            <a
              href="#para-ti"
              onClick={() => trackEvent("navidad_agenda_click", { target: "para_ti" })}
              className="group relative flex h-full min-h-[26rem] flex-col justify-end overflow-hidden bg-indigo-dark p-6 text-white"
            >
              <Image
                src="/images/luxury-closet-hero.jpg"
                alt={tr("Armario con bolsos de lujo de distintas marcas", "Wardrobe with luxury bags from different brands")}
                fill
                sizes="(max-width: 768px) 78vw, (max-width: 1024px) 45vw, 22vw"
                className="object-cover opacity-70 transition-transform duration-700 group-hover:scale-105"
              />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-indigo-dark via-indigo-dark/70 to-indigo-dark/10" />
              <span className={`relative mb-3 text-gold-prive ${EYEBROW}`}>{tr("Y el resto del año", "And the rest of the year")}</span>
              <span className="relative mb-6 font-serif text-3xl font-light leading-tight">
                {tr("Un armario", "A whole")}{" "}<span className="italic">{tr("entero", "wardrobe")}</span>{" "}{tr("para elegir.", "to choose from.")}
              </span>
              <span className="relative inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.3em]">
                {tr("Elegir membresía", "Choose membership")}
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </span>
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

function Cupon() {
  useTr()
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(CODIGO_DESCUENTO)
    setCopied(true)
    trackEvent("copy_discount_code", { code: CODIGO_DESCUENTO, page: "navidad" })
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section id="para-ti" className="scroll-mt-24 bg-white px-6 pt-16 md:px-10 md:pt-24">
      <Reveal className="mx-auto max-w-4xl">
        <p className={`mb-6 text-center text-indigo-dark/60 ${EYEBROW}`}>{tr("Para ti · Oferta de Navidad", "For you · Christmas offer")}</p>

        <div className="relative flex flex-col bg-indigo-dark text-white shadow-[0_40px_80px_-40px_rgba(26,26,75,0.6)] sm:flex-row">
          <div className="flex flex-col items-center justify-center px-8 py-9 text-center sm:w-2/5 md:py-12">
            <p className="font-serif text-7xl leading-none text-rose-pastel md:text-8xl">
              −50<span className="text-4xl md:text-5xl">%</span>
            </p>
            <p className={`mt-4 text-white/80 ${EYEBROW}`}>{tr("En tu primer mes", "On your first month")}</p>
          </div>

          <div aria-hidden="true" className="relative h-0 border-t border-dashed border-gold-prive/70 sm:h-auto sm:w-0 sm:border-l sm:border-t-0">
            <span className="absolute -left-3 top-0 h-6 w-6 -translate-y-1/2 rounded-full bg-white sm:-top-3 sm:left-0 sm:-translate-x-1/2 sm:translate-y-0" />
            <span className="absolute -right-3 top-0 h-6 w-6 -translate-y-1/2 rounded-full bg-white sm:-bottom-3 sm:left-0 sm:right-auto sm:top-auto sm:-translate-x-1/2 sm:translate-y-0" />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-9 text-center sm:items-start sm:px-12 sm:text-left md:py-12">
            <p className={`text-gold-prive ${EYEBROW}`}>{tr("Código de Navidad", "Christmas code")}</p>
            <p className="font-serif text-xl leading-snug text-white/90 md:text-2xl">
              {tr("Primer mes al 50 % con", "First month 50% off with")}
              <span className="mt-2 block text-4xl tracking-[0.2em] text-white md:text-5xl">{CODIGO_DESCUENTO}</span>
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 border border-white/70 px-5 py-3 text-[11px] font-medium uppercase tracking-[0.25em] transition hover:bg-white hover:text-indigo-dark"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span aria-live="polite">{copied ? tr("Copiado", "Copied") : tr("Copiar código", "Copy code")}</span>
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

// Solo se muestra mientras dura la promoción; se comprueba en el navegador porque la página se genera antes.
function GiftPromoNote() {
  useTr()
  const [active, setActive] = useState(false)
  useEffect(() => setActive(giftCardPrice(10000, new Date()).promoId !== null), [])
  if (!active) return null
  return (
    <p className="mb-4 inline-block bg-rose-pastel px-4 py-2 text-xs font-medium uppercase tracking-[0.2em] text-indigo-dark">
      {tr("Gift Card -", "Gift Card -")}{GIFT_CARD_PROMO.percent}{" "}{tr("% hasta Reyes", "% until 6 January")}
    </p>
  )
}

function ParaRegalar({ promoReyes }: { promoReyes: boolean }) {
  useTr()
  const facts = [
    ...giftFacts,
    promoReyes
      ? { label: "Disponible", labelEn: "Available", value: "Hasta Reyes", valueEn: "Until 6 January" }
      : { label: "Disponible", labelEn: "Available", value: "Todo el año", valueEn: "All year" },
  ]
  return (
    <section id="para-regalar" className="scroll-mt-20 overflow-hidden bg-indigo-dark text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-14 px-6 py-20 md:flex-row md:gap-16 md:px-10 md:py-28 lg:gap-24">
        <Reveal className="relative w-full max-w-[17rem] shrink-0 md:w-[36%] md:max-w-none">
          <span aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-4 rotate-3 border border-gold-prive/70" />
          <div className="relative aspect-[1092/1282] -rotate-3 overflow-hidden shadow-2xl">
            <Image
              src="https://h0ayghjex33jktep.public.blob.vercel-storage.com/blog-images/giftcard%20sp.png"
              alt={tr("Gift Card de Semzo Privé en su estuche azul marino sobre satén dorado", "Semzo Privé Gift Card in its navy blue case on golden satin")}
              fill
              sizes="(max-width: 768px) 70vw, 36vw"
              className="object-cover"
            />
          </div>
        </Reveal>

        <Reveal delay={120} className="flex flex-col items-start">
          <p className={`mb-5 flex items-center gap-3 text-gold-prive ${EYEBROW}`}>
            <span aria-hidden="true" className="h-px w-10 bg-gold-prive" />
            {tr("Para regalar", "To give")}
          </p>
          <h2 className="mb-6 text-balance font-serif text-4xl font-light leading-[1.05] md:text-5xl lg:text-6xl">
            {tr("El regalo que", "The gift that")}{" "}<span className="italic text-rose-pastel">{tr("no se queda", "doesn't sit")}</span>{" "}{tr("en el armario.", "in the wardrobe.")}
          </h2>
          <p className="mb-3 text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl">
            {tr("Regala un mes de L'Essentiel, Signature o Privé.", "Give a month of L'Essentiel, Signature or Privé.")}
          </p>
          <GiftPromoNote />
          <p className="mb-8 max-w-md text-pretty text-sm leading-relaxed text-white/70 md:text-base">
            {tr("Ella elige el bolso de lujo que quiere llevar, se lo enviamos a casa y lo cambia cuando quiera.", "She chooses the luxury bag she wants to carry, we send it to her home and she changes it whenever she likes.")}
          </p>

          <dl className="mb-9 grid w-full max-w-lg grid-cols-3 divide-x divide-white/15 border-y border-white/15 py-5">
            {facts.map((fact) => (
              <div key={fact.label} className="px-3 first:pl-0 md:px-5">
                <dt className="text-[10px] font-medium uppercase tracking-[0.25em] text-gold-prive">{tr(fact.label, fact.labelEn)}</dt>
                <dd className="mt-1 font-serif text-base md:text-lg">{tr(fact.value, fact.valueEn)}</dd>
              </div>
            ))}
          </dl>

          <Link
            href="/gift-cards"
            onClick={() => trackEvent("cta_gift_card_click", { page: "navidad" })}
            className="group inline-flex items-center justify-center gap-2 bg-rose-pastel px-9 py-4 text-xs font-medium uppercase tracking-[0.3em] text-indigo-dark transition hover:bg-white"
          >
            {tr("Regalar una Gift Card", "Give a Gift Card")}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

function FechasEntrega({ plazo, promoReyes }: { plazo: NavidadPlazo; promoReyes: boolean }) {
  useTr()
  if (!plazo && !promoReyes) return null
  const dos = Boolean(plazo) && promoReyes
  return (
    <section className="bg-rose-nude text-indigo-dark">
      <div className="mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-12">
        <p className={`mb-7 text-center text-indigo-dark/70 md:mb-8 ${EYEBROW}`}>{tr("Fechas de entrega", "Delivery dates")}</p>

        <div className={dos ? "grid gap-8 md:grid-cols-2 md:gap-0 md:divide-x md:divide-indigo-dark/15" : "flex justify-center"}>
          {plazo && (
            <Reveal className={`flex items-center gap-6 lg:gap-8 ${dos ? "md:pr-10" : ""}`}>
              <p className="font-serif text-6xl leading-[0.8] lg:text-7xl">{plazo === "nochebuena" ? "18" : "28"}</p>
              <div>
                <p className={`mb-2 text-indigo-dark/70 ${EYEBROW}`}>{tr("Tu bolso", "Your bag")}</p>
                <p className="text-pretty font-serif text-xl leading-snug lg:text-2xl">
                  {tr("Pide antes del", "Order before")}{" "}
                  <span className="italic">{plazo === "nochebuena" ? tr("viernes 18", "Friday the 18th") : tr("lunes 28", "Monday the 28th")}</span>{" "}
                  {plazo === "nochebuena"
                    ? tr("y lo recibes antes de Nochebuena.", "and receive it before Christmas Eve.")
                    : tr("y lo recibes antes de Nochevieja.", "and receive it before New Year's Eve.")}
                </p>
              </div>
            </Reveal>
          )}

          {promoReyes && (
            <Reveal delay={120} className={`flex items-center gap-6 lg:gap-8 ${dos ? "md:pl-10" : ""}`}>
              <p className="font-serif text-6xl leading-[0.8] lg:text-7xl">6</p>
              <div>
                <p className={`mb-2 text-indigo-dark/70 ${EYEBROW}`}>{tr("Gift Card digital", "Digital Gift Card")}</p>
                <p className="text-pretty font-serif text-xl leading-snug lg:text-2xl">
                  {tr("Al momento,", "Instantly,")}{" "}<span className="italic">{tr("hasta Reyes.", "until 6 January.")}</span>
                </p>
              </div>
            </Reveal>
          )}
        </div>

        {plazo === "nochebuena" && (
          <Reveal className="mt-8 border-t border-indigo-dark/15 pt-7 md:mt-10 md:pt-8">
            <p className="text-pretty text-center font-serif text-lg leading-snug lg:text-xl">
              {tr("Pase para Nochebuena: pide antes del", "Pass for Christmas Eve: order before")}{" "}<span className="italic">{tr("viernes 18", "Friday the 18th")}</span>.
              <span aria-hidden="true" className="mx-3 hidden text-gold-prive md:inline">
                ·
              </span>
              <br className="md:hidden" />
              {tr("Pase para Nochevieja: pide antes del", "Pass for New Year's Eve: order before")}{" "}<span className="italic">{tr("lunes 28", "Monday the 28th")}</span>.
            </p>
          </Reveal>
        )}
      </div>
    </section>
  )
}

function CierreFinal() {
  useTr()
  return (
    <section className="relative flex min-h-[32rem] items-center overflow-hidden bg-indigo-dark text-white md:min-h-[38rem]">
      <Image
        src="/images/hero-luxury-bags-flatlay.jpeg"
        alt={tr("Bolsos de lujo de Chanel, Dior y Bottega Veneta", "Luxury bags by Chanel, Dior and Bottega Veneta")}
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-indigo-dark/80" />

      <Reveal className="relative mx-auto flex max-w-3xl flex-col items-center px-6 py-20 text-center">
        <p className={`mb-6 text-white/80 ${EYEBROW}`}>{tr("Alquiler de bolsos de lujo por membresía", "Luxury bag rental by membership")}</p>
        <h2 className="nv-headline-shadow mb-6 text-balance font-serif text-5xl font-light leading-[0.95] md:text-7xl">
          {tr("Diciembre,", "December,")}{" "}<span className="italic text-rose-pastel">{tr("sin elegir.", "why choose?")}</span>
        </h2>
        <p className="mb-9 text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl">
          {tr("Primer mes al 50 % con", "First month 50% off with")}{" "}<span className="font-bold tracking-[0.15em] text-rose-pastel">{CODIGO_DESCUENTO}</span>
        </p>
        <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <a
            href="#para-ti"
            onClick={() => trackEvent("navidad_final_click", { target: "para_ti" })}
            className="group inline-flex items-center justify-center gap-2 bg-rose-pastel px-9 py-4 text-xs font-medium uppercase tracking-[0.3em] text-indigo-dark transition hover:bg-white"
          >
            {tr("Elegir membresía", "Choose membership")}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </a>
          <Link
            href="/gift-cards"
            onClick={() => trackEvent("cta_gift_card_click", { page: "navidad", position: "final" })}
            className="group inline-flex items-center justify-center gap-2 border border-white/80 px-9 py-4 text-xs font-medium uppercase tracking-[0.3em] text-white transition hover:bg-white hover:text-indigo-dark"
          >
            {tr("Regalar una Gift Card", "Give a Gift Card")}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </Link>
        </div>
      </Reveal>
    </section>
  )
}

export default function NavidadClient({ plazo, promoReyes }: { plazo: NavidadPlazo; promoReyes: boolean }) {
  useTr()
  return (
    <main className="min-h-screen bg-white text-indigo-dark">
      <LpHeader />
      <NavidadHero plazo={plazo} />
      <BrandMarquee />
      <CatalogRow />
      <Agenda />

      <Cupon />
      <MembershipSection />

      <ParaRegalar promoReyes={promoReyes} />
      <FechasEntrega plazo={plazo} promoReyes={promoReyes} />

      <div className="bg-white">
        <HowItWorks />
      </div>

      <CierreFinal />

      <section className="border-b border-indigo-dark/10 bg-white">
        <ul className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-y-2 px-6 py-6 text-center md:flex-row md:gap-x-8 md:px-10">
          {footerItems.map(([label, labelEn], i) => (
            <li key={label} className="flex items-center gap-x-8 text-[11px] uppercase tracking-[0.25em] text-indigo-dark/70">
              {tr(label, labelEn)}
              {i < footerItems.length - 1 ? (
                <span aria-hidden="true" className="hidden text-gold-prive md:inline">
                  ·
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <footer className="bg-rose-nude px-6 py-5 text-center md:px-10">
        <p className="text-xs text-indigo-dark/60">© {new Date().getFullYear()}{" "}{tr("Semzo Privé. Todos los derechos reservados.", "Semzo Privé. All rights reserved.")}</p>
      </footer>
    </main>
  )
}
