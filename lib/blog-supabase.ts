import { getServiceClient } from "@/lib/supabase-service"
import { createClient as createBrowserClient } from "@supabase/supabase-js"

export interface BlogPost {
  id?: string
  slug: string
  title: string
  content: string
  excerpt: string
  image_url?: string
  author: string
  category?: string | null
  published: boolean
  created_at?: string
  updated_at?: string
}

export async function listPosts(): Promise<BlogPost[]> {
  // Use anon client for public reads - server client requires auth context
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("published", true)
    .lte("created_at", new Date().toISOString()) // los programados salen cuando llega su hora
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[v0] Error listando posts:", error.message)
    return []
  }
  return data || []
}

export async function listAllPosts(): Promise<BlogPost[]> {
  const supabase = getServiceClient() // solo se llama desde rutas que ya exigen sesion de administracion
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[v0] Error listando todos los posts:", error.message)
    return []
  }
  return data || []
}

export async function getPost(slug: string): Promise<BlogPost | null> {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("published", true)
    .lte("created_at", new Date().toISOString())
    .single()

  if (error) {
    console.error("[v0] Error obteniendo post:", error.message)
    return null
  }
  return data
}

export async function createPost(post: Omit<BlogPost, "id" | "updated_at">): Promise<{ success: boolean; data?: BlogPost; error?: string }> {
  const supabase = getServiceClient() // solo se llama desde rutas que ya exigen sesion de administracion
  const { data, error } = await supabase
    .from("blog_posts")
    .insert([{ ...post, updated_at: new Date().toISOString() }])
    .select()
    .single()

  if (error) {
    console.error("[v0] Error creando post:", error.message)
    return { success: false, error: error.message }
  }
  return { success: true, data }
}

export async function updatePost(slug: string, updates: Partial<BlogPost>): Promise<{ success: boolean; error?: string }> {
  const supabase = getServiceClient() // solo se llama desde rutas que ya exigen sesion de administracion
  const { error } = await supabase
    .from("blog_posts")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("slug", slug)

  if (error) {
    console.error("[v0] Error actualizando post:", error.message)
    return { success: false, error: error.message }
  }
  return { success: true }
}

export async function deletePost(slug: string): Promise<{ success: boolean; error?: string }> {
  const supabase = getServiceClient() // solo se llama desde rutas que ya exigen sesion de administracion
  const { error } = await supabase
    .from("blog_posts")
    .delete()
    .eq("slug", slug)

  if (error) {
    console.error("[v0] Error eliminando post:", error.message)
    return { success: false, error: error.message }
  }
  return { success: true }
}
