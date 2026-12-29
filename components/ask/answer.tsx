"use client"
import { useState, type ReactNode } from "react"
import { byId } from "@/content/knowledge"
import { work } from "@/content/projects"
import { site } from "@/content/site"
import { send } from "@/lib/send"
import { find, savedOn, textOf, type Turn } from "./use-ask"

/** Numbers from the notes, in the order of their first use, become links. */
export function sources(turn: Turn) {
  const ids = new Map<number, string>()
  for (const s of find(turn, "search")) for (const h of s.hits) ids.set(h.n, h.id)
  return ids
}
/** Turns the model's plain text into paragraphs, lists, bold words and source numbers. */
function Text({ text, ids, order }: { text: string; ids: Map<number, string>; order: number[] }) {
  const inline = (line: string) =>
    line.replace(/\s+(?=\[\d)/g, "").replace(/\[(\d+(?:\s*,\s*\d+)+)\]/g, (_, list: string) => list.split(",").map((n) => `[${n.trim()}]`).join("")).split(/(\[\d+\]|\*\*[^*]+\*\*)/g).map((part, i): ReactNode => {
      const n = /^\[(\d+)\]$/.exec(part)
      if (n) {
        const id = ids.get(Number(n[1]))
        if (!id) return null
        return <a key={i} className="cite" href={`#source-${id}`} aria-label={`Source: ${byId.get(id)?.title}`}>{order.indexOf(Number(n[1])) + 1}</a>
      }
      if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>
      return part.replace(/\s+$/, (s) => (s ? " " : ""))
    })
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>)
    list = []
  }
  for (const line of text.split("\n")) {
    const item = /^\s*[-*•]\s+(.*)/.exec(line)
    if (item) list.push(item[1])
    else {
      flush()
      if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>)
    }
  }
  flush()
  return <>{blocks}</>
}

function status(turn: Turn): string {
  const last = turn.events.at(-1)?.e
  if (!last) return "Searching"
  if (last.type === "search") return "Reading what it found"
  if (last.type === "model") return last.ok ? "Thinking" : "One model failed, trying the next"
  if (last.type === "tools" || last.type === "show" || last.type === "job" || last.type === "email") return "Using its tools"
  return "Writing the answer"
}

export function Answer({ turn, onGate }: { turn: Turn; onGate: (yes: boolean) => void }) {
  const text = textOf(turn)
  const off = find(turn, "off")[0]
  const ids = sources(turn)
  const order = [...new Set([...text.matchAll(/\[([\d,\s]+)\]/g)].flatMap((m) => m[1].split(",").map(Number)))].filter((n) => ids.has(n))
  const used = order.map((n) => byId.get(ids.get(n)!)!)
  const job = find(turn, "job")[0]
  const show = find(turn, "show")[0]
  const email = find(turn, "email")[0]
  const project = work.find((m) => m.id === show?.project)
  const end = find(turn, "end")[0]
  const found = find(turn, "search")[0]?.hits.slice(0, 3).map((h) => byId.get(h.id)!) ?? []

  return (
    <section className="answer" aria-live="polite" aria-busy={!turn.shown}>
      <h2>{turn.question.length > 160 ? `${turn.question.slice(0, 160).trimEnd()}…` : turn.question}</h2>
      {!turn.shown ? (
        <p className="status">{status(turn)}</p>
      ) : (
        <div className="reply">
          {text && <Text text={text} ids={ids} order={order} />}
          {off && !text && (
            <>
              <p>
                {off.why === "fast" ? "That was a lot of questions in one minute. Please wait a moment and ask again." : turn.lost ? "The agent can't be reached right now. " : off.why === "busy" ? "None of the AI models answered this time. " : "Live AI answers are off right now. "}
                {off.why !== "fast" && (found.length ? "This is what the search found on its own:" : <>You can write to me at <a href={`mailto:${site.email}`}>{site.email}</a>.</>)}
              </p>
              {off.why !== "fast" && found.map((p) => <p key={p.id} className="found"><strong>{p.title}.</strong> {p.text}</p>)}
            </>
          )}
          {job && (
            <table className="job">
              <caption>Checked by plain code against the CV</caption>
              <tbody>
                {job.have.map((r) => <tr key={r.ask}><th scope="row">{r.ask}</th><td className="yes">{r.level ?? "Yes"}</td></tr>)}
                {job.missing.map((m) => <tr key={m}><th scope="row">{m}</th><td className="no">Not on the CV</td></tr>)}
              </tbody>
            </table>
          )}
          {project && <a className="button" href={`#${project.id}`}>See {project.name} below</a>}
          {email && <Gate key={turn.id} subject={email.subject} message={email.message} onGate={onGate} />}
          {used.length > 0 && (
            <ol className="sources" aria-label="Sources">
              {used.map((p) => (
                <li key={p.id} id={`source-${p.id}`}>{p.url ? <a href={p.url}>{p.title}</a> : p.title}{p.url === site.cv && <span> (CV)</span>}</li>
              ))}
            </ol>
          )}
          <p className="origin">
            {turn.from === "example" && `An example, saved on ${savedOn}. Ask your own question for a live answer.`}
            {turn.from === "saved" && `Live answers are off right now, so this is the saved answer from ${savedOn}.`}
            {turn.from === "live" && end && text && `Answered live in ${(end.ms / 1000).toFixed(1)} seconds.`}
            {turn.from === "live" && end?.left !== null && end?.left !== undefined && end.left <= 5 && ` ${end.left === 0 ? "That was your last question" : `You have ${end.left} more`} for today.`}
          </p>
        </div>
      )}
    </section>
  )
}

/** The email stays here until the visitor decides. */
function Gate({ subject, message, onGate }: { subject: string; message: string; onGate: (yes: boolean) => void }) {
  const [state, setState] = useState<"open" | "sending" | "sent" | "no" | "failed">("open")
  const [mail, setMail] = useState({ name: "", email: "", subject, message })
  if (state === "sent") return <p className="gate-done">Sent. Shuja will answer to {mail.email}.</p>
  if (state === "no") return <p className="gate-done">Not sent. The draft is gone.</p>
  const set = (k: keyof typeof mail) => (e: { target: { value: string } }) => setMail({ ...mail, [k]: e.target.value })
  return (
    <form className="gate" onSubmit={async (e) => {
      e.preventDefault()
      setState("sending")
      const ok = await send({ ...mail, message: mail.message.replace(/\[your name\]/gi, mail.name) })
      setState(ok ? "sent" : "failed")
      if (ok) onGate(true)
    }}>
      <label>Your name<input required maxLength={100} autoComplete="name" value={mail.name} onChange={set("name")} /></label>
      <label>Your email, for the reply<input type="email" required autoComplete="email" value={mail.email} onChange={set("email")} /></label>
      <label>Subject<input required maxLength={150} value={mail.subject} onChange={set("subject")} /></label>
      <label>Message<textarea required rows={6} maxLength={2000} value={mail.message} onChange={set("message")} /></label>
      <div className="row">
        <button className="button" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Yes, send it"}</button>
        <button type="button" className="button quiet" onClick={() => { setState("no"); onGate(false) }}>No, throw it away</button>
      </div>
      {state === "failed" && (
        <p role="alert">It could not be sent from here. <a href={`mailto:${site.email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.message)}`}>Open it in your email app</a> instead.</p>
      )}
    </form>
  )
}
