/** Skills on the CV, for comparing with a job ad. Plain code decides, not the AI model. */
export const skills: { name: string; also?: RegExp; level?: "working knowledge" }[] = [
  { name: "TypeScript" }, { name: "JavaScript", also: /^(js|es6|ecmascript)/i }, { name: "React", also: /^react(\.?js)?$/i }, { name: "Next.js", also: /^next(\.?js)?$/i },
  { name: "Redux", also: /redux/i }, { name: "React Query", also: /(react|tanstack) query/i }, { name: "Tailwind CSS", also: /tailwind/i }, { name: "shadcn/ui", also: /shadcn/i }, { name: "Mantine", also: /mantine/i }, { name: "HTML and CSS", also: /^(html5?|css3?)\b/i },
  { name: "Node.js", also: /^node(\.?js)?$/i }, { name: "Express", also: /^express/i }, { name: "NestJS", also: /^nest(\.?js)?$/i }, { name: "Python" }, { name: "GraphQL", also: /graphql|apollo/i }, { name: "WebSockets", also: /web ?sockets?|socket\.?io|real-?time/i }, { name: "REST APIs", also: /\brest(ful)?\b|api design/i }, { name: "Background jobs and queues", also: /queue|background job/i },
  { name: "MongoDB", also: /mongo/i }, { name: "PostgreSQL", also: /postgres|^sql$/i }, { name: "Redis" }, { name: "Firebase", also: /firebase|firestore/i }, { name: "Vector databases", also: /vector|pinecone|faiss|pgvector|embedding/i },
  { name: "RAG", also: /\brag\b|retrieval/i }, { name: "AI agents", also: /agent/i }, { name: "OpenAI API", also: /openai|gpt|llm|large language|generative ai|gen ?ai/i }, { name: "Claude API", also: /claude|anthropic/i }, { name: "Gemini API", also: /gemini/i }, { name: "LangChain", also: /langchain/i }, { name: "Prompt engineering and caching", also: /prompt/i },
  { name: "Stripe" }, { name: "PayPal" }, { name: "Payments", also: /payment|billing|subscription/i }, { name: "OAuth2 and JWT", also: /oauth|jwt|authentication/i },
  { name: "AWS", also: /\baws\b|amazon web|\bec2\b|\becs\b|\bs3\b|\brds\b/i }, { name: "Docker" }, { name: "GitHub Actions", also: /github actions/i }, { name: "CI/CD", also: /ci ?\/? ?cd|continuous (integration|delivery)/i }, { name: "PM2", also: /^pm2$/i },
  { name: "Jest" }, { name: "Playwright" }, { name: "Puppeteer" }, { name: "Test-driven development", also: /\btdd\b|test.driven|unit test|automated test/i }, { name: "Postman" }, { name: "Swagger / OpenAPI", also: /swagger|openapi/i }, { name: "Git", also: /^git(hub|lab)?$|bitbucket/i },
  { name: "Software architecture", also: /architect|system design/i }, { name: "Leading a team", also: /\blead|mentor|team lead/i }, { name: "Code review", also: /code review/i }, { name: "Agile and sprint planning", also: /agile|scrum|sprint/i }, { name: "Working with clients", also: /client|stakeholder/i }, { name: "Healthcare software", also: /health/i }, { name: "Finance software", also: /fintech|finance|banking/i }, { name: "three.js", also: /three\.?js|webgl/i },
  { name: "FastAPI", level: "working knowledge" }, { name: "AWS Lambda", also: /lambda|serverless/i, level: "working knowledge" }, { name: "CloudWatch", level: "working knowledge" }, { name: "React Native", also: /react native/i, level: "working knowledge" }, { name: "Sentry", level: "working knowledge" }, { name: "Google Cloud", also: /\bgcp\b|google cloud/i, level: "working knowledge" }, { name: "Azure", level: "working knowledge" },
]

/** Conditions of the job, not skills. A CV cannot answer them with yes or no. */
const CONDITION = /^(remote|hybrid|on-?site|based) in\b|^(fully )?(remote|hybrid|on-?site|relocation|visa|contract|salary|location)( (work|working|role|position|job|first|only|sponsorship))?$|^(full|part)[- ]time|^(senior|junior|mid)([- ]level)?( \w+)?( (engineer|developer))?$|\byears?\b/i

export function compareSkills(asked: string[]) {
  const rows = [...new Set(asked.map((s) => s.trim().slice(0, 60)).filter((s) => s && !CONDITION.test(s)))].slice(0, 30).map((ask) => {
    const exact = skills.find((s) => s.name.toLowerCase() === ask.toLowerCase())
    // The more specific ones are at the end: "React Native" must not count as "React".
    const hit = exact ?? skills.findLast((s) => (s.also ? s.also.test(ask) : new RegExp(`\\b${s.name.replace(/\W/g, "\\$&")}\\b`, "i").test(ask)))
    return { ask, have: hit ? hit.name : null, level: hit?.level ?? null }
  })
  return { have: rows.filter((r) => r.have), missing: rows.filter((r) => !r.have).map((r) => r.ask) }
}
