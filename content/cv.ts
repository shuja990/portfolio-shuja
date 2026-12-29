/** From the CV, newest first. */
export const jobs: { when: string; job: string; where: string; did: string[] }[] = [
  { when: "2026 to now", job: "Senior Product Engineer", where: "Bitsol Technologies", did: ["RAG chatbots and AI agents in Python and Node.js for US healthcare technology companies.", "Services on AWS, with tests written first.", "Lead the technical talks with clients and plan the work."] },
  { when: "2024 to 2026", job: "Technical Lead", where: "Ropstam Solutions", did: ["Decided how several projects were built: data, APIs and which service does what.", "Built the hardest parts, such as payment flows and AI features.", "Found the cause of live problems and made sure they did not come back."] },
  { when: "2023 to 2024", job: "Team Lead", where: "Ropstam Solutions", did: ["Real-time chat, notifications and shared editing that keep working across several servers.", "RAG chatbots over documents with LangChain, FAISS and Pinecone, with caching that cut the OpenAI bill.", "Led a MERN team while writing code most of the time."] },
  { when: "2022 to 2023", job: "MERN Developer", where: "Ropstam Solutions", did: ["Stripe and PayPal subscriptions, protected against double charges.", "Made slow reports much faster and fixed memory leaks in live services."] },
  { when: "2020 to now", job: "Freelance Developer", where: "Fiverr and Upwork", did: ["Around 50 client projects in finance, SaaS and online shops, from the first talk to the finished app."] },
]

export const toolbox: [string, string][] = [
  ["AI", "RAG, AI agents, agent skills and plugins, OpenAI, Claude and Gemini APIs, LangChain, FAISS, Pinecone, pgvector, prompt caching"],
  ["Backend", "Node.js, Express, NestJS, Python, GraphQL, REST APIs, WebSockets, background jobs"],
  ["Frontend", "TypeScript, React, Next.js, Redux Toolkit, React Query, Tailwind CSS, shadcn/ui, three.js"],
  ["Data", "PostgreSQL, MongoDB, Redis"],
  ["Payments", "Stripe subscriptions, webhooks and Connect, PayPal"],
  ["Cloud", "AWS (EC2, ECS, S3, RDS), Docker, GitHub Actions, CI/CD"],
  ["Testing", "Test-driven development, Jest, Playwright"],
  ["Some experience", "FastAPI, AWS Lambda, CloudWatch, React Native, Sentry, Google Cloud, Azure"],
]
export const studied = [
  "BSc Software Engineering, COMSATS University Islamabad, 2018 to 2022",
  "Python for Data Engineering, Coursera",
  "Python for Applied Data Science, Coursera",
  "Complete Web Developer Bootcamp, Udemy",
]
