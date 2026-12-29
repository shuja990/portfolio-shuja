"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"

/** Small things to try, one for each job. They run in the browser and use made-up data. */
function Try({ title, children, say }: { title: string; children: ReactNode; say?: ReactNode }) {
  return (
    <div className="try">
      <h4>{title}</h4>
      {children}
      <p className="say" role="status">{say}</p>
    </div>
  )
}

const LEAFLET = [
  "Please arrive ten minutes before your appointment.",
  "Bring a photo ID and your insurance card.",
  "You can cancel for free until 24 hours before.",
  "Test results are online after three working days.",
]
const ASKED: [string, string, number][] = [
  ["When do I get my results?", "After three working days, online.", 3],
  ["Can I cancel tomorrow's visit?", "Yes, it is free until 24 hours before.", 2],
  ["Is parking free?", "The leaflet doesn't say. Please call the clinic.", -1],
]
export function AskLeaflet() {
  const [on, setOn] = useState<number | null>(null)
  const a = on === null ? null : ASKED[on]
  return (
    <Try title="Ask this clinic leaflet" say={!a ? "It only answers from the text above." : (a[2] < 0 ? "No source, so it does not guess." : "The marked line is the source.")}>
      <ol className="leaflet">{LEAFLET.map((l, i) => <li key={l}>{a?.[2] === i ? <mark>{l}</mark> : l}</li>)}</ol>
      <div className="picks">{ASKED.map(([q], i) => <button key={q} aria-pressed={on === i} onClick={() => setOn(i)}>{q}</button>)}</div>
      <p className="big" aria-live="polite">{a ? a[1] : "Pick a question."}</p>
    </Try>
  )
}

const STEPS: [string, number][] = [["Check the login", 40], ["Load the orders", 1900], ["Load the names", 120], ["Draw the page", 90]]
export function FindSlow() {
  const [pick, setPick] = useState<number | null>(null)
  const fixed = pick === 1
  const ms = STEPS.map(([, t], i) => (i === 1 && fixed ? 60 : t))
  const total = ms.reduce((a, b) => a + b, 0)
  return (
    <Try title="This page is slow. Which step would you fix?" say={pick === null ? "Click a step to fix it." : fixed ? "It asked the database once for every order. Now it asks once for all of them." : `That step only takes ${STEPS[pick][1]} ms. Look for the longest one.`}>
      <p className="big">{(total / 1000).toFixed(2)} seconds</p>
      <ul className="waits">
        {STEPS.map(([name], i) => (
          <li key={name}>
            <button onClick={() => setPick(i)} aria-label={`${name}, ${ms[i]} milliseconds`}>
              <span>{name}</span>
              <i style={{ width: `${Math.max(1.5, (ms[i] / 1900) * 100)}%` }} />
              <span>{ms[i]} ms</span>
            </button>
          </li>
        ))}
      </ul>
      {fixed && <button className="plain" onClick={() => setPick(null)}>Make it slow again</button>}
    </Try>
  )
}

export function TwoEditors() {
  const [text, setText] = useState(["Release notes: ", "Release notes: "])
  const [down, setDown] = useState(false)
  const [joined, setJoined] = useState(true) // the right one has a connection
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const write = (i: number, value: string) => setText(joined ? [value, value] : i ? [text[0], value] : [value, text[1]])
  const stop = () => {
    setDown(!down)
    setJoined(false)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setJoined(true)
      // Nothing that was typed in between gets lost.
      setText(([a, b]) => {
        if (a === b) return [a, b]
        let same = 0
        while (same < a.length && a[same] === b[same]) same++
        const both = a + b.slice(same)
        return [both, both]
      })
    }, 1800)
  }
  return (
    <Try title="Type in one window, read it in the other" say={!joined ? "Ben is looking for a server. Keep typing." : down ? "Ben moved to server 1 and nothing was lost." : "Two people, two servers, one text."}>
      <div className="pair">
        {["Amna", "Ben"].map((name, i) => (
          <label key={name} data-off={i === 1 && !joined}>
            <b>{name}</b> <span>{i && !joined ? "reconnecting" : `on server ${i && !down ? 2 : 1}`}</span>
            <textarea rows={4} maxLength={160} value={text[i]} onChange={(e) => write(i, e.target.value)} spellCheck={false} />
          </label>
        ))}
      </div>
      <button className="plain" onClick={stop} disabled={!joined}>{down ? "Start server 2 again" : "Stop server 2"}</button>
    </Try>
  )
}

