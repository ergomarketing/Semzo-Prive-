"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { ArrowRight, Check, Copy } from "lucide-react"
import LpHeader from "../lp/lp-header"
import MembershipSection from "../components/membership-section"
import HowItWorks from "../components/how-it-works"
import "./navidad.css"

const CODIGO_DESCUENTO = "PRIVE50"
const VIDEO_MP4 = "https://h0ayghjex33jktep.public.blob.vercel-storage.com/publicidad/navidad_hero_web.mp4"
const VIDEO_WEBM = "/videos/navidad_hero_web.webm"

const EYEBROW = "text-[10px] font-medium uppercase tracking-[0.25em] md:text-xs md:tracking-[0.35em]"

const brands = [
  "Chanel",
  "Christian Dior",
  "Louis Vuitton",
  "Fendi",
  "Prada",
  "Loewe",
  "Hermès",
  "Gucci",
  "Celine",
  "Bottega Veneta",
  "Saint Laurent",
  "Goyard",
  "Burberry",
]

const heroBags = [
  { brand: "Chanel", model: "Classic Flap", image: "/images/chanel-classic-flap-front.jpeg" },
  { brand: "Dior", model: "Lady Dior", image: "/images/lady-dior-front.jpeg" },
  { brand: "Dior", model: "Saddle", image: "/images/dior-saddle-front.jpeg" },
]

const nights = [
  { day: "24", month: "Diciembre", occasion: "Nochebuena", brand: "Dior", model: "Lady Dior", image: "/images/lady-dior-front.jpeg" },
  {
    day: "31",
    month: "Diciembre",
    occasion: "Nochevieja",
    brand: "Chanel",
    model: "Classic Flap",
    image: "/images/chanel-classic-flap-front.jpeg",
  },
  { day: "06", month: "Enero", occasion: "Reyes", brand: "Dior", model: "Saddle", image: "/images/dior-saddle-front.jpeg" },
]

const giftFacts = [
  { label: "Formato", value: "Digital" },
  { label: "Entrega", value: "Al momento" },
  { label: "Disponible", value: "Hasta el 24" },
]

const footerItems = ["Envío gratis en 24–48 h", "Cambia de bolso cuando quieras", "Certificado de autenticidad"]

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

function Seal() {
  return (
    <a
      href="#para-ti"
      onClick={() => trackEvent("navidad_hero_click", { target: "sello_descuento" })}
      aria-label={`Primer mes al 50 % con el código ${CODIGO_DESCUENTO}`}
      className="relative flex h-full w-full items-center justify-center rounded-full bg-rose-pastel text-indigo-dark shadow-2xl transition-transform duration-300 hover:scale-105"
    >
      <svg viewBox="0 0 120 120" className="nv-spin absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <path id="nv-seal-path" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
        </defs>
        <text fill="currentColor" fontSize="9" fontWeight="600" letterSpacing="2">
          <textPath href="#nv-seal-path" textLength="276">
            {`PRIMER MES · CÓDIGO ${CODIGO_DESCUENTO} · `}
          </textPath>
        </text>
      </svg>
      <span className="font-serif text-2xl leading-none md:text-4xl">
        −50<span className="text-sm md:text-xl">%</span>
      </span>
    </a>
  )
}

function BagPolaroid({ bag, rotate, delay }: { bag: (typeof heroBags)[number]; rotate: number; delay: number }) {
  return (
    <figure
      className="nv-float bg-white p-2 pb-3 text-indigo-dark shadow-2xl"
      style={{ "--nv-rot": `${rotate}deg`, "--nv-delay": `${delay}s` } as CSSProperties}
    >
      <div className="relative aspect-square overflow-hidden">
        <Image src={bag.image} alt={`${bag.brand} ${bag.model}`} fill sizes="180px" className="object-cover" />
      </div>
      <figcaption className="px-1 pt-2">
        <span className="block text-[9px] font-medium uppercase tracking-[0.3em] text-indigo-dark/60">{bag.brand}</span>
        <span className="block font-serif text-base italic leading-tight lg:text-lg">{bag.model}</span>
      </figcaption>
    </figure>
  )
}

