/**
 * Asks the ready questions once and keeps the real answers with their real timing.
 * They are shown, marked as saved, when live answers are off.
 *
 *   npm run dev      (with the keys)
 *   node scripts/record.mjs http://localhost:3000
 */
import { writeFileSync } from "node:fs"

const base = process.argv[2] ?? "http://localhost:3000"
const questions = ["Has Shuja worked with payments?", "Show me a project with many AI agents", "Write to Shuja that I want to talk about a job"]
const answers = []
for (const question of questions) {
  const began = Date.now()
  const res = await fetch(`${base}/api/ask`, { method: "POST", headers: { "content-type": "application/json", origin: base, "x-forwarded-for": `record-${Math.random()}` }, body: JSON.stringify({ question }) })
  const events = []
  let rest = ""
  const decoder = new TextDecoder()
  for await (const bytes of res.body) {
    rest += decoder.decode(bytes, { stream: true })
    const lines = rest.split("\n")
    rest = lines.pop()
    for (const line of lines) {
      const e = JSON.parse(line)
      const last = events.at(-1)
      const at = Date.now() - began
      if (e.type === "text" && last?.e.type === "text" && at - last.at < 60) last.e.text += e.text
      else events.push({ at, e: e.type === "end" ? { ...e, left: null } : e })
    }
  }
  if (!events.some((x) => x.e.type === "text")) throw new Error(`no answer to: ${question}`)
  answers.push({ question, events })
  console.log(`\n${question} (${events.at(-1).at} ms)\n${events.map((x) => x.e.text ?? "").join("")}`)
}
const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
writeFileSync(new URL("../content/saved.json", import.meta.url), `${JSON.stringify({ date, answers }, null, 1)}\n`)