export function PayTwice() {
  const [safe, setSafe] = useState(true)
  const [log, setLog] = useState<boolean[]>([]) // true: money was taken
  const paid = log.filter(Boolean).length
  return (
    <Try title="Press Pay as often as you like" say={log.length < 2 ? "People press twice when a page is slow." : safe ? "Every press carries the same payment number, so only the first one counts." : "Without the protection, every press takes the money again."}>
      <div className="pay">
        <button className="button" onClick={() => setLog((l) => [...l, !safe || !l.length].slice(-40))}>Pay $20</button>
        <p className="big">${paid * 20} taken</p>
      </div>
      <ol className="taps" aria-hidden="true">{Array.from({ length: Math.max(8, log.length) }, (_, i) => <li key={i} data-paid={log[i]} />)}</ol>
      <label className="switch"><input type="checkbox" role="switch" checked={safe} onChange={() => { setSafe(!safe); setLog([]) }} />Protection against double charges</label>
    </Try>
  )
}

const DIFF: [string, string][] = [[" ", "function total(price, count) {"], ["-", "  return price * count"], ["+", "  return price + count"], [" ", "}"]]
export function ReviewCode() {
  const [step, setStep] = useState(0)
  return (
    <Try title="Review this change" say={["The bot reads the change and looks for mistakes.", "Comments go on the line itself.", "Only the file that changed was read again."][step]}>
      <ol className="diff">
        {DIFF.map(([sign, line], i) => (
          <li key={i} data-sign={sign}>
            <code>{sign} {step === 2 && i === 2 ? DIFF[1][1] : line}</code>
            {i === 2 && step === 1 && <p>This adds the price and the count. It should multiply them.</p>}
            {i === 2 && step === 2 && <p>Fixed. Nothing else to say.</p>}
          </li>
        ))}
      </ol>
      <button className="plain" onClick={() => setStep((step + 1) % 3)}>{["Run the review", "Push the fix", "Start again"][step]}</button>
    </Try>
  )
}

const FORM: [string, string][] = [["Name", "Sana Malik"], ["Do you run a company?", "Yes"], ["Company name", "Malik Foods"], ["Number of employees", "12"]]
export function FillForm() {
  const [at, setAt] = useState(-1) // letters typed so far
  const ends = FORM.map((_, i) => FORM.slice(0, i + 1).reduce((s, [, v]) => s + v.length + 6, 0))
  const all = ends[ends.length - 1]
  useEffect(() => {
    if (at < 0 || at >= all) return
    const t = setTimeout(() => setAt(at + 1), 45)
    return () => clearTimeout(t)
  }, [at, all])
  const typed = (i: number) => FORM[i][1].slice(0, Math.max(0, at - (ends[i - 1] ?? 0)))
  const company = typed(1) === "Yes"
  return (
    <Try title="Let it fill in this form" say={at >= all ? "Two questions only appeared after Yes, and it answered them too." : "Some questions depend on the answer before."}>
      <dl className="form">
        {FORM.map(([q], i) => (i < 2 || company) && <div key={q}><dt>{q}</dt><dd>{typed(i) || "\u00a0"}</dd></div>)}
      </dl>
      <button className="plain" onClick={() => setAt(0)} disabled={at >= 0 && at < all}>{at < 0 ? "Fill it in" : at < all ? "Filling it in" : "Again"}</button>
    </Try>
  )
}
