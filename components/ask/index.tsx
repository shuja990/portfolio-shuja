"use client"
import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { byId } from "@/content/knowledge"
import { soundOn } from "@/lib/sound"
import { Answer } from "./answer"
import { Trace } from "./trace"
import { Drawing, useMachine } from "./machine-view"
import { useAsk } from "./use-ask"

const READY = ["Has Shuja worked with payments?", "Show me a project with many AI agents", "Write to Shuja that I want to talk about a job"]
const JOB = "Is Shuja a fit for this job? "

export function AskMachine({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const place = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const go = useRef<HTMLButtonElement>(null)
  const [question, setQuestion] = useState("")
  const [flat, setFlat] = useState(false)
  const [inside, setInside] = useState(false)
  const [loud, setLoud] = useState(false)
  const [pin, setPin] = useState<string | null>(null)
  const touched = useRef(false)

  const machine = useMachine(canvas, overlay, {
    onFail: () => setFlat(true),
    onPin: setPin,
    // A visitor who does nothing still sees the machine work once.
    onReady: () => setTimeout(() => !touched.current && demo(), 900),
  })
  const { turn, ask, demo, breaks, setBreaks } = useAsk(machine)

  /** The question flies from the button into the hopper. */
  const fly = () => {
    const from = go.current?.getBoundingClientRect()
    const to = machine.current?.hopper()
    if (!from || !to || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const dot = document.createElement("i")
    dot.className = "flying"
    document.body.append(dot)
    const [x, y] = [from.left + from.width / 2, from.top + from.height / 2]
    const mid = `translate(${(x + to.x) / 2}px, ${Math.min(y, to.y) - 60}px) scale(.8)`
    dot.animate([{ transform: `translate(${x}px, ${y}px) scale(1.6)` }, { transform: mid }, { transform: `translate(${to.x}px, ${to.y}px) scale(.55)` }], { duration: 420, easing: "cubic-bezier(.4,.1,.5,1)" }).finished.finally(() => dot.remove())
  }
  const submit = (q: string) => {
    if (!q.trim()) return box.current?.focus()
    touched.current = true
    setPin(null)
    setQuestion("")
    if (box.current) box.current.style.height = ""
    box.current?.blur()
    if (innerWidth < 900) place.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    fly()
    void ask(q)
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit(question)
  }
  const toggle = (what: "model" | "search") => {
    touched.current = true
    setBreaks((b) => ({ ...b, [what]: !b[what] }))
  }
  const asked = turn.from !== "example"
  const note = pin ? byId.get(pin) : null

  return (
    <section className="hero" data-asked={asked} aria-label="Introduction">
      <div className="talk">
        {children}
        <form className="ask" onSubmit={onSubmit}>
          <label htmlFor="question">Ask my AI agent about my work</label>
          <div className="field">
            <textarea
              ref={box} id="question" rows={1} maxLength={4000} value={question} placeholder="A question or a job ad"
              onFocus={() => (touched.current = true)}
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
            <button ref={go}>Ask</button>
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
            <Answer turn={turn} onGate={(yes) => machine.current?.gate(yes)} />
            <p className="small">Answers come from AI models by OpenAI, Anthropic or Google and can be wrong. Please don&apos;t type anything private.</p>
          </div>
        )}
      </div>

      <i data-rail />
      <div className="right">
        <div className="place" ref={place}>
          {flat ? <Drawing turn={turn} onPin={setPin} /> : (
            <>
              <canvas ref={canvas} role="img" aria-label="A steel machine that shows how the agent works. A red ball stands for the question. It rolls over a board where every pin is one note, through one of three funnels, one for each AI model, and into a tray." />
              <div className="tags" ref={overlay} aria-hidden="true" />
            </>
          )}
          {note && (
            <aside className="note" role="status">
              <button aria-label="Close" onClick={() => setPin(null)}>×</button>
              <strong>{note.title}</strong>
              <p>{note.text}</p>
            </aside>
          )}
          {!flat && <button className="sound" aria-pressed={loud} onClick={() => {
            setLoud(!loud)
            soundOn(!loud)
          }}>{loud ? "Sound on" : "Sound off"}</button>}
        </div>
        {asked && <Trace turn={turn} open={inside} breaks={breaks} onBreak={toggle} onAgain={() => submit(turn.question)} onOpen={() => {
          setInside(!inside)
          machine.current?.lookInside(!inside)
        }} />}
      </div>

    </section>
  )
}
