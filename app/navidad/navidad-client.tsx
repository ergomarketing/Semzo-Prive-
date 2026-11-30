"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Check, Copy } from "lucide-react"
import LpHeader from "../lp/lp-header"

const CODIGO_DESCUENTO = "PRIVE50"
const VIDEO_MP4 = "https://h0ayghjex33jktep.public.blob.vercel-storage.com/publicidad/navidad_hero_web.mp4"
const VIDEO_WEBM = "/videos/navidad_hero_web.webm"

const memberships = [
  { id: "essentiel", name: "L'Essentiel", tagline: "Un bolso al mes", price: "59 €" },
  { id: "signature", name: "Signature", tagline: "Marcas premium", price: "149 €" },
  { id: "prive", name: "Privé", tagline: "Colección exclusiva", price: "279 €" },
] as const

type MembershipId = (typeof memberships)[number]["id"]

const footerItems = ["Envío gratis en 24–48 h", "Cambia de bolso cuando quieras", "Certificado de autenticidad"]

function trackEvent(name: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return
  const w = window as unknown as { dataLayer?: unknown[] }
  w.dataLayer = w.dataLayer || []
  w.dataLayer.push({ event: name, ...params })
}

function NavidadHero() {
  return (
    <section className="relative flex min-h-svh flex-col bg-indigo-dark md:flex-row md:bg-rose-nude">
      <div className="absolute inset-0 md:relative md:inset-auto md:order-2 md:aspect-[9/16] md:h-svh md:max-w-[45%] md:shrink-0">
        <video
          className="h-full w-full object-cover"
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
        <div className="absolute inset-0 bg-black/35 md:hidden" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-end px-6 pb-12 pt-28 text-white md:justify-center md:px-14 md:pb-16 md:text-indigo-dark lg:px-20">
        <p className="mb-4 text-[10px] tracking-[0.5em] text-white/85 md:text-xs md:text-indigo-dark/60">
          NAVIDAD EN SEMZO PRIVÉ
        </p>
        <div className="mb-6 h-px w-16 bg-gold-prive" />

        <h1 className="mb-5 text-balance font-serif text-4xl leading-[0.95] tracking-tight md:text-6xl">
          Diciembre, <span className="italic">sin elegir.</span>
        </h1>

        <p className="mb-8 max-w-lg text-pretty text-base leading-relaxed text-white/90 md:text-lg md:text-indigo-dark/75">
          Un bolso para cada noche de diciembre. O el regalo que no se queda en el armario.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href="#para-ti"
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
      </div>
    </section>
  )
}

