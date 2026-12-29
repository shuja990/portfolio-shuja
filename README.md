# Portfolio of Shuja Ali

The site at [shuja-ali.vercel.app](https://shuja-ali.vercel.app). Visitors can ask an AI agent about my work, and a 3D machine shows what the agent is really doing: every movement is started by an event from the server.

## How an answer is made

1. The question goes to `app/api/ask`. It checks the limits first.
2. The agent searches 76 short notes from my CV and public projects by meaning (256-number embeddings). After 1.8 seconds without an answer, a word search takes over.
3. A model writes the answer with numbered sources. If it has not started after 2.5 seconds, a model from another company starts too.
4. The agent can compare a job ad with the CV (plain code decides what matches), point to a project, or write an email. Only the visitor can send that email.

## What it may cost

All limits are in `lib/server/limit.ts`.

| Limit | Value |
| --- | --- |
| Questions per visitor | 4 a minute, 15 a day |
| Paid models, everyone together | $0.10 a day, $1.50 a month |
| Length of an answer | 1,000 tokens, thinking included |

The money is reserved before a paid model starts and corrected with the real cost afterwards, so many visitors at once cannot go over the limit. At the limit, or if the counter itself fails, only free models answer. If those are off too, the page shows the notes the search found.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without keys the page still works and shows saved answers.

On Vercel the limits are counted in a private Blob store that is connected to the project. Without the store no paid model runs.

| Command | What it does |
| --- | --- |
| `npm run embed` | Rebuilds the search numbers after a change in `content/knowledge.ts` |
| `npm run test:limits` | Tests the limits, including many visitors at the same moment |
| `node scripts/record.mjs http://localhost:3000` | Records the saved answers again |

## Where things are

- `content/` texts, projects, CV and notes
- `lib/server/` agent, models, search, limits and their store
- `components/ask/` question box, answer and trace
- `three/` the machine, plain three.js
- `components/rail.tsx` the rail that runs down the page

The font is [Mona Sans](https://github.com/github/mona-sans) under the SIL Open Font License.
