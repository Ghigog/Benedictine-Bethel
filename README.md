# Benedictine Bethel

A study app for a self-directed university. Bring in your sources (PDFs, notes, Markdown), found courses from them at the Drafting Table, and work through each lesson, exercise and Viva Voce with Claude. Everything is kept as plain Markdown, and you can export it whenever you like.

Sources come in from a GitHub repo, a zip, or a local folder, and are filed in the Archive, one drawer per top-level folder. Imports never create courses; courses only come from the Drafting Table.

## What's in it

Seven campus rooms, each with a resident:

| Room | Resident | What it does |
|---|---|---|
| Porter's Desk (`/`) | Ding the bell | Today's letter, study stamps, XP, the Return bonus |
| Library (`/library`) | Wormsley the bookworm | Course shelf, modules, lessons, unlock the next module |
| Reading Room (`/lesson/...`) | | Lesson, exercises, write a new exercise, mark progress |
| Examination Hall (`/viva/...`) | The Examiner | Typed Viva Voce: critique, 3 stress tests, a Socratic probe, timing audit, verdict |
| Observatory (`/week`) | Tick the clock | The plan, study days and hours, write deadlines into lessons |
| Archive (`/archive`) | Drawers | Sources per course (PDF, Markdown, notes), export |
| Study (`/study`) | Sprout | Rank, streak plant, seal cabinet, stats |
| Drafting Table (`/new`) | Compass | Draft a new course from a subject and your sources |

The vault's prompt pipeline (`02_Prompts`) lives in `prompts/` as app-ready versions (ARCHITECTUS, PROTOCOLUS, EXERCITIUM, VIVA VOCE, plus the shared tutor voice). HORARIUM is replaced by a deterministic scheduler that always plans from today, so nothing is ever overdue.

Everything Claude writes is stored as Markdown in the same shape as an Obsidian study vault, so an export opens cleanly in Obsidian.

## Run it locally

```bash
npm install
cp .env.example .env.local              # optional: APP_PASSWORD, BETHEL_ANTHROPIC_API_KEY, SOURCES_REPO
npm run import-books -- ../my-library     # file the PDFs and EPUBs in a local folder (or use Settings)
npm run dev                      # http://localhost:3000
```

Without a Claude key you can read everything and track progress. Writing exercises, unlocking modules, drafting courses and the Viva Voce need a key: add it in Settings (guided) or set `BETHEL_ANTHROPIC_API_KEY`. The app always talks to api.anthropic.com, whatever `ANTHROPIC_BASE_URL` your shell has for other tools.

## Data

- `DATA_DIR` (default `./data`) holds `vault/` (your Markdown, sources in `06_Sources/`, Viva evidence in `07_Evidence/`) and `app.db` (SQLite: settings, XP events, open Viva sessions).
- Back up `DATA_DIR` and you have everything.

## Checks

```bash
npm test          # vitest: markdown, frontmatter, syllabus, scheduler, game rules, import/export
npm run typecheck
npm run build
```

## Deploying (not done yet)

Target: the existing Lightsail instance behind Caddy. Nothing has been deployed. Sketch for when we do it together:

1. `npm ci && npm run build`, then copy `.next/standalone`, `.next/static` (to `.next/standalone/.next/static`) `public` (to `.next/standalone/public`) and `prompts` (to `.next/standalone/prompts`).
2. Run `node server.js` from the standalone folder with `PORT`, `DATA_DIR`, `APP_PASSWORD`, `SESSION_SECRET` set, under systemd or pm2 (check which the instance already uses).
3. Caddy: `university.example.com { reverse_proxy localhost:3000 }`. Caddy handles HTTPS. Streaming responses work as is.
