"use client"

import type React from "react"
import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  LayoutDashboard,
  Package,
  Calendar,
  Users,
  CreditCard,
  MapPin,
  Mail,
  MessageSquare,
  LogOut,
  Menu,
  X,
  Truck,
  AlertCircle,
  RefreshCw,
  Gift,
  FileText,
  Bell,
  ChevronDown,
  UserPlus,
  Handshake,
  Send,
} from "lucide-react"

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
  badge?: string
  category?: string
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [adminEmail, setAdminEmail] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  // Movil (<768 px): la barra lateral se sustituye por una barra superior y un menu desplegable.
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [expandedCategories, setExpandedCategories] = useState<string[]>(["general", "operations", "members", "content", "system"])

  useEffect(() => {
    if (pathname === "/admin/login") {
      setIsAdmin(false)
      return
    }
    let cancelled = false
    // Verificar la sesión contra la cookie httpOnly vía API (fuente de verdad).
    fetch("/api/admin/verify", { credentials: "include", cache: "no-store" })
      .then((res) => {
        if (cancelled) return
        if (res.ok) {
          setIsAdmin(true)
          setAdminEmail(localStorage.getItem("admin_email"))
        } else {
          setIsAdmin(false)
          setAdminEmail(null)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAdmin(false)
          setAdminEmail(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [pathname])

  const handleSignOut = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST", credentials: "include" })
    } catch {
      // continuar con el cierre local aunque falle la petición
    }
    localStorage.removeItem("admin_email")
    setIsAdmin(false)
    setAdminEmail(null)
    window.location.href = "/admin/login"
  }

  const navCategories = {
    general: {
      title: "General",
      items: [
        { label: "Dashboard", href: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: "Reportes", href: "/admin/reports", icon: <FileText className="h-4 w-4" /> },
      ],
    },
    inventory: {
      title: "Inventario & Reservas",
      items: [
        { label: "Inventario", href: "/admin/inventory", icon: <Package className="h-4 w-4" /> },
        { label: "Reservas", href: "/admin/reservations", icon: <Calendar className="h-4 w-4" /> },
        { label: "Logística", href: "/admin/logistics", icon: <Truck className="h-4 w-4" /> },
        { label: "Envíos", href: "/admin/shipping", icon: <MapPin className="h-4 w-4" /> },
      ],
    },
    members: {
      title: "Miembros & Pagos",
      items: [
        { label: "Miembros", href: "/admin/members", icon: <Users className="h-4 w-4" /> },
        { label: "Suscripciones", href: "/admin/subscriptions", icon: <RefreshCw className="h-4 w-4" /> },
        { label: "Pagos", href: "/admin/payments", icon: <CreditCard className="h-4 w-4" /> },
        { label: "Gift Cards", href: "/admin/gift-cards", icon: <Gift className="h-4 w-4" /> },
        { label: "Colecciona", href: "/admin/colecciona", icon: <RefreshCw className="h-4 w-4" /> },
        { label: "Referidos", href: "/admin/referrals", icon: <Gift className="h-4 w-4" /> },
        { label: "Partners", href: "/admin/partners", icon: <Handshake className="h-4 w-4" /> },
      ],
    },
    content: {
      title: "Contenido & Comunicación",
      items: [
        { label: "Blog", href: "/admin/blog", icon: <FileText className="h-4 w-4" /> },
        { label: "Leads", href: "/admin/leads", icon: <UserPlus className="h-4 w-4" /> },
        { label: "Newsletter", href: "/admin/newsletter", icon: <Mail className="h-4 w-4" /> },
        { label: "Email Logs", href: "/admin/email-logs", icon: <Mail className="h-4 w-4" /> },
        { label: "Prueba de Emails", href: "/admin/email-preview", icon: <Send className="h-4 w-4" /> },
        { label: "Chat", href: "/admin/chat", icon: <MessageSquare className="h-4 w-4" /> },
      ],
    },
    system: {
      title: "Sistema",
      items: [
        { label: "Alertas", href: "/admin/alerts", icon: <Bell className="h-4 w-4" /> },
        { label: "Auditoría", href: "/admin/audit-logs", icon: <FileText className="h-4 w-4" /> },
      ],
    },
  }

  // Cerrar el menu movil al cambiar de pagina.
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  // Bloquear el scroll del fondo mientras el menu movil esta abierto.
  useEffect(() => {
    if (!mobileMenuOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileMenuOpen])

  const toggleCategory = (category: string) => {
    setExpandedCategories((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category],
    )
  }

  const isItemActive = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`))

  const currentLabel =
    Object.values(navCategories)
      .flatMap((category) => category.items)
      .find((item) => isItemActive(item.href))?.label ?? "Panel"

  // Lista de secciones; `expanded` muestra titulos y etiquetas; `showAll` (menu movil) abre todas las categorias.
  const renderNav = (expanded: boolean, showAll = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {Object.entries(navCategories).map(([categoryKey, category]) => {
        const isExpanded = showAll || expandedCategories.includes(categoryKey)
        return (
          <div key={categoryKey} className="mb-2">
            {expanded && showAll && (
              <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{category.title}</p>
            )}
            {expanded && !showAll && (
              <button
                onClick={() => toggleCategory(categoryKey)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
              >
                <span>{category.title}</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
              </button>
            )}
            {(isExpanded || !expanded) && (
              <div className="space-y-0.5 mt-1">
                {category.items.map((item) => {
                  const isActive = isItemActive(item.href)
                  return (
                    <Link key={item.href} href={item.href}>
                      <div
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group ${
                          isActive
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        }`}
                      >
                        <span
                          className={`${isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"}`}
                        >
                          {item.icon}
                        </span>
                        {expanded && <span className="text-sm font-medium">{item.label}</span>}
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )

  if (pathname === "/admin/login") {
    return <>{children}</>
  }

  if (isAdmin === null) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Verificando acceso...</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Card className="w-full max-w-md shadow-xl border-border bg-card">
          <div className="p-8 text-center">
            <AlertCircle className="h-16 w-16 mx-auto mb-4 text-destructive" />
            <h3 className="text-xl font-semibold mb-3 text-foreground">Acceso Requerido</h3>
            <p className="mb-6 text-muted-foreground">Debes iniciar sesión como administrador.</p>
            <Button onClick={() => (window.location.href = "/admin/login")} className="w-full" size="lg">
              Iniciar Sesión
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex h-[100dvh] bg-background md:h-screen">
      {/* Menu movil: panel lateral superpuesto con etiquetas legibles */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menú del panel">
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-900/40"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col border-r border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-foreground">Semzo Privé</span>
                <span className="text-xs text-muted-foreground">Admin Panel</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(true, true)}
            <div className="border-t border-border bg-muted/30 p-3">
              <p className="truncate px-2 pb-2 text-xs text-muted-foreground">{adminEmail}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" asChild>
                  <Link href="/" target="_blank">
                    Ver web
                  </Link>
                </Button>
                <Button onClick={handleSignOut} variant="ghost" size="sm" className="flex-1 text-muted-foreground">
                  <LogOut className="mr-2 h-4 w-4" />
                  Salir
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Sidebar (escritorio) */}
      <aside
        className={`${sidebarOpen ? "w-72" : "w-20"} hidden md:flex transition-all duration-300 border-r border-border bg-card flex-col shadow-sm`}
      >
        {/* Header del sidebar */}
        <div className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            {sidebarOpen ? (
              <div className="flex items-center gap-3">
                <Image
                  src="/images/logo-semzo-prive.png"
                  alt="Semzo Privé"
                  width={40}
                  height={50}
                  className="object-contain"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-foreground">Semzo Privé</span>
                  <span className="text-xs text-muted-foreground">Admin Panel</span>
                </div>
              </div>
            ) : (
              <Image
                src="/images/logo-semzo-prive.png"
                alt="SP"
                width={32}
                height={40}
                className="object-contain mx-auto"
              />
            )}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg transition-colors hover:bg-accent text-muted-foreground hover:text-foreground"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Navegación con categorías */}
        {renderNav(sidebarOpen)}

        {/* User section */}
        <div className="border-t border-border p-4 bg-muted/30">
          {sidebarOpen && (
            <div className="px-2 py-2 mb-2">
              <p className="text-xs text-muted-foreground mb-1">Conectado como</p>
              <p className="text-sm font-medium text-foreground truncate">{adminEmail}</p>
            </div>
          )}
          <Button
            onClick={handleSignOut}
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            size="sm"
          >
            <LogOut className="h-4 w-4 mr-2" />
            {sidebarOpen && <span>Cerrar Sesión</span>}
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 overflow-hidden flex flex-col">
        {/* Barra superior movil */}
        <header className="flex items-center gap-3 border-b border-border bg-card px-3 py-2 shadow-sm md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={mobileMenuOpen}
            className="-ml-1 rounded-lg p-2 text-foreground transition-colors hover:bg-accent"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Semzo Privé · Admin</p>
            <p className="truncate text-sm font-semibold text-foreground">{currentLabel}</p>
          </div>
        </header>
        <header className="bg-card border-b border-border px-8 py-5 hidden md:flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Panel de Administración</h2>
              <p className="text-sm text-muted-foreground">Gestión de Semzo Privé</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link href="/" target="_blank">
                Ver Sitio Web
              </Link>
            </Button>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto max-md:overflow-x-hidden p-4 md:p-8 bg-background">{children}</div>
      </main>
    </div>
  )
}
