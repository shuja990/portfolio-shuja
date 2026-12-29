export type Step = { name: string; note?: string; many?: number; you?: boolean }
export type Work = {
  id: string // the name the AI agent uses for it
  name: string
  line: string
  about: string[]
  stack: string
  links: [string, string][]
  /** What the product looks like. Some have a screen recording as well. */
  alt: string
  video?: boolean
  steps?: { list: Step[]; back?: string }
}

export const work: Work[] = [
  {
    id: "lifepilot", name: "LifePilot", line: "A planning assistant made of several AI agents",
    about: [
      "Ask for a weekend in Lisbon under €400. Four agents research at the same time, others budget and plan, and an agent on another company's model checks the result and can send it back.",
      "Anything with a real effect waits for a person. The approval is stored in Postgres and checked in code, so an agent that forgets to ask still cannot act.",
    ],
    stack: "Google ADK, TypeScript, Hono, Next.js, Postgres. Switches between Gemini, Groq, DeepSeek and OpenRouter when one fails.",
    links: [["Open LifePilot", "https://lifepilot-web.onrender.com"], ["Code", "https://github.com/shuja990/lifepilot-multiagent"]],
    steps: {
      list: [
        { name: "Orchestrator", note: "Picks the route" },
        { name: "Researchers", note: "All at the same time", many: 4 },
        { name: "Planner", note: "Recommends, budgets, plans" },
        { name: "Verifier", note: "A different company's model" },
        { name: "You approve", note: "Nothing real happens before this", you: true },
      ],
      back: "Sent back for changes, up to twice",
    },
    alt: "LifePilot answers two questions in a chat. It shows which agent takes over and which tool it uses.",
  },
  {
    id: "f1", name: "Formula\u00a01 chatbot", line: "RAG over race results and Wikipedia",
    about: [
      "A language model only knows what happened before it was trained. This one first searches about 1,000 pieces of text by meaning, then answers with numbered sources, so it knows how the 2026 season ended.",
      "The data reloads every month with GitHub Actions. If a source is down, the old data stays.",
    ],
    stack: "Next.js, Gemini, PostgreSQL with pgvector.",
    links: [["Open the chatbot", "https://f1-rag-chatbot.vercel.app"]],
    video: true, alt: "The chatbot is asked who won the 2026 drivers' championship and answers with a table and two sources.",
  },
  {
    id: "domquake", name: "domquake", line: "An npm package that finds fragile tests",
    about: [
      "Automatic tests often find a button by its position. When the page changes they click the wrong one, sometimes without failing.",
      "domquake makes 17 everyday changes to a page, reports which Playwright locators break and suggests stronger ones, each tested the same way.",
    ],
    stack: "JavaScript, Node.js, Playwright. Open source.",
    links: [["Try it in the browser", "https://shuja990.github.io/domquake/"], ["Code", "https://github.com/shuja990/domquake"]],
    video: true, alt: "domquake changes a small shop page step by step and counts which locators still find the right button.",
  },
  {
    id: "resume", name: "Resume Agent", line: "An agent that asks when it isn't sure",
    about: [
      "It turns career notes into a CV. When it cannot confirm a fact it stops and asks. No answer never counts as a yes: the detail is left out.",
      "Each run has a budget, everyone together has a daily budget, and the score comes from plain code, so the same CV always gets the same score.",
    ],
    stack: "Claude Agent SDK, Next.js, TypeScript, Docker.",
    links: [["Code", "https://github.com/shuja990/resume-generator"]],
    alt: "The Resume Agent asks what it should do and takes career details, a job description or an existing CV.",
  },
]

export const more: { name: string; about: string; link?: [string, string] }[] = [
  { name: "PR Review", about: "Reads Bitbucket pull requests with Claude and comments on the lines that need work. On the next push it skips files that did not change. It tracks what each review costs.", link: ["Code", "https://github.com/shuja990/pr-review-bot"] },
  { name: "SmartFormBot", about: "Fills in long web forms in a real browser, including questions that only appear after another answer. A new form needs a settings file, not new code. Private code." },
  { name: "This site", about: "The agent above, its search index, its spending limits and the 3D machine.", link: ["Code", "https://github.com/shuja990/portfolio-shuja"] },
]

