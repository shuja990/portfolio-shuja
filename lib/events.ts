/** What the server tells the page while it works. One JSON object per line. */
export type Hit = { n: number; id: string; score: number }
export type JobRow = { ask: string; have: string | null; level: string | null }
export type MachineEvent =
  | { type: "search"; query: string; by: "meaning" | "words"; ms: number; hits: Hit[]; why?: string }
  | { type: "tools"; names: string[]; ms: number }
  | { type: "model"; name: string; maker: string; ok: boolean; ms: number; why?: string }
  | { type: "text"; text: string }
  | { type: "show"; project: string }
  | { type: "job"; have: JobRow[]; missing: string[] }
  | { type: "email"; subject: string; message: string }
  | { type: "off"; why: "limit" | "fast" | "busy" }
  | { type: "end"; ms: number; tokens: { in: number; out: number }; usd: number; left: number | null }

export type Ask = {
  question: string
  history?: { question: string; answer: string }[]
  breaks?: { model?: boolean; search?: boolean }
}
