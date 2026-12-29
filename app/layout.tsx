import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import type { ReactNode } from "react"
import { site } from "@/content/site"
import "./globals.css"

const mona = localFont({ src: "./mona-sans.woff2", weight: "200 900", variable: "--mona", display: "swap", declarations: [{ prop: "font-stretch", value: "75% 125%" }] })

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  authors: [{ name: site.name, url: site.github }],
  alternates: { canonical: "/" },
  // Test copies stay out of the search results.
  robots: process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production" ? { index: false } : undefined,
  openGraph: { type: "website", url: "/", title: site.title, description: site.description, siteName: site.name },
  twitter: { card: "summary_large_image", title: site.title, description: site.description },
}
export const viewport: Viewport = { themeColor: "#3b111c" }

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  url: site.url,
  email: site.email,
  jobTitle: "Senior Product Engineer",
  worksFor: { "@type": "Organization", name: "Bitsol Technologies" },
  sameAs: [site.github, site.linkedin],
  knowsAbout: ["Full-stack web development", "AI agents", "Retrieval-augmented generation", "TypeScript", "React", "Next.js", "Node.js", "Python"],
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={mona.variable}>
      <body>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
      </body>
    </html>
  )
}
