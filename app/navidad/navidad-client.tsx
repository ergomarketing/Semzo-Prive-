"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Check, Copy, Gift } from "lucide-react"
import LpHeader from "../lp/lp-header"
import MarqueeBanner from "../components/marquee-banner"
import MembershipSection from "../components/membership-section"
import HowItWorks from "../components/how-it-works"

const CODIGO_DESCUENTO = "PRIVE50"
const VIDEO_MP4 = "https://h0ayghjex33jktep.public.blob.vercel-storage.com/publicidad/navidad_hero_web.mp4"
const VIDEO_WEBM = "/videos/navidad_hero_web.webm"

const footerItems = ["Envío gratis en 24–48 h", "Cambia de bolso cuando quieras", "Certificado de autenticidad"]

function trackEvent(name: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return
  const w = window as unknown as { dataLayer?: unknown[] }
  w.dataLayer = w.dataLayer || []
  w.dataLayer.push({ event: name, ...params })
}

function HeroVideo({ className }: { className: string }) {
  return (
    <video
      className={className}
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
  )
}

function NavidadHero() {
  return (
    <section className="relative flex min-h-svh flex-col bg-indigo-dark pt-20 md:flex-row md:items-stretch md:bg-rose-nude">
      {/* Movil: video a pantalla completa bajo la cabecera, sin que esta lo tape */}
      <div className="absolute inset-x-0 bottom-0 top-20 md:hidden">
        <HeroVideo className="h-full w-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-t from-indigo-dark via-indigo-dark/40 to-transparent" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-end px-6 pb-12 pt-10 text-white md:justify-center md:px-14 md:py-16 md:text-indigo-dark lg:px-20">
        <p className="mb-4 text-[10px] tracking-[0.4em] text-white/85 md:text-xs md:text-indigo-dark/70">
          ALQUILER DE BOLSOS DE LUJO · NAVIDAD
        </p>
        <div className="mb-6 h-px w-16 bg-gold-prive" />

        <h1 className="mb-5 text-balance font-serif text-5xl leading-[0.95] tracking-tight md:text-6xl lg:text-7xl">
          Diciembre, <span className="italic">sin elegir.</span>
        </h1>

        <p className="mb-4 max-w-lg text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl md:text-indigo-dark/80">
          Un bolso para cada noche de diciembre. O el regalo que no se queda en el armario.
        </p>

        <p className="mb-8 max-w-lg text-pretty text-sm leading-relaxed text-white/80 md:text-base md:text-indigo-dark/65">
          Chanel, Dior, Louis Vuitton y más con tu membresía, desde 59 €/mes. Lo usas, lo devuelves y eliges el
          siguiente.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href="#planes"
            onClick={() => trackEvent("navidad_hero_click", { target: "para_ti" })}
            className="group inline-flex items-center justify-center gap-2 bg-white px-10 py-4 text-xs tracking-[0.3em] text-indigo-dark transition hover:bg-rose-pastel md:bg-indigo-dark md:text-white md:hover:bg-indigo-dark/85"
          >
            PARA TI
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </a>
          <a
            href="#para-regalar"
            onClick={() => trackEvent("navidad_hero_click", { target: "para_regalar" })}
            className="group inline-flex items-center justify-center gap-2 border border-white px-10 py-4 text-xs tracking-[0.3em] text-white transition hover:bg-white hover:text-indigo-dark md:border-indigo-dark md:text-indigo-dark md:hover:bg-indigo-dark md:hover:text-white"
          >
            PARA REGALAR
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </a>
        </div>

        <p className="mt-6 text-xs tracking-[0.2em] text-white/80 md:text-indigo-dark/60">
          PRIMER MES AL 50 % CON <span className="font-bold text-gold-prive">{CODIGO_DESCUENTO}</span>
        </p>
      </div>

      {/* Escritorio: el panel tiene exactamente la proporcion 9:16 del video, asi se ve entero */}
      <div className="relative hidden shrink-0 bg-indigo-dark md:block md:aspect-[9/16] md:h-[calc(100svh-5rem)] md:max-w-[45%]">
        <HeroVideo className="h-full w-full object-contain" />
      </div>
    </section>
  )
}

