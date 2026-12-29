"use client"
import { useState, type FormEvent } from "react"
import { site } from "@/content/site"
import { tell } from "@/lib/live"
import { send } from "@/lib/send"

export function ContactForm() {
  const [state, setState] = useState<"open" | "sending" | "sent" | "failed">("open")
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const field = (k: string) => String(data.get(k) ?? "")
    if (field("website")) return setState("sent") // only robots fill in this one
    setState("sending")
    const ok = await send({ name: field("name"), email: field("email"), subject: `Portfolio: message from ${field("name")}`, message: field("message") })
    setState(ok ? "sent" : "failed")
  }
  if (state === "sent") return <p className="sent" role="status">Thank you, your message is on its way. I answer by email.</p>
  return (
    <form className="contact-form" onSubmit={submit}>
      <label>Your name<input name="name" required maxLength={100} autoComplete="name" /></label>
      <label>Your email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      <label className="wide">Message<textarea name="message" required rows={5} maxLength={4000} onChange={(e) => tell({ message: e.target.value })} /></label>
      <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="button" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Send message"}</button>
      {state === "failed" && <p role="alert">That did not work. Please write to <a href={`mailto:${site.email}`}>{site.email}</a>.</p>}
    </form>
  )
}
