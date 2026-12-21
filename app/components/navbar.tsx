"use client"

import type React from "react"
import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { useAuth } from "../hooks/useAuth"
import { User, LogOut, ShoppingBag, Menu, X } from "lucide-react"
import { useCart } from "@/app/contexts/cart-context"
import { usePathname } from "next/navigation"
import LanguageSwitcher from "./language-switcher"
import { useTranslations, useLocale } from "next-intl"

export default function Navbar() {
  const t = useTranslations("nav")
  const showMagazine = useLocale() !== "en" // la revista solo existe en español
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { user, profile, loading, signOut } = useAuth()
  const { itemCount } = useCart()
  const pathname = usePathname()
  const isAdminRoute = pathname?.startsWith("/admin")
  const isDashboardRoute = pathname?.startsWith("/dashboard")
  // Landings de Google Ads (/lp/*): sin menu global, solo el logo minimo que trae cada pagina.
  const isLpLandingRoute = pathname?.startsWith("/lp/") || pathname === "/navidad"

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const scrollToSection = (sectionId: string) => {
    if (window.location.pathname !== "/") {
      window.location.href = `/#${sectionId}`
      return
    }

    setTimeout(() => {
      const element = document.getElementById(sectionId)
      if (element) {
        const headerOffset = 80
        const elementPosition = element.offsetTop
        const offsetPosition = elementPosition - headerOffset

        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        })
      }
    }, 100)
  }

  const handleLogout = async () => {
    await signOut()
    window.location.href = "/"
  }

  if (isAdminRoute || isDashboardRoute || isLpLandingRoute) {
    return null
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? "bg-white/95 backdrop-blur-sm shadow-sm" : "bg-white/80 backdrop-blur-sm"
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center flex-shrink-0">
            <span
              className="text-base sm:text-xl tracking-[0.08em] sm:tracking-[0.15em] font-light"
              style={{
                color: "#1a2c4e",
                fontFamily: "var(--font-playfair), Playfair Display, Georgia, serif",
              }}
            >
              SEMZO
            </span>
            <Image
              src="/images/sp-monogram-v2.png"
              alt="Semzo Privé Monogram"
              width={40}
              height={50}
              className="w-8 sm:w-10 h-auto mx-1 sm:mx-2 object-contain"
              priority
            />
            <span
              className="text-base sm:text-xl tracking-[0.08em] sm:tracking-[0.15em] font-light"
              style={{
                color: "#1a2c4e",
                fontFamily: "var(--font-playfair), Playfair Display, Georgia, serif",
              }}
            >
              PRIVÉ
            </span>
          </Link>

          <div className="flex-1 mx-2 sm:mx-8 xl:mx-4 2xl:mx-8">
            {/* El menu completo necesita ~1250 px: por debajo se usa el desplegable. */}
            <nav className="hidden xl:flex items-center justify-center space-x-5 2xl:space-x-10">
              <NavLink href="/catalog">{t("collection")}</NavLink>
              <NavLink href="/membresias">{t("memberships")}</NavLink>
            <Link
              href="/proceso"
              className="text-xs uppercase tracking-widest font-medium transition-colors hover:opacity-80 text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              {t("process")}
            </Link>
              <Link
                href="/colecciona"
                className="text-xs uppercase tracking-widest font-medium transition-colors hover:opacity-80 text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                {t("colecciona")}
              </Link>
              {showMagazine && (
              <Link
                href="/blog"
                className="text-xs uppercase tracking-widest font-medium transition-colors hover:opacity-80 text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                {t("magazine")}
              </Link>
              )}
              <button
                onClick={() => scrollToSection("testimonios")}
                className="text-xs uppercase tracking-widest font-medium transition-colors hover:opacity-80 text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                {t("testimonials")}
              </button>
            </nav>
          </div>

          <div className="flex-shrink-0">
            <div className="flex items-center sm:space-x-2">
              {/* Language switcher — hidden on mobile to avoid clutter */}
              <div className="hidden md:flex items-center mr-1">
                <LanguageSwitcher />
              </div>
              {/* Mobile menu button */}
              <Button
                variant="ghost"
                size="sm"
                className="xl:hidden rounded-none px-2 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? t("closeMenu") : t("openMenu")}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>

              <Link href="/cart" className="relative" aria-label={itemCount > 0 ? t("cartWithItems", { count: itemCount }) : t("openCart")}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-none px-2 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  aria-label={t("openCart")}
                >
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  {itemCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-rose-nude text-slate-900 text-xs rounded-full w-5 h-5 flex items-center justify-center font-medium" aria-hidden="true">
                      {itemCount > 0 ? 1 : 0}
                    </span>
                  )}
                </Button>
              </Link>

              {loading ? (
                <Button className="rounded-none px-3 sm:px-6 py-2 text-xs uppercase tracking-widest font-medium bg-slate-400 text-white cursor-not-allowed">
                  ...
                </Button>
              ) : user ? (
                <div className="flex items-center space-x-2">
                  <Link href="/dashboard">
                    <Button className="rounded-none px-3 sm:px-4 py-2 text-xs uppercase tracking-widest font-medium transition-all duration-300 bg-slate-800 text-white hover:bg-slate-700 flex items-center sm:space-x-2">
                      <User className="w-4 h-4 sm:w-3 sm:h-3" />
                      <span className="hidden sm:inline-block truncate max-w-[7rem] 2xl:max-w-[10rem]">
                        {profile?.full_name ||
                          (profile?.first_name && profile?.last_name
                            ? `${profile.first_name} ${profile.last_name}`
                            : null) ||
                          (user.user_metadata?.first_name && user.user_metadata?.last_name
                            ? `${user.user_metadata.first_name} ${user.user_metadata.last_name}`
                            : null) ||
                          user.email?.split("@")[0] ||
                          "Usuario"}
                      </span>
                      {/* Movil: solo el icono (el nombre se salia de la pantalla) */}
                      <span className="sr-only sm:hidden">
                        {profile?.first_name ||
                          user.user_metadata?.first_name ||
                          user.email?.split("@")[0]?.slice(0, 8) ||
                          "Usuario"}
                      </span>
                    </Button>
                  </Link>
                  <Button
                    onClick={handleLogout}
                    // Movil: "Cerrar sesion" ya esta en el menu desplegable.
                    className="hidden sm:inline-flex rounded-none px-2 py-2 text-xs bg-slate-600 text-white hover:bg-slate-500 transition-all duration-300"
                    title={t("signOut")}
                    aria-label={t("signOut")}
                  >
                    <LogOut className="w-3 h-3" aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <Link href="/auth/login">
                  <Button className="rounded-none px-3 sm:px-6 py-2 text-xs uppercase tracking-wider sm:tracking-widest font-medium transition-all duration-300 bg-slate-900 text-white hover:bg-slate-800">
                    {t("login")}
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile menu panel */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white border-t border-slate-200 shadow-lg">
          <nav className="container mx-auto px-4 py-4 flex flex-col space-y-4">
            <Link
              href="/catalog"
              className="text-sm uppercase tracking-widest font-medium text-slate-700 hover:text-slate-900 py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t("collection")}
            </Link>
            <Link
              href="/membresias"
              className="text-sm uppercase tracking-widest font-medium text-slate-700 hover:text-slate-900 py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t("memberships")}
            </Link>
            <Link
              href="/proceso"
              className="text-sm uppercase tracking-widest font-medium text-slate-700 hover:text-slate-900 py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t("process")}
            </Link>
            <Link
              href="/colecciona"
              className="text-sm uppercase tracking-widest font-medium text-slate-700 hover:text-slate-900 py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t("colecciona")}
            </Link>
            {showMagazine && (
            <Link
              href="/blog"
              className="text-sm uppercase tracking-widest font-medium text-slate-700 hover:text-slate-900 py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t("magazine")}
            </Link>
            )}
            <Link
              href="/#testimonios"
              className="text-sm uppercase tracking-widest font-medium text-slate-700 hover:text-slate-900 py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {t("testimonials")}
            </Link>
            <div className="md:hidden border-t border-slate-100 pt-4 mt-2">
              <LanguageSwitcher />
            </div>
            {user && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false)
                  handleLogout()
                }}
                className="flex items-center gap-2 text-sm uppercase tracking-widest font-medium text-red-600 hover:text-red-700 py-2 w-full text-left border-t border-slate-100 pt-4 mt-2"
              >
                <LogOut className="w-4 h-4" />
                {t("logout")}
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="text-xs uppercase tracking-widest font-medium transition-colors hover:opacity-80 text-slate-600 hover:text-slate-900 whitespace-nowrap"
    >
      {children}
    </Link>
  )
}