function CodigoStrip() {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(CODIGO_DESCUENTO)
    setCopied(true)
    trackEvent("copy_discount_code", { code: CODIGO_DESCUENTO, page: "navidad" })
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="bg-white px-6 pt-12 md:px-10 md:pt-16">
      <div className="mx-auto flex max-w-3xl flex-col items-center justify-between gap-4 border border-dashed border-gold-prive bg-rose-nude px-6 py-5 text-center sm:flex-row sm:text-left">
        <div className="flex flex-col gap-1">
          <p className="text-[10px] tracking-[0.4em] text-indigo-dark/60">PARA TI · OFERTA DE NAVIDAD</p>
          <p className="font-serif text-lg leading-relaxed text-indigo-dark md:text-xl">
            Primer mes al 50 % con <span className="font-bold tracking-[0.15em]">{CODIGO_DESCUENTO}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-2 border border-indigo-dark px-5 py-3 text-[11px] tracking-[0.25em] text-indigo-dark transition hover:bg-indigo-dark hover:text-white"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "COPIADO" : "COPIAR CÓDIGO"}
        </button>
      </div>
    </div>
  )
}

function ParaRegalar() {
  return (
    <section id="para-regalar" className="scroll-mt-20 bg-indigo-dark text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-10 px-6 py-16 md:flex-row md:gap-16 md:px-10 md:py-24">
        <div className="relative aspect-[818/1024] w-full max-w-sm shrink-0 overflow-hidden md:w-2/5">
          <Image
            src="/images/gift-card-semzo.jpg"
            alt="Gift Card de Semzo Privé con el monograma dorado y lazo rosa"
            fill
            sizes="(max-width: 768px) 90vw, 40vw"
            className="object-cover"
          />
        </div>

        <div className="flex flex-col items-start">
          <p className="mb-4 flex items-center gap-2 text-[10px] tracking-[0.4em] text-gold-prive md:text-xs">
            <Gift className="h-4 w-4" aria-hidden="true" />
            PARA REGALAR
          </p>
          <h2 className="mb-6 text-balance font-serif text-4xl leading-tight md:text-5xl">
            El regalo que <span className="italic">no se queda</span> en el armario.
          </h2>
          <p className="mb-3 text-pretty font-serif text-lg leading-relaxed text-white/90 md:text-xl">
            {"Regala un mes de L'Essentiel, Signature o Privé."}
          </p>
          <p className="mb-8 max-w-md text-pretty text-sm leading-relaxed text-white/70 md:text-base">
            Ella elige el bolso de lujo que quiere llevar, se lo enviamos a casa y lo cambia cuando quiera.
          </p>
          <Link
            href="/gift-cards"
            onClick={() => trackEvent("cta_gift_card_click", { page: "navidad" })}
            className="group inline-flex items-center justify-center gap-2 bg-white px-10 py-4 text-xs tracking-[0.3em] text-indigo-dark transition hover:bg-rose-pastel"
          >
            REGALAR UNA GIFT CARD
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  )
}

function FechasEntrega() {
  return (
    <section className="bg-rose-nude px-6 py-12 text-center md:px-10 md:py-16">
      <p className="mb-3 text-[10px] tracking-[0.5em] text-indigo-dark/60 md:text-xs">FECHAS DE ENTREGA</p>
      <div className="mx-auto mb-4 h-px w-12 bg-gold-prive" />
      <p className="mx-auto max-w-3xl text-balance font-serif text-xl leading-relaxed text-indigo-dark md:text-3xl">
        Pide antes del <span className="italic">viernes 19</span> y lo recibes antes de Nochebuena.
      </p>
      <p className="mx-auto mt-3 max-w-3xl text-pretty font-serif text-base leading-relaxed text-indigo-dark/70 md:text-lg">
        Gift Card digital: al momento, hasta el 24.
      </p>
    </section>
  )
}

export default function NavidadClient() {
  return (
    <main className="min-h-screen bg-white font-serif text-indigo-dark">
      <LpHeader />
      <NavidadHero />
      <MarqueeBanner />

      <CodigoStrip />
      <MembershipSection />

      <ParaRegalar />
      <FechasEntrega />

      <div className="bg-white">
        <HowItWorks />
      </div>

      <section className="border-y border-indigo-dark/10 bg-white">
        <ul className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-y-2 px-6 py-6 text-center md:flex-row md:gap-x-8 md:px-10">
          {footerItems.map((label, i) => (
            <li key={label} className="flex items-center gap-x-8 text-[11px] tracking-[0.25em] text-indigo-dark/70">
              {label.toUpperCase()}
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
