// Descuento de cupones en el carrito. Lo usan el carrito (lo que ve la clienta) y los
// endpoints de cobro (lo que se cobra en Stripe), para que el importe sea siempre el mismo.
//
// Regla: un cupón de PORCENTAJE (p. ej. PRIVE50) descuenta solo la cuota de la membresía
// (incluida Petite), nunca los Pases de Bolso. Un cupón de IMPORTE FIJO descuenta del total.

export type CartCoupon = {
  type: "percent" | "fixed"
  /** Porcentaje (type "percent") o euros (type "fixed"). */
  discount: number
}

/** Cuota de la membresía Petite en céntimos (la misma que añade al carrito la ficha del bolso). */
export const PETITE_MEMBERSHIP_CENTS = 1999

/** "19.99€" / "59€" / "19,99 €" → céntimos. */
export function priceToCents(price: string | number | null | undefined): number {
  if (typeof price === "number") return Number.isFinite(price) ? Math.round(price * 100) : 0
  const n = Number.parseFloat(String(price || "").replace("€", "").replace(",", ".").trim())
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

/** Céntimos de los artículos de membresía (itemType "membership") de un carrito. */
export function membershipItemsCents(items: { itemType?: string; price: string }[]): number {
  return items
    .filter((item) => (item.itemType || "").toLowerCase() === "membership")
    .reduce((sum, item) => sum + priceToCents(item.price), 0)
}

/** Descuento del cupón en céntimos. `membershipCents` es la parte de cuota; `otherCents`, el resto (pases). */
export function couponDiscountCents(coupon: CartCoupon | null | undefined, membershipCents: number, otherCents: number): number {
  if (!coupon || !(coupon.discount > 0)) return 0
  const membership = Math.max(0, membershipCents)
  if (coupon.type === "percent") return Math.round((membership * Math.min(coupon.discount, 100)) / 100)
  return Math.min(Math.round(coupon.discount * 100), membership + Math.max(0, otherCents))
}
