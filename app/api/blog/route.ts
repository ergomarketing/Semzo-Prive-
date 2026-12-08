import { type NextRequest, NextResponse } from "next/server"
import { listPosts, getPost, createPost, deletePost, listAllPosts } from "@/lib/blog-supabase"
import { slugifyBlog } from "@/lib/blog-slug"
import { requireAdminAuth } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get("slug")
    const all = searchParams.get("all") === "true"

    // El listado completo incluye borradores: solo administracion. Los articulos publicados siguen siendo publicos.
    if (all) {
      const authError = await requireAdminAuth()
      if (authError) return authError
    }

    if (slug) {
      const post = await getPost(slug)
      if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 })
      return NextResponse.json(post)
    }

    const posts = all ? await listAllPosts() : await listPosts()
    return NextResponse.json(posts)
  } catch (error) {
    console.error("[v0] Error fetching blog posts:", error)
    return NextResponse.json({ error: "Error fetching posts" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const authError = await requireAdminAuth()
  if (authError) return authError
  try {
    const body = await request.json()
    const { content, excerpt, image_url, author, published, category } = body
    const title = typeof body.title === "string" ? body.title.trim() : ""
    const slug = typeof body.slug === "string" ? slugifyBlog(body.slug) : ""
    const publishAt = typeof body.created_at === "string" ? new Date(body.created_at) : null

    if (!title || !slug || !content) {
      return NextResponse.json({ error: "title, slug y content son obligatorios" }, { status: 400 })
    }

    const result = await createPost({
      title,
      slug,
      content,
      excerpt: excerpt || content.substring(0, 150),
      image_url: image_url || "",
      author: author || "Semzo Privé",
      category: category || null,
      published: published ?? false,
      // Fecha de publicacion: si es futura, el articulo queda programado
      ...(publishAt && !Number.isNaN(publishAt.getTime()) ? { created_at: publishAt.toISOString() } : {}),
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: result.data })
  } catch (error) {
    console.error("[v0] Error creando post:", error)
    return NextResponse.json({ error: "Error creating post" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const authError = await requireAdminAuth()
  if (authError) return authError
  try {
    const body = await request.json()
    const { slug, ...updates } = body

    if (!slug) return NextResponse.json({ error: "Slug requerido" }, { status: 400 })

    const { updatePost } = await import("@/lib/blog-supabase")
    const result = await updatePost(slug, updates)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error actualizando post:", error)
    return NextResponse.json({ error: "Error updating post" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const authError = await requireAdminAuth()
  if (authError) return authError
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get("slug")

    if (!slug) return NextResponse.json({ error: "Slug requerido" }, { status: 400 })

    const result = await deletePost(slug)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error eliminando post:", error)
    return NextResponse.json({ error: "Error deleting post" }, { status: 500 })
  }
}
