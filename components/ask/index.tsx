"use client"
import Image from "next/image"
import { Stand } from "@/components/stand"
import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { Answer } from "./answer"
import { Trace } from "./trace"
import { useAsk } from "./use-ask"

const READY = ["Has Shuja worked with payments?", "Show me a project with many AI agents", "Write to Shuja that I want to talk about a job"]
const JOB = "Is Shuja a fit for this job? "

export function AskAgent({ children }: { children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const [question, setQuestion] = useState("")
  const [inside, setInside] = useState(false)
  const { turn, ask, breaks, setBreaks } = useAsk()

  const submit = (q: string) => {
    if (!q.trim()) return box.current?.focus()
    setQuestion("")
    if (box.current) box.current.style.height = ""
    box.current?.blur()
    void ask(q)
    // The page gets shorter with the first question, so scroll when that is done.
    if (innerWidth < 900) setTimeout(() => place.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit(question)
  }
  const toggle = (what: "model" | "search") => setBreaks((b) => ({ ...b, [what]: !b[what] }))
  const asked = turn.from !== "example"

  return (
    <section className="hero" data-scene data-asked={asked} aria-label="Introduction">
      <div className="talk">
        {children}
        <form className="ask" onSubmit={onSubmit}>
          <label htmlFor="question">Ask my AI agent about my work</label>
          <div className="field">
            <textarea
              ref={box} id="question" rows={1} maxLength={4000} value={question} placeholder="A question or a job ad"
              onChange={(e) => {
                setQuestion(e.target.value)
                e.target.style.height = "auto"
                e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  submit(question)
                }
              }}
            />
            <button>Ask</button>
          </div>
          <div className="ready">
            {READY.map((q) => <button key={q} type="button" onClick={() => submit(q)}>{q}</button>)}
            <button type="button" onClick={() => {
              setQuestion(JOB)
              const b = box.current
              b?.focus()
              requestAnimationFrame(() => b?.setSelectionRange(JOB.length, JOB.length))
            }}>Check a job ad</button>
          </div>
        </form>
        {asked && (
          <div className="reply-box">
            <Answer turn={turn} />
            <p className="small">Answers come from AI models by OpenAI, Anthropic or Google and can be wrong. Please don&apos;t type anything private.</p>
          </div>
        )}
      </div>

      <div className="right">
        <figure ref={place}>
          <Stand app="site">
            <Image src="/work/site.webp" alt="This site as four layers: the screen with a question and its answer, the server with its limits, the AI, and the notes about my work." width={1400} height={1120} priority />
          </Stand>
          <figcaption>This site, taken apart. Your question goes through all four layers.</figcaption>
        </figure>
        {asked && <Trace turn={turn} open={inside} breaks={breaks} onBreak={toggle} onAgain={() => submit(turn.question)} onOpen={() => setInside(!inside)} />}
      </div>
    </section>
  )
}
