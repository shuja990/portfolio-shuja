import type { Part } from "./projects"

/** From the CV and from Shuja, newest first. */
export const jobs: { from: number; when: string; job: string; where: string; did: string[] }[] = [
  { from: 2026, when: "2026 to now", job: "Senior Product Engineer", where: "Bitsol Technologies", did: ["RAG chatbots and AI agents in Python and Node.js for US healthcare technology companies.", "Mobile apps with React Native, mostly for healthcare.", "Services on AWS, with tests written first.", "Lead the technical talks with clients and plan the work."] },
  { from: 2024, when: "2024 to 2026", job: "Technical Lead", where: "Ropstam Solutions", did: ["Decided how several projects were built: data, APIs and which service does what.", "Built the hardest parts, such as payment flows and AI features.", "Found the cause of live problems and made sure they did not come back."] },
  { from: 2023, when: "2023 to 2024", job: "Team Lead", where: "Ropstam Solutions", did: ["Real-time chat, notifications and shared editing that keep working across several servers.", "RAG chatbots over documents with LangChain, FAISS and Pinecone, with caching that cut the OpenAI bill.", "Led a MERN team while writing code most of the time."] },
  { from: 2022, when: "2022 to 2023", job: "MERN Developer", where: "Ropstam Solutions", did: ["Stripe and PayPal subscriptions, protected against double charges.", "Made slow reports much faster and fixed memory leaks in live services."] },
  { from: 2020, when: "2020 to now", job: "Freelance Developer", where: "Fiverr and Upwork", did: ["Around 50 client projects in finance, SaaS and online shops, from the first talk to the finished app."] },
]

/** Every group is one layer of a product, from the screen to the servers. */
export const toolbox: { name: string; tone: Part["tone"]; list: string[] }[] = [
  { name: "Frontend", tone: "paper", list: ["TypeScript", "React", "Next.js", "React Native", "Redux Toolkit", "React Query", "Tailwind CSS", "shadcn/ui", "three.js"] },
  { name: "Backend", tone: "ink", list: ["Node.js", "Express", "NestJS", "Python", "GraphQL", "REST APIs", "WebSockets", "Background jobs"] },
  { name: "AI", tone: "red", list: ["RAG", "AI agents", "Agent skills and plugins", "OpenAI, Claude and Gemini APIs", "LangChain", "FAISS", "Pinecone", "pgvector", "Prompt caching"] },
  { name: "Data", tone: "steel", list: ["PostgreSQL", "MongoDB", "Redis"] },
  { name: "Payments", tone: "paper", list: ["Stripe subscriptions", "Stripe webhooks", "Stripe Connect", "PayPal"] },
  { name: "Cloud", tone: "ink", list: ["AWS (EC2, ECS, S3, RDS)", "Docker", "GitHub Actions", "CI/CD"] },
  { name: "Testing", tone: "steel", list: ["Test-driven development", "Jest", "Playwright"] },
]
export const someExperience = "FastAPI, AWS Lambda, CloudWatch, Sentry, Google Cloud, Azure"
export const degree = { from: 2018, when: "2018 to 2022", name: "BSc in Software Engineering", where: "COMSATS University Islamabad" }
export const courses = [
  ["Python for Data Engineering", "Coursera"],
  ["Python for Applied Data Science", "Coursera"],
  ["Complete Web Developer Bootcamp", "Udemy"],
]
