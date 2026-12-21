"use client"

import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Mail, Crown, Sparkles, Gift } from "lucide-react"

interface NewsletterPreferences {
  newArrivals: boolean
  exclusiveOffers: boolean
  styleGuides: boolean
  events: boolean
  membershipUpdates: boolean
}

export default function NewsletterSystem() {
  useTr()
  const [email, setEmail] = useState("")
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [preferences, setPreferences] = useState<NewsletterPreferences>({
    newArrivals: true,
    exclusiveOffers: true,
    styleGuides: false,
    events: false,
    membershipUpdates: true,
  })
  const [isLoading, setIsLoading] = useState(false)

  const handleSubscribe = async () => {
    if (!email) return

    setIsLoading(true)

    // Simular suscripción
    await new Promise((resolve) => setTimeout(resolve, 1500))

    setIsSubscribed(true)
    setIsLoading(false)

    // Aquí se integraría con el servicio de email
    console.log("Newsletter subscription:", { email, preferences })
  }

  const updatePreference = (key: keyof NewsletterPreferences, value: boolean) => {
    setPreferences((prev) => ({ ...prev, [key]: value }))
  }

  if (isSubscribed) {
    return (
      <Card className="border-0 shadow-lg bg-gradient-to-r from-rose-nude to-rose-pastel/30">
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Mail className="h-8 w-8 text-green-600" />
          </div>
          <h3 className="text-2xl font-serif text-indigo-dark mb-2">{tr("¡Bienvenida a la familia Semzo!", "Welcome to the Semzo family!")}</h3>
          <p className="text-slate-700 mb-4">
            {tr("Te has suscrito exitosamente a nuestro newsletter. Recibirás contenido exclusivo y las últimas novedades.", "You've subscribed to our newsletter. You'll receive exclusive content and the latest news.")}
          </p>
          <div className="bg-white/50 rounded-lg p-4 mb-4">
            <p className="text-sm text-slate-600">
              <strong>{tr("🎁 Regalo de bienvenida:", "🎁 Welcome gift:")}</strong>{" "}{tr("Recibirás un código de descuento del 10% en tu primer mes.", "You'll receive a 10% discount code for your first month.")}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setIsSubscribed(false)}
            className="border-indigo-dark text-indigo-dark hover:bg-indigo-dark hover:text-white"
          >
            {tr("Modificar preferencias", "Change preferences")}
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="border-0 shadow-lg bg-gradient-to-r from-indigo-dark to-indigo-dark/80 text-white">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2 text-2xl font-serif">
            <Mail className="h-6 w-6" />
            {tr("Newsletter Exclusivo", "Exclusive Newsletter")}
          </CardTitle>
          <p className="opacity-90 mt-2">
            {tr("Sé la primera en conocer las nuevas colecciones, ofertas exclusivas y consejos de estilo.", "Be the first to hear about new collections, exclusive offers and style tips.")}
          </p>
        </CardHeader>
      </Card>

      {/* Subscription Form */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-serif text-indigo-dark">{tr("Suscríbete ahora", "Subscribe now")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1"
            />
            <Button
              onClick={handleSubscribe}
              disabled={!email || isLoading}
              className="bg-indigo-dark text-white hover:bg-indigo-dark/90"
            >
              {isLoading ? "Suscribiendo..." : tr("Suscribirse", "Subscribe")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-serif text-indigo-dark">{tr("Personaliza tu experiencia", "Personalise your experience")}</CardTitle>
          <p className="text-sm text-slate-600">{tr("Elige qué tipo de contenido quieres recibir:", "Choose the kind of content you'd like to receive:")}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center space-x-3">
              <Checkbox
                id="newArrivals"
                checked={preferences.newArrivals}
                onCheckedChange={(checked) => updatePreference("newArrivals", checked as boolean)}
              />
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-rose-500" />
                <label htmlFor="newArrivals" className="text-sm font-medium">
                  {tr("Nuevas llegadas y colecciones", "New arrivals and collections")}
                </label>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Checkbox
                id="exclusiveOffers"
                checked={preferences.exclusiveOffers}
                onCheckedChange={(checked) => updatePreference("exclusiveOffers", checked as boolean)}
              />
              <div className="flex items-center gap-2">
                <Gift className="h-4 w-4 text-amber-500" />
                <label htmlFor="exclusiveOffers" className="text-sm font-medium">
                  {tr("Ofertas exclusivas y descuentos", "Exclusive offers and discounts")}
                </label>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Checkbox
                id="styleGuides"
                checked={preferences.styleGuides}
                onCheckedChange={(checked) => updatePreference("styleGuides", checked as boolean)}
              />
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 text-indigo-500">✨</span>
                <label htmlFor="styleGuides" className="text-sm font-medium">
                  {tr("Guías de estilo y tendencias", "Style guides and trends")}
                </label>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Checkbox
                id="events"
                checked={preferences.events}
                onCheckedChange={(checked) => updatePreference("events", checked as boolean)}
              />
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-purple-500" />
                <label htmlFor="events" className="text-sm font-medium">
                  {tr("Eventos VIP y experiencias exclusivas", "VIP events and exclusive experiences")}
                </label>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Checkbox
                id="membershipUpdates"
                checked={preferences.membershipUpdates}
                onCheckedChange={(checked) => updatePreference("membershipUpdates", checked as boolean)}
              />
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-500" />
                <label htmlFor="membershipUpdates" className="text-sm font-medium">
                  {tr("Actualizaciones de membresía", "Membership updates")}
                </label>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Benefits */}
      <Card className="border-0 shadow-md bg-slate-50">
        <CardHeader>
          <CardTitle className="text-lg font-serif text-indigo-dark">{tr("Beneficios exclusivos", "Exclusive benefits")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-rose-nude rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-indigo-dark font-bold text-sm">1</span>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900">{tr("Acceso anticipado", "Early access")}</h4>
                <p className="text-sm text-slate-600">{tr("Sé la primera en ver y reservar nuevos bolsos antes que nadie.", "Be the first to see and reserve new bags before anyone else.")}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-rose-pastel/50 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-indigo-dark font-bold text-sm">2</span>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900">{tr("Descuentos exclusivos", "Exclusive discounts")}</h4>
                <p className="text-sm text-slate-600">{tr("Ofertas especiales solo para suscriptoras del newsletter.", "Special offers just for newsletter subscribers.")}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-indigo-dark rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">3</span>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900">{tr("Contenido premium", "Premium content")}</h4>
                <p className="text-sm text-slate-600">{tr("Guías de estilo, consejos de cuidado y tendencias de moda.", "Style guides, care tips and fashion trends.")}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-amber-600 font-bold text-sm">4</span>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900">{tr("Eventos VIP", "VIP events")}</h4>
                <p className="text-sm text-slate-600">{tr("Invitaciones a eventos exclusivos y experiencias únicas.", "Invitations to exclusive events and unique experiences.")}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Privacy */}
      <Card className="border-0 shadow-md">
        <CardContent className="p-4">
          <p className="text-xs text-slate-500 text-center">
            {tr("Al suscribirte, aceptas recibir emails de Semzo Privé. Puedes darte de baja en cualquier momento. Respetamos tu privacidad y nunca compartiremos tu información con terceros.", "By subscribing, you agree to receive emails from Semzo Privé. You can unsubscribe at any time. We respect your privacy and will never share your information with third parties.")}
            <br />
            <a href="/legal/privacy" className="text-indigo-dark hover:underline">
              {tr("Ver política de privacidad", "See the privacy policy")}
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
