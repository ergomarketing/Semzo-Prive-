import type { MetadataRoute } from "next"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // Zonas privadas
          "/admin/",
          "/api/",
          "/auth/",
          "/dashboard",
          "/my-account",
          "/membership/",
          // Carrito y flujos transaccionales
          "/cart",
          "/checkout",
          "/post-checkout",
          "/signup",
          "/onboarding",
          "/verify-identity",
          "/verification-complete",
          "/reservations",
          "/wishlist",
        ],
      },
    ],
    sitemap: "https://semzoprive.com/sitemap.xml",
    host: "https://semzoprive.com",
  }
}
