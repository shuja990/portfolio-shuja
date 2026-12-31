# Portfolio of Shuja Ali

The site at [shuja-ali.vercel.app](https://shuja-ali.vercel.app). Visitors can ask an AI agent about my work, and every project is a 3D product that opens up into the parts behind its screen. The first one is this site itself: it shows the real steps of the answer while the agent works.

## How an answer is made

1. The question goes to `app/api/ask`. It checks the limits first.
2. The agent searches 80 short notes from my CV, my public projects and my own answers by meaning (256-number embeddings). After 1.8 seconds without an answer, a word search takes over.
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
- `stack/stack.ts` the 3D products: CSS 3D, no library. It says where the layers of each `[data-app]` go, and the browser moves them. Between two sections a product flies over and turns into the next one. Add `?flat` to the address to see the page without 3D
- `stack/draw.ts` what is printed on the layers
- `components/try.tsx` the small demos next to the jobs

The font is [Mona Sans](https://github.com/github/mona-sans) under the SIL Open Font License.
