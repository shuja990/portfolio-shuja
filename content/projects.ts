/** One layer of a product. The first one is always its screen. */
export type Part = { name: string; text: string; tone: "paper" | "ink" | "red" | "steel"; big?: string; lines?: string[]; art?: "team" | "dots" }
export type Work = {
  id: string // the name the AI agent uses for it
  name: string
  line: string
  parts: Part[]
  stack: string
  links: [string, string][]
  /** What the product looks like. Some have a screen recording as well. */
  alt: string
  video?: boolean
}

export const work: Work[] = [
  {
    id: "lifepilot", name: "LifePilot", line: "A planning assistant made of several AI agents",
    parts: [
      { name: "The screen", text: "Ask for a weekend in Lisbon under €400.", tone: "paper" },
      { name: "The agents", text: "Four research at the same time. Others recommend, budget and plan.", tone: "red", art: "team" },
      { name: "The checker", text: "An agent on another company's model checks the plan and can send it back twice.", tone: "ink", big: "2x", lines: ["Reads the plan", "Looks for problems", "Passes it or returns it"] },
      { name: "Your yes", text: "Anything with a real effect waits in Postgres until you approve it. The code checks this, not the AI.", tone: "steel", big: "OK?", lines: ["Plan ready", "Waiting for you", "Nothing sent yet"] },
    ],
    stack: "Google ADK, TypeScript, Hono, Next.js, Postgres. Switches between Gemini, Groq, DeepSeek and OpenRouter when one fails.",
    links: [["Open LifePilot", "https://lifepilot-web.onrender.com"], ["Code", "https://github.com/shuja990/lifepilot-multiagent"]],
    alt: "LifePilot asks what you are trying to do. Plan a weekend in Lisbon under €400 is typed in.",
  },
  {
    id: "f1", name: "Formula\u00a01 chatbot", line: "RAG over race results and Wikipedia",
    parts: [
      { name: "The screen", text: "Ask who won the 2026 championship. An AI model alone would not know.", tone: "paper" },
      { name: "The search", text: "Finds the closest of about 1,000 pieces of text by meaning.", tone: "ink", big: "1,000", art: "dots" },
      { name: "The AI", text: "Gemini writes the answer from those pieces, with numbered sources.", tone: "red", big: "[1]", lines: ["Reads what was found", "Writes the answer", "Names its sources"] },
      { name: "The data", text: "Race results and Wikipedia, loaded again every month. If a source is down, the old data stays.", tone: "steel", big: "2026", lines: ["Race results", "Wikipedia", "New every month"] },
    ],
    stack: "Next.js, Gemini, PostgreSQL with pgvector.",
    links: [["Open the chatbot", "https://f1-rag-chatbot.vercel.app"]],
    video: true, alt: "The chatbot is asked who won the 2026 drivers' championship and answers with a table and two sources.",
  },
  {
    id: "domquake", name: "domquake", line: "An npm package that finds fragile tests",
    parts: [
      { name: "The screen", text: "Tests often find a button by its position. Move the button and the test clicks the wrong one.", tone: "paper" },
      { name: "The changes", text: "It makes 17 small changes to a copy of the page, the kind developers make every week.", tone: "ink", big: "17", lines: ["Banner on top", "New order", "Extra wrapper", "Similar name", "Other capitals"] },
      { name: "The check", text: "After each change it looks if the test still finds the same button. A wrong button counts as worse than none.", tone: "steel", big: "9/14", lines: ["Found", "Found", "Finds nothing", "Wrong button"] },
      { name: "The fix", text: "It suggests a stronger way to find the button, tested against the same changes.", tone: "paper", big: "14/14", lines: ["Find it by its role", "Find it by its name", "Survives all of them"] },
    ],
    stack: "JavaScript, Node.js, Playwright. Open source.",
    links: [["Try it in the browser", "https://shuja990.github.io/domquake/"], ["Code", "https://github.com/shuja990/domquake"]],
    video: true, alt: "domquake changes a small shop page step by step and counts which locators still find the right button.",
  },
  {
    id: "resume", name: "Resume Agent", line: "An agent that asks when it isn't sure",
    parts: [
      { name: "The screen", text: "Give it career notes and a job ad. It writes the CV.", tone: "paper" },
      { name: "The agent", text: "When it cannot confirm a fact, it stops and asks. No answer never counts as a yes.", tone: "red", big: "?", lines: ["Reads your notes", "Not sure? It asks", "No answer? Left out"] },
      { name: "The score", text: "Plain code, not AI, so the same CV always gets the same score.", tone: "steel", big: "=", lines: ["Same CV", "Same score", "Every time"] },
      { name: "The budget", text: "Each run has a limit, and everyone together has one for the day.", tone: "ink", big: "$", lines: ["Limit for one run", "Limit for one day", "Then it stops"] },
    ],
    stack: "Claude Agent SDK, Next.js, TypeScript, Docker.",
    links: [["Code", "https://github.com/shuja990/resume-generator"]],
    alt: "The Resume Agent asks what it should do and takes career details, a job description or an existing CV. It shows how much was spent today.",
  },
]

export const more: { name: string; about: string; link?: [string, string] }[] = [
  { name: "PR Review", about: "Reads Bitbucket pull requests with Claude and comments on the lines that need work. On the next push it skips files that did not change. It tracks what each review costs.", link: ["Code", "https://github.com/shuja990/pr-review-bot"] },
  { name: "SmartFormBot", about: "Fills in long web forms in a real browser, including questions that only appear after another answer. A new form needs a settings file, not new code. Private code." },
  { name: "This site", about: "The AI agent, its search, its spending limits and the 3D products.", link: ["Code", "https://github.com/shuja990/portfolio-shuja"] },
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