/** Websites with a picture: file name, name, what it is, link. */
export const sites: [string, string, string, string][] = [
  ["midalta", "Midalta Innovation", "Consulting company", "https://xenodochial-saha-b77c1d.netlify.app/"],
  ["minister", "Minister Pearnel Charles Jr.", "Jamaican politician", "https://stunning-gumption-a3f080.netlify.app/"],
  ["jaya", "Jamaican American Youth Alliance", "Youth organisation with donations", "https://dazzling-almeida-b28d62.netlify.app/"],
  ["glam", "Glam Shack", "Online shop with payments", "https://glam-shackk.vercel.app/"],
  ["hotel", "Resort Hotel", "Room reservations", "https://react-resort-hotel-reservation.netlify.app/"],
  ["care", "Healthcare App", "Doctor appointments with text messages", "https://healthcare.devmations.com/"],
  ["price", "PriceWatch", "Emails you when a price drops", "https://pricewatch.devmations.com/"],
  ["brain", "Brain Wave", "Website for an AI product", "https://brainwave.devmations.com/"],
]

/** Older client and practice work: name, what it is, link. */
export const earlier: [string, string, string?][] = [
  ["Documents Editor", "shared editing with GPT suggestions", "https://documentseditor.devmations.com/"],
  ["Mock Interview AI", "spoken answers with feedback", "https://moc-interview.vercel.app/"],
  ["FinanceFlow", "bank accounts with Plaid and Dwolla", "https://securebank.devmations.com/"],
  ["Podcast AI", "text to podcast-style audio", "https://podcast-ai.devmations.com/"],
  ["Events App", "event booking with Stripe", "https://events.devmations.com/"],
  ["Backdrop AI", "AI photo editing", "https://backdrop-ai.devmations.com/"],
  ["IntelliSummarizer", "summaries of long articles", "https://summarize-ai.devmations.com/"],
  ["Devmations AI", "chat assistant with Gemini", "https://ai.devmations.com/"],
  ["Kelly's Watersports", "tour booking in Jamaica"],
  ["TechHireHub", "booking technicians", "https://idyllic-kitsune-b05596.netlify.app/login"],
  ["VQ Points", "reward points for users", "https://vqpoints.web.app/"],
  ["EAN Search", "products by barcode", "https://eansearch-21c92.web.app/"],
  ["RoomRendezvous", "university meeting rooms", "https://delightful-strudel-21da81.netlify.app/"],
  ["I-CONTA", "tax and loan calculators", "https://reliable-douhua-a0cd31.netlify.app/"],
  ["AccessMatic", "user roles and permissions", "https://upbeat-galileo-cfa75c.netlify.app/"],
  ["InsightHub", "sales dashboard", "https://peaceful-fermi-170007.netlify.app/#/dashboard"],
  ["Poker Game", "online poker", "https://cerulean-boba-8706a2.netlify.app/login"],
  ["Swiss Swipe", "swipe to plan a trip", "https://dancing-tartufo-58eccc.netlify.app/"],
  ["Invoice Generator", "invoices in the browser", "https://invoice-generator-shuja.netlify.app/"],
  ["Fashion Flix", "online shop", "https://objective-jennings-a2a6d7.netlify.app/"],
  ["FlashCart", "online shop", "https://hardcore-villani-9d21cb.netlify.app/"],
  ["Caribbean Restaurant Association", "website and training dashboard", "https://magnificent-fudge-f1bb30.netlify.app/"],
  ["Caribbean Research Institute", "website", "https://sensational-treacle-a612bb.netlify.app/"],
  ["WebCraft", "agency website with Builder.io", "https://precious-salmiakki-1517da.netlify.app/"],
  ["Black Forest Artz", "art gallery", "https://black-forest-artz.web.app/"],
  ["Religious Website", "website the owner can edit", "https://ivabraham.netlify.app/"],
]
