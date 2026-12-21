import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { createClient } from "@supabase/supabase-js"
import { T, HideInEnglish } from "@/app/components/tr-text"
import { BRAND_PAGES } from "@/lib/brand-pages"
import { listPosts } from "@/lib/blog-supabase"
import { publicBlogSlug } from "@/lib/blog-slug-map"

export const revalidate = 600
export const dynamicParams = false

export function generateStaticParams() {
  return Object.keys(BRAND_PAGES).map((marca) => ({ marca }))
}

const INK = "#1a1a4b"
const BLUSH = "#fff0f3"
const BASE = "https://semzoprive.com"
const PRICES: Record<string, { fee: number; plan: string }> = {
  essentiel: { fee: 59, plan: "L'Essentiel" },
  signature: { fee: 149, plan: "Signature" },
  prive: { fee: 279, plan: "Privé" },
}

// Texto propio de cada marca. Una marca nueva = una entrada aqui y en lib/brand-pages.ts.
const CONTENT = {
  chanel: {
    title: "Alquiler de bolsos Chanel en España | SEMZO PRIVÉ",
    description:
      "Alquila bolsos Chanel auténticos desde 149 €/mes: 2.55 Reissue, Mini Flap y más. Envío y seguro incluidos con tu membresía SEMZO PRIVÉ.",
    h1: "Alquiler de bolsos Chanel",
    intro:
      "Piel acolchada, cadena entrelazada y doble C. En SEMZO PRIVÉ llevas un Chanel auténtico con una membresía mensual, sin comprarlo: eliges el bolso, lo recibes en casa y lo cambias cuando quieres.",
    storyTitle: "Por qué un Chanel no pasa de moda",
    story: [
      "Gabrielle Chanel presentó el 2.55 en febrero de 1955, y de esa fecha toma su nombre. La cadena permitía colgarlo del hombro y dejar las manos libres, algo poco habitual en un bolso elegante de la época.",
      "Karl Lagerfeld, al frente de la casa desde 1983, convirtió la doble C en el cierre de la solapa. Entre esos dos gestos está buena parte de lo que hoy reconocemos como un bolso Chanel: el acolchado, la cadena con piel y un cierre que se identifica a distancia.",
    ],
    faqs: [
      {
        q: "¿Cuánto cuesta alquilar un bolso Chanel?",
        a: "Depende del modelo: con la membresía Signature desde 149 € al mes y con la membresía Privé desde 279 € al mes. Con Petite (19,99 € al mes) puedes pedir un pase semanal, que se paga aparte: 99 € para un bolso Signature y 137 € para uno Privé.",
      },
      {
        q: "¿Los bolsos Chanel son auténticos?",
        a: "Sí. Cada pieza se revisa y autentica antes de entrar en la colección y se inspecciona de nuevo entre alquileres.",
      },
      {
        q: "¿El envío y el seguro están incluidos?",
        a: "Sí, el envío y el seguro están incluidos en tu membresía.",
      },
    ],
    posts: [
      "coco-chanel-la-artista-que-esculpio-el-aire",
      "karl-lagerfeld-el-visionario-que-convirtio-los-bolsos-en-leyenda",
      "la-nueva-era-de-chanel",
      "la-anatomia-de-un-icono",
    ],
  },
} as const

// Lo mismo en inglés. Los metadatos y los datos estructurados siguen en español (son para Google España).
const CONTENT_EN: Record<keyof typeof CONTENT, { h1: string; intro: string; storyTitle: string; story: string[]; faqs: { q: string; a: string }[] }> = {
  chanel: {
    h1: "Chanel bag rental",
    intro:
      "Quilted leather, interwoven chain and double C. At SEMZO PRIVÉ you carry an authentic Chanel with a monthly membership, without buying it: you choose the bag, receive it at home and change it whenever you like.",
    storyTitle: "Why a Chanel never goes out of style",
    story: [
      "Gabrielle Chanel presented the 2.55 in February 1955, and it takes its name from that date. The chain let you hang it from the shoulder and keep your hands free, unusual for an elegant bag of the time.",
      "Karl Lagerfeld, at the head of the house from 1983, turned the double C into the flap clasp. Between those two gestures lies much of what we recognise today as a Chanel bag: the quilting, the chain threaded with leather and a clasp you can spot from a distance.",
    ],
    faqs: [
      {
        q: "How much does it cost to rent a Chanel bag?",
        a: "It depends on the model: with the Signature membership from €149 a month and with the Privé membership from €279 a month. With Petite (€19.99 a month) you can order a weekly pass, paid separately: €99 for a Signature bag and €137 for a Privé one.",
      },
      {
        q: "Are the Chanel bags authentic?",
        a: "Yes. Every piece is checked and authenticated before joining the collection and inspected again between rentals.",
      },
      {
        q: "Are shipping and insurance included?",
        a: "Yes, shipping and insurance are included in your membership.",
      },
    ],
  },
}

type PageProps = { params: Promise<{ marca: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { marca } = await params
  const c = CONTENT[marca as keyof typeof CONTENT]
  if (!c) return {}
  const url = `${BASE}/catalog/marca/${marca}`
  const images = [`${BASE}/images/hero-luxury-bags.jpeg`]
  return {
    title: { absolute: c.title },
    description: c.description,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "es_ES", siteName: "Semzo Privé", title: c.title, description: c.description, url, images },
    twitter: { card: "summary_large_image", title: c.title, description: c.description, images },
  }
}

async function getBags(brand: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return []
  const { data } = await createClient(url, key)
    .from("bags")
    .select("id, slug, name, brand, color, status, membership_type, image_url, images")
    .ilike("brand", `${brand}%`)
    .in("status", ["available", "rented"])
    .order("display_order", { ascending: true, nullsFirst: false })
  return data ?? []
}

