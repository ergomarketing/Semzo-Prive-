"use client"

import { useEffect, useState } from "react"
import ReactMarkdown from "react-markdown"
import { cleanArticle, splitTables } from "@/lib/blog-content"

const inline = { p: ({ children }: { children?: React.ReactNode }) => <>{children}</> }

/** Texto del articulo, con la maquetacion de revista definida en .article-body (globals.css). */
export default function ArticleBody({ content, title }: { content: string; title: string }) {
  return (
    <div className="article-body">
      {splitTables(cleanArticle(content, title)).map((block, i) =>
        block.type === "text" ? (
          <ReactMarkdown key={i}>{block.text}</ReactMarkdown>
        ) : (
          <div key={i} className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  {block.head.map((cell, c) => (
                    <th key={c}>
                      <ReactMarkdown components={inline}>{cell}</ReactMarkdown>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c}>
                        <ReactMarkdown components={inline}>{cell}</ReactMarkdown>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      )}
    </div>
  )
}

/** Linea fina bajo la cabecera que avanza segun se lee. */
export function ReadingProgress() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const update = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight
      setProgress(total > 0 ? Math.min(1, window.scrollY / total) : 0)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      className="fixed left-0 top-16 z-40 h-0.5 w-full origin-left bg-indigo-dark"
      style={{ transform: `scaleX(${progress})` }}
    />
  )
}
