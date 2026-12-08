import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore - node ejecuta el .ts directamente
import { postStatus, isLive, scheduleDate, toInputValue } from "../lib/blog-schedule.ts"

const now = new Date("2026-12-08T12:00:00Z")

test("un articulo con fecha futura esta programado y no se ve", () => {
  const post = { published: true, created_at: "2026-12-15T09:00:00Z" }
  assert.equal(postStatus(post, now), "scheduled")
  assert.equal(isLive(post, now), false)
})

test("cuando llega su hora se publica solo", () => {
  const post = { published: true, created_at: "2026-12-08T12:00:00Z" }
  assert.equal(postStatus(post, now), "published")
  assert.equal(isLive(post, now), true)
})

test("un borrador no se ve aunque tenga fecha pasada", () => {
  assert.equal(postStatus({ published: false, created_at: "2026-01-01T00:00:00Z" }, now), "draft")
  assert.equal(isLive({ published: false }, now), false)
})

test("un publicado antiguo sin fecha sigue visible", () => {
  assert.equal(isLive({ published: true }, now), true)
})

test("programar exige una fecha futura valida", () => {
  assert.equal(scheduleDate("2026-12-15T09:00:00Z", now), "2026-12-15T09:00:00.000Z")
  assert.equal(scheduleDate("2026-12-01T09:00:00Z", now), null)
  assert.equal(scheduleDate("", now), null)
  assert.equal(scheduleDate("manana", now), null)
})

test("la fecha se muestra en la hora local del campo y vuelve a ser el mismo momento", () => {
  const value = toInputValue("2026-12-15T09:30:00.000Z")
  assert.match(value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  assert.equal(new Date(value).toISOString(), "2026-12-15T09:30:00.000Z")
  assert.equal(toInputValue(""), "")
  assert.equal(toInputValue(undefined), "")
})
