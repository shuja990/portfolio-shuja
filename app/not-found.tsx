import type { Metadata } from "next"
import Link from "next/link"
import { site } from "@/content/site"

export const metadata: Metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <main className="lost">
      <h1>Page not found</h1>
      <p>There is no page at this address.</p>
      <Link className="button" href="/">Go to the start page</Link>
      <p>Or write to me: <a href={`mailto:${site.email}`}>{site.email}</a></p>
    </main>
  )
}
