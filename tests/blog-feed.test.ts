import { test } from "node:test"
import assert from "node:assert/strict"
// @ts-ignore - node ejecuta el .ts directamente
import { feedItem, imageType } from "../lib/blog-feed.ts"

const post = {
  slug: "coco",
  title: "Coco & el <aire>",
  excerpt: "  **Coco** transformó\n la moda. ]]> fin",
  image_url: "https://x.com/a.PNG",
  created_at: "2026-12-08T10:00:00Z",
}

test("cada entrada lleva titulo escapado, enlace, fecha e imagen con su tipo", () => {
  const xml = feedItem(post, "coco-publico")
  assert.match(xml, /<title>Coco &amp; el &lt;aire&gt;<\/title>/)
  assert.match(xml, /<link>https:\/\/semzoprive\.com\/blog\/coco-publico<\/link>/)
  assert.match(xml, /<pubDate>Tue, 08 Dec 2026 10:00:00 GMT<\/pubDate>/)
  assert.match(xml, /<enclosure url="https:\/\/x\.com\/a\.PNG" type="image\/png" length="0" \/>/)
  assert.match(xml, /<description>Coco transformó la moda. \]\]&gt; fin<\/description>/)
})

test("una imagen relativa se convierte en direccion completa y se pueden anadir etiquetas", () => {
  const xml = feedItem({ ...post, excerpt: "Texto", image_url: "/images/a.jpg" }, "coco", "#bolsos")
  assert.match(xml, /url="https:\/\/semzoprive\.com\/images\/a\.jpg" type="image\/jpeg"/)
  assert.match(xml, /<description>Texto #bolsos<\/description>/)
})

test("sin imagen no hay adjunto", () => {
  assert.doesNotMatch(feedItem({ ...post, image_url: "" }, "coco"), /enclosure/)
})

test("tipo de imagen por extension", () => {
  assert.equal(imageType("https://x.com/a.webp?v=1"), "image/webp")
  assert.equal(imageType("https://x.com/a"), "image/jpeg")
})
