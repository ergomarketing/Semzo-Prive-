/**
 * Anota en Leads a quien crea una cuenta, como persona que mostró interés.
 * Solo anota: no envía correos ni programa la secuencia, y no toca a quien ya estaba.
 */
export async function recordInterest(
  client: any,
  contact: { email: string; name?: string | null; phone?: string | null },
): Promise<void> {
  try {
    const { error } = await client.from("leads").upsert(
      {
        email: contact.email.toLowerCase().trim(),
        name: contact.name?.trim() || null,
        phone: contact.phone || null,
        source: "organic_web",
        status: "lead",
      },
      { onConflict: "email", ignoreDuplicates: true },
    )
    if (error) console.error("[recordInterest] no se pudo anotar (no bloquea):", error)
  } catch (e) {
    console.error("[recordInterest] no se pudo anotar (no bloquea):", e)
  }
}