export default async function BrandPage({ params }: PageProps) {
  const { marca } = await params
  const brand = BRAND_PAGES[marca]
  const c = CONTENT[marca as keyof typeof CONTENT]
  if (!brand || !c) notFound()
  const en = CONTENT_EN[marca as keyof typeof CONTENT]

  const [bags, allPosts] = await Promise.all([getBags(brand), listPosts()])
  const posts = c.posts
    .map((slug) => allPosts.find((p) => publicBlogSlug(p.slug) === slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))

  const items = bags.map((bag) => {
    const model = String(bag.name).replace(new RegExp(`^${brand}\\s+`, "i"), "").trim()
    return {
      id: bag.id as string,
      href: `/catalog/${bag.slug || bag.id}`,
      model: `${model}${bag.color ? ` ${bag.color}` : ""}`,
      image: (bag.images?.[0] || bag.image_url || "/placeholder.svg") as string,
      available: bag.status === "available",
      ...(PRICES[bag.membership_type] ?? PRICES.essentiel),
    }
  })

  const url = `${BASE}/catalog/marca/${marca}`
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: BASE },
        { "@type": "ListItem", position: 2, name: "Catálogo", item: `${BASE}/catalog` },
        { "@type": "ListItem", position: 3, name: brand, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: items.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: `${brand} ${b.model}`, url: `${BASE}${b.href}` })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ]

  return (
    <main className="min-h-screen bg-white pt-20">
      {schemas.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}

      <section style={{ backgroundColor: BLUSH }}>
        <div className="container mx-auto px-4 py-14 md:py-20">
          <nav aria-label="Ruta de navegación" className="mb-8 text-sm text-slate-500">
            <Link href="/" className="hover:underline"><T es="Inicio" en="Home" /></Link> <span className="mx-1 text-slate-300">/</span>{" "}
            <Link href="/catalog" className="hover:underline"><T es="Catálogo" en="Catalogue" /></Link> <span className="mx-1 text-slate-300">/</span>{" "}
            <span aria-current="page" className="text-slate-700">{brand}</span>
          </nav>
          <h1 className="font-serif text-4xl md:text-6xl font-light leading-tight mb-6" style={{ color: INK }}><T es={c.h1} en={en.h1} /></h1>
          <p className="text-lg font-light leading-relaxed text-slate-600 max-w-2xl mb-8"><T es={c.intro} en={en.intro} /></p>
          <Link href="/membresias" className="inline-block px-8 py-4 text-sm uppercase tracking-widest text-white" style={{ backgroundColor: INK }}>
            <T es="Ver membresías" en="View memberships" />
          </Link>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16">
        <h2 className="font-serif text-3xl md:text-4xl font-light mb-10" style={{ color: INK }}><T es={`Nuestros bolsos ${brand}`} en={`Our ${brand} bags`} /></h2>
        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-8">
          {items.map((bag) => (
            <li key={bag.id}>
              <Link href={bag.href} className="group block">
                <div className="relative aspect-square mb-4">
                  <Image
                    src={bag.image}
                    alt={`Alquiler bolso ${brand} ${bag.model}`}
                    fill
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <h3 className="font-serif text-lg md:text-xl font-light" style={{ color: INK }}>{bag.model}</h3>
                <p className="text-sm text-slate-600">
                  <T es={`Membresía ${bag.plan} · ${bag.fee} €/mes`} en={`${bag.plan} membership · €${bag.fee}/month`} />
                </p>
                <p className="text-sm text-slate-500">{bag.available ? <T es="Disponible" en="Available" /> : <T es="Fuera con miembro" en="Out with a member" />}</p>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-12">
          <Link href="/catalog" className="underline underline-offset-4" style={{ color: INK }}><T es="Ver todo el catálogo" en="View the whole catalogue" /></Link>
        </p>
      </section>

      <section style={{ backgroundColor: BLUSH }}>
        <div className="container mx-auto px-4 py-16 grid md:grid-cols-2 gap-10">
          <h2 className="font-serif text-3xl md:text-4xl font-light" style={{ color: INK }}><T es={c.storyTitle} en={en.storyTitle} /></h2>
          <div className="space-y-5 text-lg font-light leading-relaxed text-slate-600">
            {c.story.map((p, i) => (
              <p key={p}><T es={p} en={en.story[i]} /></p>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16 grid md:grid-cols-2 gap-10">
        <h2 className="font-serif text-3xl md:text-4xl font-light" style={{ color: INK }}><T es="Preguntas frecuentes" en="Frequently asked questions" /></h2>
        <div className="space-y-8">
          {c.faqs.map((f, i) => (
            <div key={f.q}>
              <h3 className="font-serif text-xl font-light mb-2" style={{ color: INK }}><T es={f.q} en={en.faqs[i].q} /></h3>
              <p className="text-slate-600 leading-relaxed"><T es={f.a} en={en.faqs[i].a} /></p>
            </div>
          ))}
        </div>
      </section>

      {/* El Magazine está solo en español: en inglés no se enlaza. */}
      {posts.length > 0 && (
        <HideInEnglish>
        <section className="container mx-auto px-4 pb-20">
          <h2 className="font-serif text-3xl md:text-4xl font-light mb-8" style={{ color: INK }}>Para leer sobre {brand}</h2>
          <ul className="grid md:grid-cols-2 gap-x-12 gap-y-5">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${publicBlogSlug(p.slug)}`} className="font-serif text-xl font-light hover:underline underline-offset-4" style={{ color: INK }}>
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        </HideInEnglish>
      )}
    </main>
  )
}