function NavidadHero() {
  return (
    <section className="relative overflow-hidden bg-indigo-dark pt-20 text-white">
      <div className="relative mx-auto flex min-h-[calc(100svh-5rem)] max-w-7xl flex-col md:min-h-0 md:flex-row md:items-center md:gap-8 md:px-10 lg:px-16">
        <div className="absolute inset-0 md:relative md:inset-auto md:order-2 md:shrink-0 md:py-12 md:pr-4">
          <div className="nv-rise relative h-full md:aspect-[9/16] md:h-[min(72svh,680px,58vw)]" style={step(2)}>
            <span
              aria-hidden="true"
              className="absolute inset-0 hidden translate-x-4 translate-y-4 border border-gold-prive/70 md:block"
            />
            <video
              className="relative h-full w-full object-cover object-top"
              autoPlay
              muted
              loop
              playsInline
              poster="/images/navidad_hero_poster.jpg"
              aria-hidden="true"
            >
              <source src={VIDEO_WEBM} type="video/webm" />
              <source src={VIDEO_MP4} type="video/mp4" />
            </video>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(to_top,#1a1a4b_0%,rgba(26,26,75,0.88)_36%,rgba(26,26,75,0.3)_60%,transparent_78%)] md:bg-[linear-gradient(to_right,rgba(26,26,75,0.55),transparent_45%)]"
            />

            <div className="nv-rise absolute -left-12 bottom-12 hidden w-28 md:block lg:-left-28 lg:bottom-16 lg:w-44" style={step(5)}>
              <BagPolaroid bag={heroBags[0]} rotate={-6} delay={0} />
            </div>
            <div className="nv-rise absolute -right-6 top-16 hidden w-24 md:block lg:-right-12 lg:top-20 lg:w-36" style={step(6)}>
              <BagPolaroid bag={heroBags[1]} rotate={5} delay={1.5} />
            </div>
            <div
              className="nv-rise absolute right-3 top-3 h-[4.5rem] w-[4.5rem] md:-bottom-8 md:-right-4 md:top-auto md:h-28 md:w-28 lg:h-32 lg:w-32"
              style={step(7)}
            >
              <Seal />
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-1 flex-col justify-end px-6 pb-8 pt-64 md:order-1 md:min-w-0 md:justify-center md:px-0 md:py-16">
          <p className={`nv-rise mb-5 flex items-center gap-3 text-white/85 ${EYEBROW}`} style={step(0)}>
            <span aria-hidden="true" className="h-px w-6 shrink-0 bg-gold-prive md:w-10" />
            Alquiler de bolsos de lujo · Navidad
          </p>

          <h1
            className="nv-rise nv-headline-shadow font-serif text-[clamp(2.75rem,14.5vw,3.5rem)] font-light leading-[0.92] tracking-tight md:whitespace-nowrap md:text-[clamp(4.5rem,9.6vw,8.75rem)]"
            style={step(1)}
          >
            Diciembre,
            <span className="block italic text-rose-pastel md:pl-[1.5em]">sin elegir.</span>
          </h1>

          <p
            className="nv-rise mt-6 max-w-md text-pretty font-serif text-lg leading-relaxed text-white/90 md:max-w-sm md:text-xl lg:max-w-md"
            style={step(3)}
          >
            Un bolso para cada noche de diciembre. O el regalo que no se queda en el armario.
          </p>

          <p
            className="nv-rise mt-3 max-w-md text-pretty text-sm leading-relaxed text-white/70 md:max-w-sm md:text-base lg:max-w-md"
            style={step(3)}
          >
            Chanel, Dior, Louis Vuitton y más con tu membresía, desde 59 €/mes. Lo usas, lo devuelves y eliges el
            siguiente.
          </p>

          <div className="nv-rise mt-5 flex items-center gap-3 md:hidden" style={step(4)}>
            <div className="flex">
              {heroBags.map((bag) => (
                <span
                  key={bag.model}
                  className="relative -ml-3 h-11 w-11 overflow-hidden rounded-full border-2 border-indigo-dark bg-white first:ml-0"
                >
                  <Image src={bag.image} alt={`${bag.brand} ${bag.model}`} fill sizes="44px" className="object-cover" />
                </span>
              ))}
            </div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-white/80">Chanel · Dior y más</span>
          </div>

          <div className="nv-rise mt-6 flex gap-3 md:mt-8" style={step(4)}>
            <a
              href="#para-ti"
              onClick={() => trackEvent("navidad_hero_click", { target: "para_ti" })}
              className="group inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap bg-rose-pastel px-3 py-4 text-xs font-medium uppercase tracking-[0.2em] text-indigo-dark transition hover:bg-white sm:flex-none sm:px-9 sm:tracking-[0.3em]"
            >
              Para ti
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
            </a>
            <a
              href="#para-regalar"
              onClick={() => trackEvent("navidad_hero_click", { target: "para_regalar" })}
              className="group inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap border border-white/80 px-3 py-4 text-xs font-medium uppercase tracking-[0.2em] text-white transition hover:bg-white hover:text-indigo-dark sm:flex-none sm:px-9 sm:tracking-[0.3em]"
            >
              Para regalar
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

function BrandMarquee() {
  return (
    <div className="overflow-hidden bg-rose-pastel py-4 md:py-6">
      <p className="sr-only">Marcas disponibles: {brands.join(", ")}.</p>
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
  return (
    <section className="overflow-hidden bg-rose-nude py-16 text-indigo-dark md:py-24">
      <div className="mx-auto max-w-7xl md:px-10 lg:px-16">
        <Reveal className="mb-10 flex flex-col gap-5 px-6 md:mb-14 md:flex-row md:items-end md:justify-between md:gap-12 md:px-0">
          <div>
            <p className={`mb-4 text-indigo-dark/60 ${EYEBROW}`}>La agenda de diciembre</p>
            <h2 className="text-balance font-serif text-4xl font-light leading-[1.05] md:text-6xl">
              Un bolso para <span className="italic">cada noche.</span>
            </h2>
          </div>
          <p className="max-w-md text-pretty text-base leading-relaxed text-indigo-dark/70 md:pb-2">
            Tú pones el plan y eliges el bolso. Te lo enviamos a casa, lo llevas esa noche y lo cambias por el siguiente
            cuando quieras.
          </p>
        </Reveal>

        <div className="nv-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 lg:grid-cols-4 lg:pb-12">
          {nights.map((night, i) => (
            <Reveal key={night.day} delay={i * 90} className="w-[78%] shrink-0 snap-center md:w-auto lg:even:translate-y-12">
              <article className="group flex h-full flex-col bg-white p-5 shadow-[0_30px_60px_-40px_rgba(26,26,75,0.45)] md:p-6">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-serif text-7xl leading-[0.85] md:text-8xl">{night.day}</p>
                  <p className={`pt-1 text-right text-gold-prive ${EYEBROW}`}>{night.month}</p>
                </div>
                <p className="mt-3 font-serif text-2xl italic text-indigo-dark/75">{night.occasion}</p>
                <div className="relative my-4 aspect-square overflow-hidden">
                  <Image
                    src={night.image}
                    alt={`${night.brand} ${night.model}`}
                    fill
                    sizes="(max-width: 768px) 78vw, (max-width: 1024px) 45vw, 22vw"
                    className="object-contain transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="mt-auto border-t border-indigo-dark/10 pt-4">
                  <p className={`text-indigo-dark/60 ${EYEBROW}`}>{night.brand}</p>
                  <p className="mt-1 font-serif text-xl">{night.model}</p>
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
                alt="Armario con bolsos de lujo de distintas marcas"
                fill
                sizes="(max-width: 768px) 78vw, (max-width: 1024px) 45vw, 22vw"
                className="object-cover opacity-70 transition-transform duration-700 group-hover:scale-105"
              />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-indigo-dark via-indigo-dark/70 to-indigo-dark/10" />
              <span className={`relative mb-3 text-gold-prive ${EYEBROW}`}>Y el resto del año</span>
              <span className="relative mb-6 font-serif text-3xl font-light leading-tight">
                Un armario <span className="italic">entero</span> para elegir.
              </span>
              <span className="relative inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.3em]">
                Elegir membresía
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
        <p className={`mb-6 text-center text-indigo-dark/60 ${EYEBROW}`}>Para ti · Oferta de Navidad</p>

        <div className="relative flex flex-col bg-indigo-dark text-white shadow-[0_40px_80px_-40px_rgba(26,26,75,0.6)] sm:flex-row">
          <div className="flex flex-col items-center justify-center px-8 py-9 text-center sm:w-2/5 md:py-12">
            <p className="font-serif text-7xl leading-none text-rose-pastel md:text-8xl">
              −50<span className="text-4xl md:text-5xl">%</span>
            </p>
            <p className={`mt-4 text-white/80 ${EYEBROW}`}>En tu primer mes</p>
          </div>

          <div aria-hidden="true" className="relative h-0 border-t border-dashed border-gold-prive/70 sm:h-auto sm:w-0 sm:border-l sm:border-t-0">
            <span className="absolute -left-3 top-0 h-6 w-6 -translate-y-1/2 rounded-full bg-white sm:-top-3 sm:left-0 sm:-translate-x-1/2 sm:translate-y-0" />
            <span className="absolute -right-3 top-0 h-6 w-6 -translate-y-1/2 rounded-full bg-white sm:-bottom-3 sm:left-0 sm:right-auto sm:top-auto sm:-translate-x-1/2 sm:translate-y-0" />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-9 text-center sm:items-start sm:px-12 sm:text-left md:py-12">
            <p className={`text-gold-prive ${EYEBROW}`}>Código de Navidad</p>
            <p className="font-serif text-4xl tracking-[0.2em] md:text-5xl">{CODIGO_DESCUENTO}</p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 border border-white/70 px-5 py-3 text-[11px] font-medium uppercase tracking-[0.25em] transition hover:bg-white hover:text-indigo-dark"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span aria-live="polite">{copied ? "Copiado" : "Copiar código"}</span>
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function ParaRegalar() {
  return (
    <section id="para-regalar" className="scroll-mt-20 overflow-hidden bg-indigo-dark text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-14 px-6 py-20 md:flex-row md:gap-16 md:px-10 md:py-28 lg:gap-24">
        <Reveal className="relative w-full max-w-[17rem] shrink-0 md:w-[36%] md:max-w-none">
          <span aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-4 rotate-3 border border-gold-prive/70" />
          <div className="relative aspect-[818/1024] -rotate-3 overflow-hidden shadow-2xl">
            <Image
              src="/images/gift-card-semzo.jpg"
              alt="Gift Card de Semzo Privé con el monograma dorado y lazo rosa"
              fill
              sizes="(max-width: 768px) 70vw, 36vw"
              className="object-cover"
            />
          </div>
        </Reveal>

        <Reveal delay={120} className="flex flex-col items-start">
          <p className={`mb-5 flex items-center gap-3 text-gold-prive ${EYEBROW}`}>
            <span aria-hidden="true" className="h-px w-10 bg-gold-prive" />
            Para regalar
          </p>
          <h2 className="mb-6 text-balance font-serif text-4xl font-light leading-[1.05] md:text-5xl lg:text-6xl">
            El regalo que <span className="italic text-rose-pastel">no se queda</span> en el armario.
          </h2>
          <p className="mb-3 text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl">
            {"Regala un mes de L'Essentiel, Signature o Privé."}
          </p>
          <p className="mb-8 max-w-md text-pretty text-sm leading-relaxed text-white/70 md:text-base">
            Ella elige el bolso de lujo que quiere llevar, se lo enviamos a casa y lo cambia cuando quiera.
          </p>

          <dl className="mb-9 grid w-full max-w-lg grid-cols-3 divide-x divide-white/15 border-y border-white/15 py-5">
            {giftFacts.map((fact) => (
              <div key={fact.label} className="px-3 first:pl-0 md:px-5">
                <dt className="text-[10px] font-medium uppercase tracking-[0.25em] text-gold-prive">{fact.label}</dt>
                <dd className="mt-1 font-serif text-base md:text-lg">{fact.value}</dd>
              </div>
            ))}
          </dl>

          <Link
            href="/gift-cards"
            onClick={() => trackEvent("cta_gift_card_click", { page: "navidad" })}
            className="group inline-flex items-center justify-center gap-2 bg-rose-pastel px-9 py-4 text-xs font-medium uppercase tracking-[0.3em] text-indigo-dark transition hover:bg-white"
          >
            Regalar una Gift Card
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

function FechasEntrega() {
  return (
    <section className="bg-rose-pastel text-indigo-dark">
      <div className="mx-auto max-w-6xl px-6 py-14 md:px-10 md:py-20">
        <p className={`mb-10 text-center text-indigo-dark/70 md:mb-14 ${EYEBROW}`}>Fechas de entrega</p>

        <div className="grid gap-10 md:grid-cols-2 md:gap-0 md:divide-x md:divide-indigo-dark/20">
          <Reveal className="flex items-center gap-6 md:pr-10 lg:gap-8">
            <p className="font-serif text-8xl leading-[0.8] lg:text-9xl">19</p>
            <div>
              <p className={`mb-2 text-indigo-dark/70 ${EYEBROW}`}>Tu bolso</p>
              <p className="text-pretty font-serif text-xl leading-snug lg:text-2xl">
                Pide antes del <span className="italic">viernes 19</span> y lo recibes antes de Nochebuena.
              </p>
            </div>
          </Reveal>

          <Reveal delay={120} className="flex items-center gap-6 md:pl-10 lg:gap-8">
            <p className="font-serif text-8xl leading-[0.8] lg:text-9xl">24</p>
            <div>
              <p className={`mb-2 text-indigo-dark/70 ${EYEBROW}`}>Gift Card digital</p>
              <p className="text-pretty font-serif text-xl leading-snug lg:text-2xl">
                Al momento, <span className="italic">hasta el 24.</span>
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

function CierreFinal() {
  return (
    <section className="relative flex min-h-[32rem] items-center overflow-hidden bg-indigo-dark text-white md:min-h-[38rem]">
      <Image
        src="/images/hero-luxury-bags-flatlay.jpeg"
        alt="Bolsos de lujo de Chanel, Dior y Bottega Veneta"
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-indigo-dark/80" />

      <Reveal className="relative mx-auto flex max-w-3xl flex-col items-center px-6 py-20 text-center">
        <p className={`mb-6 text-white/80 ${EYEBROW}`}>Alquiler de bolsos de lujo por membresía</p>
        <h2 className="nv-headline-shadow mb-6 text-balance font-serif text-5xl font-light leading-[0.95] md:text-7xl">
          Diciembre, <span className="italic text-rose-pastel">sin elegir.</span>
        </h2>
        <p className="mb-9 text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl">
          Primer mes al 50 % con <span className="font-bold tracking-[0.15em] text-rose-pastel">{CODIGO_DESCUENTO}</span>
        </p>
        <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <a
            href="#para-ti"
            onClick={() => trackEvent("navidad_final_click", { target: "para_ti" })}
            className="group inline-flex items-center justify-center gap-2 bg-rose-pastel px-9 py-4 text-xs font-medium uppercase tracking-[0.3em] text-indigo-dark transition hover:bg-white"
          >
            Elegir membresía
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </a>
          <Link
            href="/gift-cards"
            onClick={() => trackEvent("cta_gift_card_click", { page: "navidad", position: "final" })}
            className="group inline-flex items-center justify-center gap-2 border border-white/80 px-9 py-4 text-xs font-medium uppercase tracking-[0.3em] text-white transition hover:bg-white hover:text-indigo-dark"
          >
            Regalar una Gift Card
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </Link>
        </div>
      </Reveal>
    </section>
  )
}

export default function NavidadClient() {
  return (
    <main className="min-h-screen bg-white text-indigo-dark">
      <LpHeader />
      <NavidadHero />
      <BrandMarquee />
      <Agenda />

      <Cupon />
      <MembershipSection />

      <ParaRegalar />
      <FechasEntrega />

      <div className="bg-white">
        <HowItWorks />
      </div>

      <CierreFinal />

      <section className="border-b border-indigo-dark/10 bg-white">
        <ul className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-y-2 px-6 py-6 text-center md:flex-row md:gap-x-8 md:px-10">
          {footerItems.map((label, i) => (
            <li key={label} className="flex items-center gap-x-8 text-[11px] uppercase tracking-[0.25em] text-indigo-dark/70">
              {label}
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
        <p className="text-xs text-indigo-dark/60">© {new Date().getFullYear()} Semzo Privé. Todos los derechos reservados.</p>
      </footer>
    </main>
  )
}
