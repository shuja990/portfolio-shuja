/**
 * Everything the agent knows about Shuja, in short notes.
 * Facts come from the CV and from public READMEs. Work under NDA is not here,
 * so the agent cannot leak it.
 */
export type Piece = { id: string; group: Group; title: string; text: string; url?: string; project?: string }
export type Group = "about" | "work" | "ai" | "backend" | "frontend" | "payments" | "cloud" | "projects" | "site"

const gh = "https://github.com/shuja990"
const lifepilot = `${gh}/lifepilot-multiagent`
const resumeAgent = `${gh}/resume-generator`
const prReview = `${gh}/pr-review-bot`
const domquake = `${gh}/domquake`
const f1 = "https://f1-rag-chatbot.vercel.app"
const cv = "/resume.pdf"

export const pieces: Piece[] = [
  // About
  { id: "who", group: "about", title: "Who Shuja is", url: cv, text: "Shuja Ali is a senior full-stack engineer who builds AI agents, RAG chatbots and web apps. Shuja has more than six years of experience in health, finance, SaaS and AI products, and lives in Islamabad, Pakistan." },
  { id: "now", group: "about", title: "Current job", url: cv, text: "Since September 2026 Shuja is a Senior Product Engineer at Bitsol Technologies in Islamabad. The work is mostly on healthcare products: RAG chatbots, AI agents and mobile apps for US healthcare technology companies." },
  { id: "contact", group: "about", title: "How to reach Shuja", text: "Email is the quickest way to reach Shuja: shujaali1234@gmail.com. Shuja is also on LinkedIn at linkedin.com/in/shujaali7 and on GitHub as shuja990. The agent on this site can write the email for you." },
  { id: "open-to", group: "about", title: "What Shuja is open to", text: "Shuja is open to full-time jobs and to freelance work, remote or in an office, for companies in any country. Shuja can adjust to the client's or the team's time zone. Shuja would move to another country for an office job. Visa questions are best asked by email." },
  { id: "start", group: "about", title: "When Shuja can start", text: "Shuja can take on freelance work now, next to the current job. For a new full-time job the notice period is two weeks to 30 days." },
  { id: "salary", group: "about", title: "Salary and rates", text: "Salary expectations and freelance rates are not on this site. Please ask Shuja by email." },
  { id: "education", group: "about", title: "Degree", url: cv, text: "Shuja has a BSc in Software Engineering from COMSATS University Islamabad, 2018 to 2022." },
  { id: "certificates", group: "about", title: "Certificates", url: cv, text: "Certificates: Python for Data Engineering and Python for Applied Data Science from Coursera, and the Complete Web Developer Bootcamp from Udemy." },
  { id: "stack", group: "about", title: "Main tools", url: cv, text: "Shuja's main stack is TypeScript, Node.js, React and Next.js, with PostgreSQL or MongoDB, Redis and AWS. For AI work: Python, the Gemini, OpenAI and Claude APIs, LangChain and vector databases." },
  { id: "years", group: "about", title: "Years of experience", url: cv, text: "Shuja started freelancing in April 2020 and has worked full time as a developer since July 2022: first as a MERN stack developer, then team lead, technical lead and now senior product engineer." },

  // Jobs
  { id: "bitsol-agents", group: "work", title: "AI agents at Bitsol", url: cv, text: "At Bitsol, Shuja builds RAG bots and AI agents in Python and Node.js for US healthcare technology clients. This includes agent skills and plugins that give an agent new abilities, built into the clients' healthcare products." },
  { id: "bitsol-mobile", group: "work", title: "Mobile apps at Bitsol", text: "At Bitsol, Shuja also develops mobile apps with React Native, mostly for healthcare products." },
  { id: "bitsol-aws", group: "work", title: "Running services at Bitsol", url: cv, text: "At Bitsol, Shuja deploys and runs services on AWS with EC2 and ECS, and writes product features test first, from the technical design to the release." },
  { id: "bitsol-clients", group: "work", title: "Leading client meetings", url: cv, text: "Shuja leads the technical side of client meetings at Bitsol: finding out what the client needs, presenting an approach and answering architecture questions." },
  { id: "bitsol-scope", group: "work", title: "Scoping new work", url: cv, text: "Shuja owns technical scoping and estimates for new client work: breaking requirements into pieces, pointing out technical risks early and working out how long it will take." },
  { id: "lead-architecture", group: "work", title: "Technical lead at Ropstam", url: cv, text: "From December 2024 to August 2026 Shuja was Technical Lead at Ropstam Solutions and owned the architecture of several projects at once: data models, API contracts and which service does what, across MERN, Next.js and mobile." },
  { id: "lead-handson", group: "work", title: "Still writing the hard parts", url: cv, text: "As technical lead, Shuja personally built the critical features: Stripe payment flows, OpenAI and other LLM features, and complex workflows with many steps." },
  { id: "lead-incidents", group: "work", title: "When production breaks", url: cv, text: "Shuja handled production incidents from start to finish: found the root cause, shipped the fix and added a safeguard so it would not happen again." },
  { id: "lead-mentor", group: "work", title: "Mentoring engineers", url: cv, text: "Shuja mentored engineers through code reviews and pair programming, and wrote the company's internal standards for API design, Git workflow and security." },
  { id: "teamlead", group: "work", title: "Team lead at Ropstam", url: cv, text: "From June 2023 to November 2024 Shuja led a MERN development team at Ropstam while still spending most of the time coding, next to sprint planning and pull request reviews." },
  { id: "developer", group: "work", title: "MERN developer at Ropstam", url: cv, text: "From July 2022 to June 2023 Shuja was a MERN stack developer at Ropstam and built whole production apps: Express APIs, MongoDB schemas and React frontends." },
  { id: "freelance", group: "work", title: "Freelance work", url: cv, text: "Since April 2020 Shuja has delivered around 50 freelance projects on Fiverr and Upwork for clients in finance, SaaS and online shops, from the first requirements to deployment. Some clients came back for more." },
  { id: "freelance-ai", group: "work", title: "AI tools for freelance clients", url: cv, text: "For freelance clients Shuja built AI tools such as document editors with GPT suggestions in the text and live collaboration over WebSockets." },

  // AI
  { id: "rag-docs", group: "ai", title: "Answering from documents", url: cv, text: "Shuja has built RAG pipelines (chatbots that look things up in documents before answering) with LangChain, FAISS and Pinecone, for question answering over documents." },
  { id: "rag-f1", group: "ai", title: "RAG with Postgres", url: f1, project: "f1", text: "In the Formula 1 chatbot, Shuja built RAG with Gemini embeddings and pgvector, which is vector search inside PostgreSQL. It searches about 1,000 pieces of text by meaning and numbers the sources in each answer." },
  { id: "prompt-cache", group: "ai", title: "Cheaper AI calls", url: cv, text: "Shuja introduced prompt caching that cut OpenAI API costs, so the same long instructions are not paid for at full price on every call." },
  { id: "multi-agent", group: "ai", title: "Many agents at once", url: lifepilot, project: "lifepilot", text: "In LifePilot, Shuja built a multi-agent system with Google ADK: an orchestrator picks the route, four researchers work at the same time, others recommend, budget and plan, and a verifier sends the plan back for changes up to twice." },
  { id: "failover", group: "ai", title: "Switching when a model fails", url: lifepilot, project: "lifepilot", text: "LifePilot uses Gemini first and switches by itself to Groq, DeepSeek or OpenRouter when a provider fails. Shuja wrote one adapter that translates messages and tool calls between the different formats." },
  { id: "approval", group: "ai", title: "Agents that wait for a yes", url: lifepilot, project: "lifepilot", text: "In LifePilot, an action with a real effect stops until a person approves it. The decision is kept in Postgres and checked in code, so an agent that forgets to ask still cannot act." },
  { id: "verifier", group: "ai", title: "A second model checks the first", url: lifepilot, project: "lifepilot", text: "In LifePilot the agent that checks a plan runs on a different company's model from the agents that wrote it, so the check does not simply agree with itself." },
  { id: "tools-honest", group: "ai", title: "Tools that never invent", url: lifepilot, project: "lifepilot", text: "LifePilot's tools return missing data as missing instead of a guess, and no AI model runs inside a tool, so nothing a tool returns is made up." },
  { id: "claude-sdk", group: "ai", title: "Claude Agent SDK", url: resumeAgent, project: "resume", text: "Shuja built the Resume Agent on the Claude Agent SDK, with custom tools, two cheaper read-only helper agents, live progress in the browser and limits on what each run may cost." },
  { id: "ask-not-guess", group: "ai", title: "Asking instead of guessing", url: resumeAgent, project: "resume", text: "When the Resume Agent cannot confirm a fact, it stops and asks. If nobody answers, that counts as no answer, never as a yes, and the detail is left out." },
  { id: "claude-review", group: "ai", title: "Code review with Claude", url: prReview, project: "pr", text: "PR Review reads Bitbucket pull requests with Claude and writes comments on the lines that need work. On the next push it skips files that did not change, and it tracks what each review costs." },
  { id: "budget-limits", group: "ai", title: "Keeping AI spending safe", url: resumeAgent, project: "resume", text: "The Resume Agent has four limits against surprise bills: an access code, a budget for each run, a daily budget for everyone together and a cap on how many runs happen at once." },
  { id: "ai-apis", group: "ai", title: "AI services", url: cv, text: "AI services and tools Shuja has worked with: OpenAI API, Anthropic Claude API, Gemini API, LangChain, FAISS, Pinecone, Google ADK, and AI coding tools Claude Code, Cursor and GitHub Copilot." },
  { id: "python", group: "ai", title: "Python", url: cv, text: "Shuja uses Python for RAG bots and AI agents at Bitsol, and has certificates in Python for data engineering and data science. FastAPI is working knowledge." },

  // Backend
  { id: "node", group: "backend", title: "Node.js", url: cv, text: "Node.js is Shuja's main backend language, with Express and NestJS: REST APIs, background jobs and queues, WebSockets and GraphQL with Apollo." },
  { id: "memory-leaks", group: "backend", title: "Memory leaks", url: cv, text: "Shuja found and fixed Node.js memory leaks in production services using heap snapshots and load profiling." },
  { id: "realtime", group: "backend", title: "Live chat and editing", url: cv, text: "Shuja built real-time features with Socket.io: chat, notifications and several people editing the same document. Redis pub/sub keeps them working across several servers." },
  { id: "mongo-fast", group: "backend", title: "Faster reports", url: cv, text: "Shuja made slow MongoDB reports much faster by restructuring the aggregation pipelines and adding compound indexes to busy endpoints." },
  { id: "redis", group: "backend", title: "Redis caching", url: cv, text: "Shuja added Redis caching to endpoints that are read a lot, which lowered their average response time." },
  { id: "auth", group: "backend", title: "Secure sign-in", url: cv, text: "Shuja built sign-in with JWT, refresh token rotation and OAuth2, and made old tokens stop working properly so a stolen session is less useful." },
  { id: "databases", group: "backend", title: "Databases", url: cv, text: "Databases Shuja works with: PostgreSQL (including pgvector for AI search), MongoDB with Mongoose, Redis and Firebase." },
  { id: "graphql", group: "backend", title: "APIs", url: cv, text: "Shuja designs REST APIs and GraphQL APIs with Apollo, documents them with Swagger (OpenAPI) and wrote API design standards for a team." },

  // Frontend
  { id: "react", group: "frontend", title: "React and Next.js", url: cv, text: "Shuja builds frontends with React and Next.js, including the App Router, server rendering and static pages, with Redux Toolkit, React Query, Tailwind CSS, shadcn/ui and Mantine." },
  { id: "typescript", group: "frontend", title: "TypeScript", url: cv, text: "Shuja moved whole JavaScript codebases to TypeScript with strict types between the frontend and the API. LifePilot, the Resume Agent, PR Review and the Formula 1 chatbot are all written in TypeScript." },
  { id: "css3d", group: "frontend", title: "3D on this page", text: "The 3D products on this page are built with CSS 3D and TypeScript, without a 3D library, so they stay smooth on slow computers. Each one shows a real screen that opens up into the parts behind it: agents, search, checks and data." },
  { id: "mobile", group: "frontend", title: "Mobile apps", url: cv, text: "Shuja develops mobile apps with React Native in the current job at Bitsol. Earlier, as technical lead at Ropstam, Shuja owned the architecture of projects that included mobile apps." },
  { id: "testing", group: "frontend", title: "Testing", url: cv, text: "Shuja writes tests first at Bitsol (TDD) and uses Jest, Playwright, Puppeteer and Postman. Shuja also published domquake, a testing tool for other developers." },

  // Payments
  { id: "stripe", group: "payments", title: "Stripe", url: cv, text: "Shuja has built Stripe payments several times: subscriptions, webhooks and Connect. As technical lead, Shuja built the payment flows personally." },
  { id: "paypal", group: "payments", title: "PayPal and subscriptions", url: cv, text: "Shuja connected Stripe and PayPal so that subscriptions start, renew and end correctly." },
  { id: "idempotency", group: "payments", title: "Never charging twice", url: cv, text: "Shuja's payment code uses idempotency keys, so a payment message that arrives twice is only handled once." },
  { id: "banklink", group: "payments", title: "Bank accounts", url: "https://securebank.devmations.com/", text: "FinanceFlow is a personal finance app where people link bank accounts with Plaid and move money with Dwolla. Shuja built it with Next.js, TypeScript and PostgreSQL." },

  // Cloud
  { id: "aws", group: "cloud", title: "AWS", url: cv, text: "Shuja works with AWS: EC2, ECS, S3 and RDS. Shuja set up servers with load balancing and automatic scaling, and moved projects off shared hosting so they stay up. Lambda and CloudWatch are working knowledge." },
  { id: "cicd", group: "cloud", title: "Automatic releases", url: cv, text: "Shuja sets up CI/CD with GitHub Actions and Bitbucket Pipelines, so code is tested and released to staging and production automatically." },
  { id: "docker", group: "cloud", title: "Docker", url: cv, text: "Shuja uses Docker to package services. LifePilot's API runs as a Docker service and the Resume Agent has a Docker setup too." },
  { id: "github-cron", group: "cloud", title: "Jobs that run by themselves", url: f1, project: "f1", text: "The Formula 1 chatbot reloads its race data every month with GitHub Actions. If a website is down, it keeps the old data instead of deleting it." },
  { id: "clouds-other", group: "cloud", title: "Other clouds", url: cv, text: "Google Cloud, Azure and Sentry are working knowledge for Shuja. Freelance projects were also deployed on DigitalOcean, and newer ones on Vercel, Netlify and Render." },

  // Projects
  { id: "p-lifepilot", group: "projects", title: "LifePilot", url: lifepilot, project: "lifepilot", text: "LifePilot is a planning assistant made of several AI agents. Ask for a weekend in Lisbon under 400 euros and it checks weather, places and prices, writes a plan, checks it and waits for your yes. Built with Google ADK, TypeScript, Hono, Next.js and Postgres. The code is public." },
  { id: "p-f1", group: "projects", title: "Formula 1 chatbot", url: f1, project: "f1", text: "The Formula 1 chatbot answers questions about races, drivers and rules. It searches Wikipedia articles and race results first, so it knows about races that happened after the AI model was trained. Built with Next.js, Gemini and PostgreSQL. Anyone can try it." },
  { id: "p-resume", group: "projects", title: "Resume Agent", url: resumeAgent, project: "resume", text: "Resume Agent turns career notes into a CV as Word and PDF. The code is public. It is built on the Claude Agent SDK with a Next.js page." },
  { id: "p-resume-score", group: "projects", title: "A score without AI", url: resumeAgent, project: "resume", text: "The Resume Agent scores a CV with plain code, not with AI, so the same CV always gets the same score. The Word file, the PDF and the score all come from one stored version, so they cannot disagree." },
  { id: "p-domquake", group: "projects", title: "domquake", url: domquake, project: "domquake", text: "domquake is Shuja's open-source npm package for people who test websites. It makes 17 everyday changes to a page, such as a new banner, and shows which Playwright locators break or click the wrong button." },
  { id: "p-domquake-how", group: "projects", title: "Testing the tests", url: domquake, project: "domquake", text: "domquake wraps an existing Playwright setup without changing any test files. It reports the weakest locators and suggests stronger ones, each already tested the same way." },
  { id: "p-pr", group: "projects", title: "PR Review", url: prReview, project: "pr", text: "PR Review is a code review tool for Bitbucket, with public code and a dashboard for history and costs. Built with Node.js, Express, SQLite, React and the Claude API." },
  { id: "p-smartform", group: "projects", title: "SmartFormBot", url: cv, project: "smartform", text: "SmartFormBot reads long web forms in a real browser, including questions that only appear after another answer. A new form is described in a JSON file, so adding one needs no code. Built with Node.js, Playwright and Puppeteer. The code is private." },
  { id: "p-podcast", group: "projects", title: "Podcast AI", url: "https://podcast-ai.devmations.com/", text: "Podcast AI turns text into podcast-style audio with OpenAI. The audio streams while it plays, and files are kept in AWS S3 behind links that expire." },
  { id: "p-docs", group: "projects", title: "Documents Editor", url: "https://documentseditor.devmations.com/", text: "Documents Editor lets several people write in the same document at the same time, with GPT suggestions in the text. Built with Next.js, TypeScript and Liveblocks." },
  { id: "p-interview", group: "projects", title: "Mock Interview AI", url: "https://moc-interview.vercel.app/", text: "Mock Interview AI records your spoken answer, turns it into text with OpenAI Whisper and streams feedback from GPT." },
  { id: "p-pricewatch", group: "projects", title: "PriceWatch", url: "https://pricewatch.devmations.com/", text: "PriceWatch follows the price of an Amazon product and sends an email when it drops. Built with Next.js, MongoDB and scheduled web scraping." },
  { id: "p-booking", group: "projects", title: "Booking systems", text: "Shuja has built several booking systems: water sports tours for Kelly's Watersports in Jamaica, conference rooms for a university, technicians for TechHireHub and a doctor appointment app with text messages." },
  { id: "p-sites", group: "projects", title: "Websites for organisations", text: "Shuja has built websites for organisations including the Caribbean Research Institute, the Jamaican American Youth Alliance, the Caribbean Restaurant Association and Midalta Innovation." },
  { id: "p-shops", group: "projects", title: "Online shops", url: "https://glam-shackk.vercel.app/", text: "Shuja has built online shops with product categories, carts and payments, such as Glam Shack with Next.js, Node.js, Express and MongoDB." },
  { id: "nda", group: "projects", title: "Private work", text: "Much of Shuja's work for employers and clients is private, so it is not shown here. The agent on this site only knows the CV and public projects." },

  // This site
  { id: "m-how", group: "site", title: "How this site answers", text: "Your question goes to an AI agent on the server. The agent picks tools, searches Shuja's work by meaning, reads what it found and writes an answer with numbered sources. The 3D picture next to the question shows those real steps: the screen, the server checks, the AI model and the notes it found." },
  { id: "m-pins", group: "site", title: "What the notes are", text: "The agent has 80 short notes about Shuja's work, taken from the CV, public projects and Shuja's own answers. The search compares the meaning of a question with the meaning of every note and gives the closest ones to the AI model." },
  { id: "m-fail", group: "site", title: "What happens when it breaks", text: "If the first AI model fails, or is slow to start, a model from another company takes over. If the search by meaning is too slow, it searches by words. If all AI is off, it shows the matching texts without an answer." },
  { id: "m-email", group: "site", title: "What it may do", text: "The agent on this site can write an email to Shuja, but it cannot send it. Only the visitor can, by pressing Yes, send it." },
  { id: "m-code", group: "site", title: "The code of this site", url: `${gh}/portfolio-shuja`, text: "The code of this site is public on GitHub in shuja990/portfolio-shuja. It uses Next.js, TypeScript, CSS 3D, and AI models from OpenAI, Anthropic and Google, and runs on Vercel." },
]

export const byId = new Map(pieces.map((p) => [p.id, p]))
