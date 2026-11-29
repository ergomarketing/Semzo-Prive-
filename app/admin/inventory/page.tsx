import InventorySystem from "../../components/inventory-system"
import ReservationCalendar from "../../components/reservation-calendar"
import BagOrderManager from "../../components/admin/bag-order-manager"
import CatalogImageEditor from "../../components/admin/catalog-image-editor"
import Navbar from "../../components/navbar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function AdminInventoryPage() {
  return (
    <>
      <Navbar />
      {/* En movil (<768 px) sin el hueco de la barra publica (no se muestra en /admin) ni margenes dobles. */}
      <main className="min-h-screen bg-slate-50 md:pt-24">
        <div className="container mx-auto px-0 py-0 md:px-4 md:py-8">
          <div className="mb-4 md:mb-8">
            <h1 className="text-2xl font-serif text-slate-900 mb-1 md:text-3xl md:mb-2">Panel de Administración</h1>
            <p className="text-sm text-slate-600 md:text-base">Gestiona el inventario y reservas de bolsos</p>
          </div>

          <Tabs defaultValue="inventory" className="w-full">
            {/* Movil: fila con scroll horizontal; escritorio: rejilla de 4 columnas como antes */}
            <TabsList className="flex w-full max-w-3xl justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-4">
              <TabsTrigger value="inventory" className="shrink-0">Inventario</TabsTrigger>
              <TabsTrigger value="order" className="shrink-0">Ordenar Catálogo</TabsTrigger>
              <TabsTrigger value="editor" className="shrink-0">Editor de Fotos</TabsTrigger>
              <TabsTrigger value="calendar" className="shrink-0">Calendario</TabsTrigger>
            </TabsList>

            <TabsContent value="inventory" className="mt-4 md:mt-6">
              <InventorySystem />
            </TabsContent>

            <TabsContent value="order" className="mt-4 md:mt-6">
              <BagOrderManager />
            </TabsContent>

            <TabsContent value="editor" className="mt-4 md:mt-6">
              <CatalogImageEditor />
            </TabsContent>

            <TabsContent value="calendar" className="mt-4 md:mt-6">
              <ReservationCalendar />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </>
  )
}
