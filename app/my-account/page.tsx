import { T } from "@/app/components/tr-text"
import Link from "next/link"

export default function MyAccountPage() {
  return (
    <div className="container mx-auto py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-serif text-slate-900 mb-2"><T es={"Mi Cuenta"} en={"My Account"} /></h1>
        <p className="text-slate-600"><T es={"Gestiona tu perfil, membresías y preferencias"} en={"Manage your profile, memberships and preferences"} /></p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Perfil */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md transition-shadow">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-slate-900"><T es={"Mi Perfil"} en={"My Profile"} /></h3>
          </div>
          <div className="mb-4">
            <p className="text-slate-600"><T es={"Actualiza tu información personal y preferencias de cuenta."} en={"Update your personal information and account preferences."} /></p>
          </div>
          <div>
            <Link href="/my-account/profile" className="w-full">
              <button className="w-full px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors">
                <T es={"Ver perfil"} en={"View profile"} />
              </button>
            </Link>
          </div>
        </div>

        {/* Membresía */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md transition-shadow">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-slate-900"><T es={"Mi Membresía"} en={"My Membership"} /></h3>
          </div>
          <div className="mb-4">
            <p className="text-slate-600"><T es={"Revisa tu plan actual y gestiona tu suscripción."} en={"Check your current plan and manage your subscription."} /></p>
          </div>
          <div>
            <Link href="/my-account/membership" className="w-full">
              <button className="w-full px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors">
                <T es={"Ver membresía"} en={"View membership"} />
              </button>
            </Link>
          </div>
        </div>

        {/* Lista de Deseos */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md transition-shadow">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-slate-900"><T es={"Lista de Deseos"} en={"Wishlist"} /></h3>
          </div>
          <div className="mb-4">
            <p className="text-slate-600"><T es={"Guarda tus bolsos favoritos y recibe notificaciones."} en={"Save your favourite bags and get notifications."} /></p>
          </div>
          <div>
            <Link href="/my-account/wishlist" className="w-full">
              <button className="w-full px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors">
                <T es={"Ver lista"} en={"View list"} />
              </button>
            </Link>
          </div>
        </div>

        {/* Referidos */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md transition-shadow">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-slate-900"><T es={"Programa de Referidos"} en={"Referral Programme"} /></h3>
          </div>
          <div className="mb-4">
            <p className="text-slate-600"><T es={"Invita amigas y gana meses gratis."} en={"Invite friends and earn free months."} /></p>
          </div>
          <div>
            <Link href="/my-account/referrals" className="w-full">
              <button className="w-full px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors">
                <T es={"Ver referidos"} en={"View referrals"} />
              </button>
            </Link>
          </div>
        </div>

        {/* Newsletter */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md transition-shadow">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-slate-900">Newsletter</h3>
          </div>
          <div className="mb-4">
            <p className="text-slate-600"><T es={"Personaliza tus preferencias de contenido."} en={"Set your content preferences."} /></p>
          </div>
          <div>
            <Link href="/my-account/newsletter" className="w-full">
              <button className="w-full px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors">
                <T es={"Configurar"} en={"Set up"} />
              </button>
            </Link>
          </div>
        </div>

        {/* Notificaciones */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-md transition-shadow">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-slate-900"><T es={"Mis Notificaciones"} en={"My Notifications"} /></h3>
          </div>
          <div className="mb-4">
            <p className="text-slate-600"><T es={"Revisa los emails y notificaciones importantes de tu cuenta."} en={"Check the important emails and notifications for your account."} /></p>
          </div>
          <div>
            <Link href="/my-account/emails" className="w-full">
              <button className="w-full px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors">
                <T es={"Ver notificaciones"} en={"View notifications"} />
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
