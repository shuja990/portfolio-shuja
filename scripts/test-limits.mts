/** Tries to get past the spending limits, with Netlify's own test store. `npx tsx scripts/test-limits.mts` */
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { getStore } from "@netlify/blobs"
import { BlobsServer } from "@netlify/blobs/server"
import { HOLD, LIMITS, check } from "../lib/server/limit"

const server = new BlobsServer({ directory: mkdtempSync(join(tmpdir(), "limits-")), token: "t" })
const { port } = await server.start()
let n = 0
type S = Parameters<typeof check>[2]
const fresh = () => getStore({ name: `s${n++}`, siteID: "site", token: "t", edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, consistency: "strong" }) as unknown as NonNullable<S>
let bad = 0
const is = (what: string, ok: boolean, got: unknown) => {
  if (!ok) bad++
  console.log(`${ok ? "ok " : "BAD"} ${what}: ${JSON.stringify(got)}`)
}
const at = (iso: string) => new Date(iso)
const spent = async (s: NonNullable<S>, key: string) => Number((await s.getWithMetadata(`dollars/${key}`, { type: "json" }))?.data ?? 0)

{ // One visitor asking too fast, then too much
  const s = fresh()
  const fast = []
  for (let i = 0; i < 6; i++) fast.push((await check("1.1.1.1", at("2027-01-01T10:00:00Z"), s)).mode)
  is(`more than ${LIMITS.perMinute} in a minute is refused`, fast.join() === "paid,paid,paid,paid,none,none", fast)
  let answered = 4
  for (let i = 1; i < 40; i++) if ((await check("1.1.1.1", at(`2027-01-01T11:${String(i).padStart(2, "0")}:00Z`), s)).mode !== "none") answered++
  is("one visitor stops at the daily limit", answered === LIMITS.perDay, answered)
  is("another visitor can still ask", (await check("2.2.2.2", at("2027-01-01T12:00:00Z"), s)).mode !== "none", "")
  is("a new day starts again", (await check("1.1.1.1", at("2027-01-02T00:00:00Z"), s)).mode === "paid", "")
  const six = [await check("2001:db8:1:2::1", at("2027-01-03T00:00:00Z"), s), await check("2001:db8:1:2:9:9:9:9", at("2027-01-03T00:00:00Z"), s)]
  is("new IPv6 addresses from one home count as one visitor", six[1].left === LIMITS.perDay - 2, six[1].left)
}
for (const servers of [1, 6]) { // 60 different visitors at the same moment, on one server and spread over six
  const s = fresh()
  // Netlify checks and writes in one step. Its test store does not, so writes take turns here.
  let last: Promise<unknown> = Promise.resolve()
  const oneStep = { ...s, getWithMetadata: s.getWithMetadata.bind(s), setJSON: (...a: Parameters<typeof s.setJSON>) => (last = last.then(() => s.setJSON(...a))) as ReturnType<typeof s.setJSON> }
  const copies = servers === 1 ? [check] : await Promise.all(Array.from({ length: servers }, async (_, i) => ((await import(`../lib/server/limit.ts?server=${i}`)) as { check: typeof check }).check))
  const quiet = console.error
  console.error = () => {}
  const all = await Promise.all(Array.from({ length: 60 }, (_, i) => copies[i % copies.length](`9.9.${i}.1`, at("2027-02-01T10:00:00Z"), oneStep)))
  console.error = quiet
  const paid = all.filter((x) => x.mode === "paid").length
  is(`a rush cannot go over the daily money (${servers} servers)`, paid * HOLD <= LIMITS.dollarsPerDay + 1e-9 && paid > 0, { paid, dollars: paid * HOLD })
  is("the store agrees", (await spent(s, "2027-02-01")) <= LIMITS.dollarsPerDay + 1e-9, await spent(s, "2027-02-01"))
}
{ // Normal answers cost far less than what is held back
  const s = fresh()
  let paid = 0
  for (let i = 0; i < 30; i++) {
    const x = await check(`8.8.${i}.1`, at("2027-03-01T10:00:00Z"), s)
    if (x.mode === "paid") {
      paid++
      await x.settle(0.0002)
    }
  }
  is("the money held back is returned", paid === 30 && Math.abs((await spent(s, "2027-03-01")) - 0.006) < 1e-6, { paid, dollars: await spent(s, "2027-03-01") })
}
{ // A month of days that each reach the limit
  const s = fresh()
  let total = 0
  for (let d = 1; d <= 28; d++) for (let i = 0; i < 20; i++) {
    const x = await check(`7.${d}.${i}.1`, at(`2027-04-${String(d).padStart(2, "0")}T10:00:00Z`), s)
    if (x.mode === "paid") total += HOLD
  }
  is("the month stops too", total <= LIMITS.dollarsPerMonth + 1e-9, total)
}
{ // The store is down
  const broken = { getWithMetadata: async () => { throw new Error("down") }, setJSON: async () => ({ modified: false }) }
  const quiet = console.error
  console.error = () => {}
  const x = await check("1.1.1.1", new Date(), broken)
  console.error = quiet
  is("no working counter means nothing is paid for", x.mode === "free", x.mode)
}
await server.stop()
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)
