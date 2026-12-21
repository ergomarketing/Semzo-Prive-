"use client"

import { trMsg } from "@/lib/tr-api"
import { apiEn } from "@/lib/api-messages"
import { useTr } from "@/app/hooks/useTr"
import { tr } from "@/lib/tr"
import { useState, type FormEvent } from "react"

const SCORES = Array.from({ length: 11 }, (_, i) => i) // 0..10

export default function FeedbackForm() {
  useTr()
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState("")
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<"idle" | "submitting" | "done">("idle")
  const [errorMessage, setErrorMessage] = useState("")

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    if (rating === null) {
      setErrorMessage(tr("Elige una puntuación del 0 al 10 antes de enviar.", "Choose a score from 0 to 10 before sending."))
      return
    }

    setErrorMessage("")
    setStatus("submitting")

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment, consentToPublish: consent }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(tr(data.error || "No se pudo enviar tu opinión", apiEn(data.error) ?? "We couldn't send your feedback"))
      }

      setStatus("done")
    } catch (error) {
      setErrorMessage(error instanceof Error ? trMsg(error.message) : tr("No se pudo enviar tu opinión", "We couldn't send your feedback"))
      setStatus("idle")
    }
  }

  if (status === "done") {
    return (
      <div className="max-w-lg w-full text-center">
        <p className="text-xs uppercase tracking-widest text-indigo-dark mb-3 font-medium">{tr("Gracias", "Thank you")}</p>
        <h1 className="font-serif text-3xl md:text-4xl font-light text-slate-900 mb-4 leading-tight">
          {tr("Tu opinión ha sido recibida", "We've received your feedback")}
        </h1>
        <p className="text-slate-600 leading-relaxed">
          {tr("Erika y el equipo de SEMZO PRIVÉ la leerán personalmente. Gracias por ayudarnos a mejorar tu experiencia.", "Erika and the SEMZO PRIVÉ team will read it personally. Thank you for helping us improve your experience.")}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-lg w-full">
      <div className="text-center mb-8">
        <p className="text-xs uppercase tracking-widest text-indigo-dark mb-3 font-medium">{tr("Tu opinión cuenta", "Your opinion matters")}</p>
        <h1 className="font-serif text-3xl md:text-4xl font-light text-slate-900 leading-tight">
          {tr("¿Cómo fue tu experiencia?", "How was your experience?")}
        </h1>
        <p className="text-slate-600 mt-4 leading-relaxed">
          {tr("¿Qué probabilidad hay de que nos recomiendes a una amiga? Solo te llevará un momento.", "How likely are you to recommend us to a friend? It only takes a moment.")}
        </p>
      </div>

      <fieldset className="mb-6">
        <legend className="sr-only">{tr("Puntuación del 0 al 10", "Score from 0 to 10")}</legend>
        <div className="grid grid-cols-11 gap-1.5">
          {SCORES.map((score) => (
            <button
              key={score}
              type="button"
              onClick={() => setRating(score)}
              aria-pressed={rating === score}
              className={`aspect-square rounded-md text-sm font-medium border transition-colors ${
                rating === score
                  ? "bg-indigo-dark text-white border-indigo-dark"
                  : "bg-white text-slate-700 border-slate-200 hover:border-rose-pastel"
              }`}
            >
              {score}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-xs text-slate-500 mt-2">
          <span>{tr("Nada probable", "Not at all likely")}</span>
          <span>{tr("Muy probable", "Very likely")}</span>
        </div>
      </fieldset>

      <div className="mb-6">
        <label htmlFor="comment" className="block text-sm font-medium text-slate-700 mb-2">
          {tr("¿Algo que quieras contarnos? (opcional)", "Anything you'd like to tell us? (optional)")}
        </label>
        <textarea
          id="comment"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={4}
          maxLength={2000}
          className="w-full rounded-md border border-slate-200 p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-pastel"
          placeholder={tr("Cuéntanos qué te encantó o qué podríamos mejorar", "Tell us what you loved or what we could improve")}
        />
      </div>

      <label className="flex items-start gap-3 mb-6 text-sm text-slate-600 leading-relaxed">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-dark focus:ring-rose-pastel"
        />
        {tr("Autorizo que SEMZO PRIVÉ muestre mi opinión (con mi nombre e inicial) en la web.", "I allow SEMZO PRIVÉ to show my review (with my name and initial) on the website.")}
      </label>

      {errorMessage && (
        <p role="alert" className="text-sm text-red-600 mb-4">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="w-full bg-indigo-dark text-white py-3 rounded-md text-sm uppercase tracking-widest font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        {status === "submitting" ? "Enviando..." : tr("Dejar mi opinión", "Send my feedback")}
      </button>
    </form>
  )
}
