"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Upload, FileText, Trash2, ExternalLink, Plus, Loader2, Pencil, CalendarClock } from "lucide-react"
import Link from "next/link"
import { publicBlogSlug } from "@/lib/blog-slug-map"
import { slugifyBlog } from "@/lib/blog-slug"
import { BLOG_CATEGORIES } from "@/lib/blog-categories"
import { ImageUploader } from "@/app/components/image-uploader"
import { postStatus, scheduleDate, toInputValue } from "@/lib/blog-schedule"
import { parseMarkdownPost } from "@/lib/blog-markdown"

const formatWhen = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" }) : "—"

interface BlogPost {
  id?: string
  slug: string
  title: string
  created_at?: string
  author: string
  excerpt: string
  image_url?: string
  content?: string
  published?: boolean
  category?: string | null
}

export default function AdminBlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [publishAt, setPublishAt] = useState("")

  const [newPost, setNewPost] = useState({
    title: "",
    slug: "",
    excerpt: "",
    author: "Semzo Privé",
    category: "",
    content: "",
    image: "",
  })

  useEffect(() => {
    fetchPosts()
  }, [])

  const fetchPosts = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/blog?all=true")
      if (response.ok) {
        const data = await response.json()
        setPosts(Array.isArray(data) ? data : [])
      } else {
        setPosts([])
      }
    } catch {
      setPosts([])
    } finally {
      setLoading(false)
    }
  }

  // El listado de administracion ya trae el articulo completo, incluidos borradores y programados
  const handleOpenEdit = (post: BlogPost) => {
    setEditingPost(post)
    setEditDialogOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editingPost) return

    setEditing(true)
    try {
      const response = await fetch(`/api/blog`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: editingPost.slug,
          title: editingPost.title,
          content: editingPost.content,
          excerpt: editingPost.excerpt,
          image_url: editingPost.image_url,
          author: editingPost.author,
          category: editingPost.category || null,
          published: editingPost.published,
          created_at: editingPost.created_at,
        }),
      })

      if (response.ok) {
        alert("Artículo actualizado correctamente")
        setEditDialogOpen(false)
        setEditingPost(null)
        fetchPosts()
      } else {
        const error = await response.json()
        alert(error.error || "Error al actualizar el artículo")
      }
    } catch (error) {
      console.error("Error updating post:", error)
      alert("Error al actualizar el artículo")
    } finally {
      setEditing(false)
    }
  }

  // El archivo se lee aqui y se guarda igual que un articulo escrito en el panel
  const uploadMarkdown = async (file?: File) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith(".md")) {
      alert("Solo se permiten archivos Markdown (.md)")
      return
    }

    setUploading(true)
    try {
      const post = parseMarkdownPost(await file.text())
      if (!post) {
        alert("El archivo necesita un título (title) y texto")
        return
      }

      const response = await fetch("/api/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...post, slug: slugifyBlog(post.slug || post.title), published: true }),
      })

      if (response.ok) {
        const when = post.created_at && scheduleDate(post.created_at)
        alert(when ? `Artículo programado para el ${formatWhen(when)}` : "Artículo subido correctamente")
        fetchPosts()
      } else {
        const error = await response.json()
        alert(error.error || "Error al subir el archivo")
      }
    } catch (error) {
      console.error("Error uploading file:", error)
      alert("Error al subir el archivo")
    } finally {
      setUploading(false)
    }
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    await uploadMarkdown(input.files?.[0])
    input.value = ""
  }

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()

    // Que boton se ha pulsado: publicar ahora o programar
    const scheduling = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "schedule"
    const when = scheduling ? scheduleDate(publishAt) : null
    if (scheduling && !when) {
      alert("Elige un día y una hora futuros para programar el artículo")
      return
    }

    const title = newPost.title.trim()
    const slug = slugifyBlog(newPost.slug)

    if (!title || !slug || !newPost.content) {
      alert("Por favor completa todos los campos requeridos")
      return
    }

    setCreating(true)
    try {
      const response = await fetch("/api/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          excerpt: newPost.excerpt,
          author: newPost.author,
          category: newPost.category || null,
          content: newPost.content,
          image_url: newPost.image,
          published: true,
          ...(when ? { created_at: when } : {}),
        }),
      })

      if (response.ok) {
        alert(when ? `Artículo programado para el ${formatWhen(when)}` : "Artículo creado correctamente")
        setPublishAt("")
        setNewPost({ title: "", slug: "", excerpt: "", author: "Semzo Privé", category: "", content: "", image: "" })
        fetchPosts()
      } else {
        const error = await response.json()
        alert(error.error || "Error al crear el artículo")
      }
    } catch (error) {
      console.error("Error creating post:", error)
      alert("Error al crear el artículo")
    } finally {
      setCreating(false)
    }
  }

  const handleDeletePost = async (slug: string) => {
    if (!confirm("¿Estás seguro de que quieres eliminar este artículo?")) return

    try {
      const response = await fetch(`/api/blog?slug=${slug}`, {
        method: "DELETE",
      })

      if (response.ok) {
        alert("Artículo eliminado correctamente")
        fetchPosts()
      } else {
        alert("Error al eliminar el artículo")
      }
    } catch (error) {
      console.error("Error deleting post:", error)
      alert("Error al eliminar el artículo")
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="text-2xl font-serif text-[#1a2c4e]">Gestión de Semzo Magazine</CardTitle>
              <CardDescription>Administra los artículos del blog</CardDescription>
            </div>
            <div className="flex gap-3">
              <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" className="flex items-center gap-2 bg-transparent">
                  <ExternalLink className="h-4 w-4" />
                  Google Search Console
                </Button>
              </a>
              <Link href="/blog" target="_blank">
                <Button variant="outline" className="flex items-center gap-2 bg-transparent">
                  <ExternalLink className="h-4 w-4" />
                  Ver Blog Público
                </Button>
              </Link>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Artículo</DialogTitle>
          </DialogHeader>
          {editingPost && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-title">Título</Label>
                  <Input
                    id="edit-title"
                    value={editingPost.title}
                    onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-slug">Slug (URL)</Label>
                  <Input id="edit-slug" value={editingPost.slug} disabled className="bg-gray-100" />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-author">Autor</Label>
                  <Input
                    id="edit-author"
                    value={editingPost.author}
                    onChange={(e) => setEditingPost({ ...editingPost, author: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-category">Sección</Label>
                  <select
                    id="edit-category"
                    value={editingPost.category || ""}
                    onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                    className="w-full border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="">Sin sección</option>
                    {BLOG_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-date">Fecha de publicación</Label>
                  <Input
                    id="edit-date"
                    type="datetime-local"
                    value={toInputValue(editingPost.created_at)}
                    onChange={(e) =>
                      e.target.value &&
                      setEditingPost({ ...editingPost, created_at: new Date(e.target.value).toISOString() })
                    }
                  />
                  {postStatus(editingPost) === "scheduled" && (
                    <p className="text-xs text-amber-700">Se publicará solo en esa fecha.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-published">Estado</Label>
                  <select
                    id="edit-published"
                    value={editingPost.published ? "true" : "false"}
                    onChange={(e) => setEditingPost({ ...editingPost, published: e.target.value === "true" })}
                    className="w-full border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="true">{postStatus(editingPost) === "scheduled" ? "Programado" : "Publicado"}</option>
                    <option value="false">Borrador</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-excerpt">Resumen</Label>
                <Textarea
                  id="edit-excerpt"
                  value={editingPost.excerpt}
                  onChange={(e) => setEditingPost({ ...editingPost, excerpt: e.target.value })}
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Imagen Principal</Label>
                {editingPost.image_url && (
                  <div className="mb-2">
                    <img
                      src={editingPost.image_url || "/placeholder.svg"}
                      alt="Portada actual"
                      className="h-40 object-cover rounded-lg"
                    />
                  </div>
                )}
                <ImageUploader
                  label="Cambiar Imagen"
                  onImageUploaded={(url) => setEditingPost({ ...editingPost, image_url: url })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-content">Contenido (Markdown)</Label>
                <Textarea
                  id="edit-content"
                  value={editingPost.content || ""}
                  onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
                  className="min-h-[300px] font-mono"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditDialogOpen(false)} disabled={editing}>
                  Cancelar
                </Button>
                <Button onClick={handleSaveEdit} disabled={editing} className="bg-[#1a2c4e] hover:bg-[#1a2c4e]/90">
                  {editing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    "Guardar Cambios"
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="posts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="posts">Artículos</TabsTrigger>
          <TabsTrigger value="create">Crear Nuevo</TabsTrigger>
          <TabsTrigger value="upload">Subir Markdown</TabsTrigger>
        </TabsList>

        <TabsContent value="posts">
          <Card>
            <CardHeader>
              <CardTitle>Artículos ({posts.length})</CardTitle>
              <CardDescription>
                Programados: {posts.filter((p) => postStatus(p) === "scheduled").length}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1a2c4e]" />
                </div>
              ) : posts.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No hay artículos publicados. Crea tu primer artículo.</p>
              ) : (
                <ul className="space-y-4">
                  {posts.map((post) => (
                    <li
                      key={post.slug}
                      className="flex justify-between items-center p-4 border rounded-lg bg-white hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1">
                        {post.image_url && (
                          <img
                            src={post.image_url || "/placeholder.svg"}
                            alt={post.title}
                            className="w-16 h-16 object-cover rounded"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none" }}
                          />
                        )}
                        <FileText className="h-5 w-5 text-[#1a2c4e]" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-[#1a2c4e]">{post.title}</p>
                            {postStatus(post) === "published" ? (
                              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Publicado</span>
                            ) : postStatus(post) === "scheduled" ? (
                              <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">Programado</span>
                            ) : (
                              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Borrador</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">
                            Slug: {post.slug} | Autor: {post.author}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {postStatus(post) === "scheduled"
                              ? `Se publica el ${formatWhen(post.created_at)}`
                              : `Fecha: ${post.created_at ? new Date(post.created_at).toLocaleDateString("es-ES") : "—"}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(post)}
                          className="bg-blue-50 hover:bg-blue-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {postStatus(post) === "published" && (
                          <Link href={`/blog/${publicBlogSlug(post.slug)}`} target="_blank">
                            <Button variant="outline" size="sm">
                              Ver
                            </Button>
                          </Link>
                        )}
                        <Button variant="destructive" size="sm" onClick={() => handleDeletePost(post.slug)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="create">
          <Card>
            <CardHeader>
              <CardTitle>Crear Nuevo Artículo</CardTitle>
              <CardDescription>Escribe directamente el contenido de tu artículo</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePost} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Título *</Label>
                    <Input
                      id="title"
                      value={newPost.title}
                      onChange={(e) => {
                        setNewPost({
                          ...newPost,
                          title: e.target.value,
                          slug: slugifyBlog(e.target.value),
                        })
                      }}
                      placeholder="Título del artículo"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="slug">Slug (URL) *</Label>
                    <Input
                      id="slug"
                      value={newPost.slug}
                      onChange={(e) => setNewPost({ ...newPost, slug: e.target.value })}
                      onBlur={(e) => setNewPost({ ...newPost, slug: slugifyBlog(e.target.value) })}
                      placeholder="url-del-articulo"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="author">Autor</Label>
                    <Input
                      id="author"
                      value={newPost.author}
                      onChange={(e) => setNewPost({ ...newPost, author: e.target.value })}
                      placeholder="Nombre del autor"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-category">Sección</Label>
                    <select
                      id="new-category"
                      value={newPost.category}
                      onChange={(e) => setNewPost({ ...newPost, category: e.target.value })}
                      className="w-full border rounded-md px-3 py-2 text-sm"
                    >
                      <option value="">Sin sección</option>
                      {BLOG_CATEGORIES.map((c) => (
                        <option key={c.slug} value={c.slug}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="excerpt">Resumen</Label>
                    <Input
                      id="excerpt"
                      value={newPost.excerpt}
                      onChange={(e) => setNewPost({ ...newPost, excerpt: e.target.value })}
                      placeholder="Breve descripción del artículo"
                    />
                  </div>
                </div>

                <ImageUploader
                  label="Imagen Principal del Artículo"
                  onImageUploaded={(url) => setNewPost({ ...newPost, image: url })}
                />

                <div className="space-y-2">
                  <Label htmlFor="content">Contenido (Markdown) *</Label>
                  <Textarea
                    id="content"
                    value={newPost.content}
                    onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                    placeholder="Escribe el contenido en formato Markdown...&#10;&#10;Para insertar imágenes usa: ![descripción](URL_DE_LA_IMAGEN)"
                    className="min-h-[300px] font-mono"
                    required
                  />
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4 border-t pt-4">
                  <Button type="submit" value="now" className="bg-[#1a2c4e] hover:bg-[#1a2c4e]/90" disabled={creating}>
                    {creating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Guardando...
                      </>
                    ) : (
                      <>
                        <Plus className="mr-2 h-4 w-4" />
                        Publicar ahora
                      </>
                    )}
                  </Button>

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="publish-at">O elegir día y hora</Label>
                      <Input
                        id="publish-at"
                        type="datetime-local"
                        value={publishAt}
                        min={toInputValue(new Date().toISOString())}
                        onChange={(e) => setPublishAt(e.target.value)}
                      />
                    </div>
                    <Button type="submit" value="schedule" variant="outline" disabled={creating || !publishAt}>
                      <CalendarClock className="mr-2 h-4 w-4" />
                      Programar
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upload">
          <Card>
            <CardHeader>
              <CardTitle>Subir Archivo Markdown</CardTitle>
              <CardDescription>Sube un archivo .md con frontmatter para crear un artículo</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div
                className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  uploadMarkdown(e.dataTransfer.files?.[0])
                }}
              >
                <Upload className="h-10 w-10 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-600 mb-4">Arrastra un archivo Markdown aquí o haz clic para seleccionar</p>
                <label htmlFor="file-upload">
                  <Button asChild className="bg-[#1a2c4e] hover:bg-[#1a2c4e]/90" disabled={uploading}>
                    <span className="cursor-pointer">
                      {uploading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Subiendo...
                        </>
                      ) : (
                        <>
                          <Upload className="mr-2 h-4 w-4" />
                          Seleccionar Archivo (.md)
                        </>
                      )}
                    </span>
                  </Button>
                </label>
                <input
                  id="file-upload"
                  type="file"
                  accept=".md"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </div>

              <div className="p-4 border rounded-lg bg-gray-50">
                <p className="font-semibold mb-2 text-[#1a2c4e]">Ejemplo de Frontmatter:</p>
                <pre className="bg-gray-200 p-3 rounded text-sm overflow-x-auto">
                  {`---
title: "Título del Artículo"
date: "AAAA-MM-DD"
author: "Tu Nombre"
excerpt: "Resumen corto para la lista de posts."
image: "/ruta/a/tu/imagen.jpg"
slug: "titulo-en-minusculas-separado-por-guiones"
---

Tu contenido en Markdown aquí...`}
                </pre>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