function ParaTi() {
  const [selected, setSelected] = useState<MembershipId>("signature")
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(CODIGO_DESCUENTO)
    setCopied(true)
    trackEvent("copy_discount_code", { code: CODIGO_DESCUENTO, page: "navidad" })
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div id="para-ti" className="flex scroll-mt-24 flex-col border border-indigo-dark/15 bg-white p-6 md:p-8">
      <p className="mb-2 text-[10px] tracking-[0.5em] text-indigo-dark/60 md:text-xs">PARA TI</p>
      <h2 className="mb-6 text-balance font-serif text-3xl leading-tight md:text-4xl">
        Elige tu <span className="italic">membresía</span>.
      </h2>

      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">Membresía</legend>
        {memberships.map((m) => {
          const isSelected = selected === m.id
          return (
            <label
              key={m.id}
              className={`flex cursor-pointer items-center justify-between gap-4 border px-5 py-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-dark ${
                isSelected ? "border-indigo-dark bg-rose-nude" : "border-indigo-dark/15 hover:border-indigo-dark/40"
              }`}
            >
              <input
                type="radio"
                name="membresia"
                value={m.id}
                checked={isSelected}
                onChange={() => setSelected(m.id)}
                className="sr-only"
              />
              <span className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    isSelected ? "border-indigo-dark" : "border-indigo-dark/40"
                  }`}
                >
                  {isSelected ? <span className="h-2 w-2 rounded-full bg-indigo-dark" /> : null}
                </span>
                <span className="flex flex-col">
                  <span className="font-serif text-xl">{m.name}</span>
                  <span className="text-[10px] tracking-[0.25em] text-indigo-dark/60">{m.tagline.toUpperCase()}</span>
                </span>
              </span>
              <span className="flex items-baseline gap-1 whitespace-nowrap">
                <span className="font-serif text-2xl">{m.price}</span>
                <span className="text-sm text-indigo-dark/60">/mes</span>
              </span>
            </label>
          )
        })}
      </fieldset>

      <div className="mt-6 flex items-center justify-between gap-4 border border-dashed border-indigo-dark/30 bg-rose-nude px-5 py-4">
        <p className="text-sm leading-relaxed">
          Primer mes al 50 % con <span className="font-bold tracking-[0.15em]">{CODIGO_DESCUENTO}</span>
        </p>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar código de descuento"
          className="flex h-10 w-10 shrink-0 items-center justify-center border border-indigo-dark/30 transition hover:bg-indigo-dark hover:text-white"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>

      <Link
        href={`/signup?plan=${selected}&utm_source=web&utm_medium=landing&utm_campaign=navidad`}
        onClick={() => trackEvent("cta_membership_click", { plan: selected, page: "navidad" })}
        className="group mt-6 inline-flex items-center justify-center gap-2 bg-indigo-dark px-8 py-4 text-xs tracking-[0.3em] text-white transition hover:bg-indigo-dark/85 md:mt-auto"
      >
        ELEGIR MEMBRESÍA
        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
      </Link>
    </div>
  )
}

function ParaRegalar() {
  return (
    <div id="para-regalar" className="flex scroll-mt-24 flex-col border border-indigo-dark/15 bg-white p-6 md:p-8">
      <p className="mb-2 text-[10px] tracking-[0.5em] text-indigo-dark/60 md:text-xs">PARA REGALAR</p>
      <h2 className="mb-6 text-balance font-serif text-3xl leading-tight md:text-4xl">
        El regalo que <span className="italic">no se queda</span> en el armario.
      </h2>

      <div className="relative mb-6 aspect-[818/1024] w-full overflow-hidden bg-rose-nude md:max-h-80 md:aspect-auto md:h-80">
        <Image
          src="/images/gift-card-semzo.jpg"
          alt="Gift Card de Semzo Privé"
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-contain"
        />
      </div>

      <p className="mb-6 text-pretty text-base leading-relaxed text-indigo-dark/80">
        {"Regala un mes de L'Essentiel, Signature o Privé."}
      </p>

      <Link
        href="/gift-cards"
        onClick={() => trackEvent("cta_gift_card_click", { page: "navidad" })}
        className="group mt-auto inline-flex items-center justify-center gap-2 border border-indigo-dark px-8 py-4 text-xs tracking-[0.3em] text-indigo-dark transition hover:bg-indigo-dark hover:text-white"
      >
        REGALAR UNA GIFT CARD
        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
      </Link>
    </div>
  )
}

export default function NavidadClient() {
  return (
    <main className="min-h-screen bg-rose-nude font-serif text-indigo-dark">
      <LpHeader />
      <NavidadHero />

      <section className="bg-rose-nude py-14 md:py-20">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 md:grid-cols-2 md:px-10">
          <ParaTi />
          <ParaRegalar />
        </div>
      </section>

      <section className="bg-indigo-dark px-6 py-10 text-center text-white md:px-10 md:py-12">
        <p className="mb-3 text-[10px] tracking-[0.5em] text-gold-prive md:text-xs">FECHAS DE ENTREGA</p>
        <p className="mx-auto max-w-3xl text-balance font-serif text-xl leading-relaxed md:text-2xl">
          Pide antes del <span className="italic">viernes 19</span> y lo recibes antes de Nochebuena.
          <br className="hidden md:block" /> Gift Card digital: al momento, hasta el 24.
        </p>
      </section>

      <section className="border-b border-indigo-dark/10 bg-white">
        <ul className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-6 py-5 text-center md:px-10">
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
