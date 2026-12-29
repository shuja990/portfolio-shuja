/** Tries to get past the spending limits. `npm run test:limits` */
import { HOLD, LIMITS, check } from "../lib/server/limit"
import { type Store, memoryStore } from "../lib/server/store"

/** Slow enough that many visitors really meet in the middle of a change. */
function fresh(): Store {
  const s = memoryStore()
  const wait = () => new Promise((r) => setTimeout(r, Math.random() * 4))
  return { read: async (k) => (await wait(), s.read(k)), write: async (k, v, e) => (await wait(), s.write(k, v, e)) }
}
let bad = 0
const is = (what: string, ok: boolean, got: unknown) => {
  if (!ok) bad++
  console.log(`${ok ? "ok " : "BAD"} ${what}: ${JSON.stringify(got)}`)
}
const at = (iso: string) => new Date(iso)
const spent = async (s: Store, month: string) => (await s.read(`limits/${month}.json`))!.data as { dollars: number; dollarsToday: number }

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
  const copies = servers === 1 ? [check] : await Promise.all(Array.from({ length: servers }, async (_, i) => ((await import(`../lib/server/limit.ts?server=${i}`)) as { check: typeof check }).check))
  const quiet = console.error
  console.error = () => {}
  const all = await Promise.all(Array.from({ length: 60 }, (_, i) => copies[i % copies.length](`9.9.${i}.1`, at("2027-02-01T10:00:00Z"), s)))
  console.error = quiet
  const paid = all.filter((x) => x.mode === "paid").length
  is(`a rush cannot go over the daily money (${servers} servers)`, paid * HOLD <= LIMITS.dollarsPerDay + 1e-9 && paid > 0, { paid, dollars: paid * HOLD })
  const { dollarsToday } = await spent(s, "2027-02")
  is("the store agrees", Math.abs(dollarsToday - paid * HOLD) < 1e-9 || (dollarsToday >= paid * HOLD && dollarsToday <= LIMITS.dollarsPerDay + 1e-9), dollarsToday)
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
  const { dollars, dollarsToday } = await spent(s, "2027-03")
  is("the money held back is returned", paid === 30 && Math.abs(dollars - 0.006) < 1e-6 && Math.abs(dollarsToday - 0.006) < 1e-6, { paid, dollars, dollarsToday })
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
{ // An answer that starts before midnight and ends after it
  const s = fresh()
  const late = await check("1.1.1.1", at("2027-05-01T23:59:59Z"), s)
  await check("2.2.2.2", at("2027-05-02T00:00:01Z"), s)
  if (late.mode === "paid") await late.settle(0.001)
  const { dollars, dollarsToday } = await spent(s, "2027-05")
  is("yesterday's answer does not lower today's count", Math.abs(dollarsToday - HOLD) < 1e-9 && Math.abs(dollars - HOLD - 0.001) < 1e-9, { dollars, dollarsToday })
}
{ // Thousands of addresses in one day
  const s = memoryStore()
  for (let i = 0; i < 2100; i++) await check(`6.${i >> 8}.${i & 255}.1`, at("2027-06-01T10:00:00Z"), s)
  const { visitors } = (await s.read("limits/2027-06.json"))!.data as { visitors: object }
  is("a flood of addresses cannot fill the store", Object.keys(visitors).length === 2000, Object.keys(visitors).length)
}
{ // The store is down
  const broken: Store = { read: async () => { throw new Error("down") }, write: async () => false }
  const quiet = console.error
  console.error = () => {}
  const x = await check("1.1.1.1", new Date(), broken)
  console.error = quiet
  is("no working counter means nothing is paid for", x.mode === "free", x.mode)
}
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)
