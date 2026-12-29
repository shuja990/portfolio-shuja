"use client"
import { byId, pieces } from "@/content/knowledge"
import { find, type Turn } from "./use-ask"

const words: Record<string, string> = { search_work: "search", compare_job_ad: "compare with CV", show_project: "show project", write_email: "write email" }

type Row = { name: string; from: number; to: number; note: string; bad?: boolean }
function rowsOf(turn: Turn) {
  const rows: Row[] = []
  let writing: number | null = null
  for (const { at, e } of turn.events) {
    if (e.type === "search") rows.push({ name: e.by === "meaning" ? "Search by meaning" : "Search by words", from: at - e.ms, to: at, note: e.why ? "backup" : `${e.ms} ms`, bad: !!e.why })
    if (e.type === "model") rows.push({ name: e.name.replace(/^.*\//, ""), from: at - e.ms, to: at, note: e.ok ? `${e.ms} ms` : "failed", bad: !e.ok })
    if (e.type === "tools") rows.push({ name: `Tool: ${e.names.map((n) => words[n] ?? n).join(", ")}`, from: at - 1, to: at, note: "" })
    if (e.type === "text" && writing === null) writing = at
    if (e.type === "end" && writing !== null) rows.push({ name: "Writing the answer", from: writing, to: at, note: `${Math.max(1, at - writing)} ms` })
  }
  // Count from the first step, not from the moment the request left the browser.
  const start = Math.min(...rows.map((r) => Math.max(0, r.from)))
  return rows.map((r) => ({ ...r, from: Math.max(0, r.from) - start, to: r.to - start }))
}

export function Trace({ turn, open, onOpen, breaks, onBreak, onAgain }: { turn: Turn; open: boolean; onOpen: () => void; breaks: { model: boolean; search: boolean }; onBreak: (what: "model" | "search") => void; onAgain: () => void }) {
  const rows = rowsOf(turn)
  const total = Math.max(1, ...rows.map((r) => r.to))
  const end = find(turn, "end")[0]
  const searches = find(turn, "search")
  return (
    <section className="trace" aria-label="How this answer was made">
      <header>
        <h2>Trace</h2>
        {end && <p>{(end.ms / 1000).toFixed(1)} s{end.usd > 0 && `, $${end.usd.toFixed(5)}`}</p>}
        <button aria-expanded={open} onClick={onOpen}>{open ? "Less" : "Details"}</button>
      </header>
      <ol className="steps">
        {rows.map((r, i) => (
          <li key={i} data-bad={r.bad}>
            <span>{r.name}</span>
            <span className="track"><i style={{ left: `${(r.from / total) * 99}%`, width: `max(3px, ${((r.to - r.from) / total) * 99}%)` }} /></span>
            <span className="ms">{r.note}</span>
          </li>
        ))}
        {!rows.length && <li><span>Waiting for the first step</span></li>}
      </ol>
      <div className="breaks">
        <span>Test it:</span>
        <label><input type="checkbox" role="switch" checked={breaks.model} onChange={() => onBreak("model")} />first model fails</label>
        <label><input type="checkbox" role="switch" checked={breaks.search} onChange={() => onBreak("search")} />search is slow</label>
        {(breaks.model || breaks.search) && <button onClick={onAgain}>Ask again</button>}
      </div>
      {open && (
        <div className="deep">
          {searches.map((s, k) => (
            <div key={k}>
              <h3>{k === 0 ? "Closest notes" : `Second search: ${s.query}`}</h3>
              <ol className="hits">{s.hits.map((h) => <li key={h.id}><span>{byId.get(h.id)?.title}</span><b>{h.score.toFixed(3)}</b></li>)}</ol>
            </div>
          ))}
          <p>
            {end && end.tokens.in > 0 && `${end.tokens.in.toLocaleString("en-US")} tokens read, ${end.tokens.out} written. `}
            The agent knows {pieces.length} short notes from my CV and public projects, and nothing else. The search compares 256-number embeddings; if it takes longer than 1.8 seconds, a word search answers. If a model has not started after 2.5 seconds, one from another company starts too.
          </p>
          <p>Spending is limited per answer, per visitor, per day and per month. At the limit it stops using paid models.</p>
          <details>
            <summary>Read all {pieces.length} notes</summary>
            <dl>{pieces.map((p) => <div key={p.id}><dt>{p.title}</dt><dd>{p.text}</dd></div>)}</dl>
          </details>
        </div>
      )}
    </section>
  )
}
