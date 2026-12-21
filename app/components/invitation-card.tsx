"use client"

import { apiEn } from "@/lib/api-messages"
import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Check, Copy, Loader2 } from "lucide-react"
import { toast } from "sonner"

const CODE = "PRIVE50"

const BAGS = [
  { src: "/images/dior-saddle-front.jpeg", alt: "Dior Saddle" },
  { src: "/images/chanel-classic-flap-front.jpeg", alt: "Chanel Classic Flap" },
  { src: "/images/fendi-peekaboo-front.jpeg", alt: "Fendi" },
  { src: "/images/gucci-jackie-front.jpeg", alt: "Gucci Jackie" },
]

const COPY = {
  es: {
    eyebrow: "Invitación personal",
    title: "Has sido invitada",
    sub: "Entra al círculo de mujeres que alquilan bolsos de lujo por membresía, sin comprometerse a comprar.",
    codeLabel: "Tu código",
    codeNote: "50 % en tu primera cuota",
    cta: "Empezar con 50 %",
    howto: "Introduce el código al pagar. Válido solo para nuevas socias y en la cuota de membresía.",
    bags: "Dior · Chanel · Fendi · Gucci, y más de la colección",
    copy: "Copiar código",
    copied: "Código copiado",
    formTitle: "Regístrate para recibir tu código",
    name: "Nombre",
    email: "Correo electrónico",
    whatsapp: "WhatsApp (opcional)",
    submit: "Quiero mi código",
    sending: "Enviando...",
    missing: "Completa nombre y correo",
    already: "Ya estabas registrada",
    ok: "Registro completado",
    fail: "No se pudo completar el registro",
    conn: "Error de conexión",
  },
  en: {
    eyebrow: "Personal invitation",
    title: "You have been invited",
    sub: "Join the circle of women who rent luxury handbags by membership, with no commitment to buy.",
    codeLabel: "Your code",
    codeNote: "50% off your first membership fee",
    cta: "Start with 50% off",
    howto: "Enter the code at checkout. Valid for new members only and on the membership fee.",
    bags: "Dior · Chanel · Fendi · Gucci, and more from the collection",
    copy: "Copy code",
    copied: "Code copied",
    formTitle: "Register to receive your code",
    name: "Name",
    email: "Email",
    whatsapp: "WhatsApp (optional)",
    submit: "Get my code",
    sending: "Sending...",
    missing: "Please complete name and email",
    already: "You're already registered",
    ok: "Registration complete",
    fail: "Registration failed",
    conn: "Connection error",
  },
} as const

export default function InvitationCard({ lang, requireRegistration }: { lang: "es" | "en"; requireRegistration: boolean }) {
  const t = COPY[lang]
  const [revealed, setRevealed] = useState(!requireRegistration)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ nombre: "", email: "", whatsapp: "" })

  const copyCode = () => {
    navigator.clipboard?.writeText(CODE).catch(() => {})
    toast.success(t.copied)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.nombre || !form.email) {
      toast.error(t.missing)
      return
    }
    setLoading(true)
    try {
      const res = await fetch("/api/invitation-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.alreadyRegistered) {
          toast.info(t.already)
          setRevealed(true)
        } else {
          toast.error(lang === "en" ? apiEn(data.error) ?? t.fail : data.error || t.fail)
        }
        return
      }
      toast.success(t.ok)
      setRevealed(true)
    } catch {
      toast.error(t.conn)
    } finally {
      setLoading(false)
    }
  }

  const input =
    "h-12 w-full border border-[#1a1a4b]/20 bg-white px-4 text-base text-[#1a1a4b] placeholder:text-[#1a1a4b]/40 focus:border-[#b8975a] focus:outline-none"

  return (
    <main className="flex min-h-screen justify-center bg-[#f8f6f3] px-4 pb-16 pt-28 md:pt-32">
      <div className="h-fit w-full max-w-[520px] bg-[#fbf9f5] p-2">
        <div className="border border-[#b8975a] p-1.5">
          <div className="border border-[#b8975a]/40 px-6 pb-8 pt-9 text-center md:px-10">
            <Image src="/images/semzo-20priv-c3-a9.png" alt="Semzo Privé" width={80} height={80} className="mx-auto h-[76px] w-[76px] object-contain" priority />
            <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#b8975a]">{t.eyebrow}</p>
            <h1 className="mt-3 font-serif text-[40px] leading-[1.05] text-[#1a1a4b] md:text-[52px]">{t.title}</h1>
            <p className="mx-auto mt-4 max-w-[380px] text-[15px] leading-relaxed text-[#1a1a4b]/75">{t.sub}</p>

            {!revealed ? (
              <form onSubmit={submit} className="mt-7 space-y-3 text-left">
                <p className="text-center text-[11px] font-medium uppercase tracking-[0.2em] text-[#1a1a4b]/60">{t.formTitle}</p>
                <input className={input} type="text" placeholder={t.name} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
                <input className={input} type="email" placeholder={t.email} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                <input className={input} type="tel" placeholder={t.whatsapp} value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
                <button type="submit" disabled={loading} className="flex h-14 w-full items-center justify-center bg-[#1a1a4b] text-xs font-medium uppercase tracking-[0.2em] text-white transition hover:bg-[#1a1a4b]/90 disabled:opacity-60">
                  {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t.sending}</>) : t.submit}
                </button>
              </form>
            ) : (
              <>
                <div className="relative mx-[-6px] mt-7 bg-[#1a1a4b] px-5 py-6 text-white">
                  <span className="absolute -left-[9px] top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-[#fbf9f5]" />
                  <span className="absolute -right-[9px] top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-[#fbf9f5]" />
                  <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#e8d3a6]">{t.codeLabel}</p>
                  <div className="mt-1 flex items-center justify-center gap-3">
                    <span className="font-serif text-[38px] font-medium tracking-[0.14em] md:text-[42px]">{CODE}</span>
                    <button onClick={copyCode} aria-label={t.copy} className="border border-white/30 p-2 text-white/80 transition hover:bg-white/10">
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-[13px] text-white/85">{t.codeNote}</p>
                </div>
                <Link href="/membresias" onClick={copyCode} className="mt-5 flex h-14 w-full items-center justify-center bg-[#b8975a] text-xs font-medium uppercase tracking-[0.2em] text-white transition hover:bg-[#a6874d]">
                  {t.cta}
                </Link>
                <p className="mt-3 text-xs leading-relaxed text-[#1a1a4b]/60">{t.howto}</p>
              </>
            )}

            <div className="mt-8 grid grid-cols-4 gap-2">
              {BAGS.map((b) => (
                <div key={b.src} className="relative aspect-square border border-[#1a1a4b]/10 bg-white">
                  <Image src={b.src} alt={b.alt} fill sizes="110px" className="object-contain p-1" />
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] tracking-[0.06em] text-[#1a1a4b]/55">{t.bags}</p>
          </div>
        </div>
      </div>
    </main>
  )
}
