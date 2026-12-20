import { test } from "node:test"
import assert from "node:assert/strict"
import { recordInterest } from "../lib/record-interest.ts"

function fakeClient(result: { error: unknown } | Error = { error: null }) {
  const calls: { table: string; row: any; options: any }[] = []
  return {
    calls,
    from(table: string) {
      return {
        async upsert(row: any, options: any) {
          calls.push({ table, row, options })
          if (result instanceof Error) throw result
          return result
        },
      }
    },
  }
}

test("una cuenta nueva queda en Leads con el correo en minúsculas", async () => {
  const client = fakeClient()
  await recordInterest(client, { email: " Ana@Mail.com ", name: "Ana Ruiz", phone: "600" })
  assert.deepEqual(client.calls[0].table, "leads")
  assert.deepEqual(client.calls[0].row, {
    email: "ana@mail.com",
    name: "Ana Ruiz",
    phone: "600",
    source: "organic_web",
    status: "lead",
  })
})

test("si ya era lead no se le cambia el origen ni el estado", async () => {
  const client = fakeClient()
  await recordInterest(client, { email: "ana@mail.com" })
  assert.deepEqual(client.calls[0].options, { onConflict: "email", ignoreDuplicates: true })
})

test("un fallo al anotar nunca bloquea el registro", async () => {
  await recordInterest(fakeClient(new Error("caida")), { email: "ana@mail.com" })
  await recordInterest(fakeClient({ error: { message: "x" } }), { email: "ana@mail.com" })
})
