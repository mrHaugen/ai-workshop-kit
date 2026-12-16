# The product

What the product is and who it is for stands in `docs/brief.md`, written by the builders with the chat. Read it when a job names it.

This is a two-day workshop project. Speed and learning come first. We can move slower later.

## Rules

- No quality gate, no commit hooks, no end-to-end tests. The checks are the type check and that the build passes. A small test is fine only when it is the fastest way to prove something works.
- pgTAP for access rules only. A migration that creates or changes an RLS policy or a grant has a pgTAP test in the same job, written before the migration: user A cannot see user B's rows, and a visitor who is not signed in sees nothing. Run `pnpm db:test` once, at the end of a job that touched migrations. No other database tests.
- fallow is never run as part of a normal job and never blocks a commit. It runs only in a job that asks for it. Such a job reports findings and deletes nothing, unless the job lists exactly what to delete.
- Trunk-based on `main`. Small commits. Conventional Commits in English with a scope. No co-author or attribution lines.
- Commit locally. Never push; the developers push.
- A change to work that is not pushed yet may be folded into the commit it belongs to.
- Code, identifiers, comments, file names, database objects and commit messages in English. Everything the user sees in Norwegian bokmål.
- Never read `.env*` files. Never run anything against a cloud database or a production system.
- Copy and adapt from other repos; do not import across repos.

## Stack

- SvelteKit (Svelte 5, runes), TypeScript, Tailwind CSS, pnpm. Node 22.17 or newer; the kit is tried on the version in `.node-version`.
- Icons come from `@lucide/svelte` only, one import per icon: `import CircleAlert from '@lucide/svelte/icons/circle-alert';`. No other icon package and no hand-drawn SVG icons.
- Supabase, local only, run natively, or in Docker on a Mac with Intel (`scripts/db.mjs` picks): `pnpm db:start` and `pnpm db:stop`. Stop the stack you started before the job ends.
- Everything the project owns lives in its own schema. Schema changes only as migration files in `supabase/migrations`.
- Sign-in with a one-time code by email. Access comes from an email in the access table.
- In dev or behind `pnpm tunnel`, and only with a local Supabase, the server log prints `email → code` for every code request, and `dev-access.txt` (one email per line) is read into the access table. Both do nothing anywhere else.
- The browser never talks to Supabase directly; all database access goes through the server.
- Testers reach the app through a Microsoft dev tunnel: `pnpm tunnel`. Tests run against it, in dev. `pnpm tunnel --prod` serves a built version and is not used in tests.
- Nothing is deployed. The app runs only on the builder's machine.

## Decide or ask

Choose the simplest thing that fits, build it, and say in the report what you chose.

Stop and ask, without building, before any change to:

- the data model (tables, columns, relations) once the first version is approved
- login, access and anything that touches personal data
- a decision the developers have already made (see `docs/decisions.md`)
- names the user or the developers will see: the product, routes, ports, folders

We work by the Agile Manifesto as it is written at https://agilemanifesto.org: its four values and its twelve principles. A rule in this file is not fixed. If a rule costs more than it gives, say so in the report and propose the change. Do not change it yourself.

## Jobs

- A job should finish in about 15 minutes. If the brief is bigger than that, do the first coherent part and say what is left.
- Read only the files the brief names, plus what you need to follow from them. Do not read all of `docs/`.
- The first job in a new area is a mapping job: read, list what exists, list the open questions, and build nothing.
- If the brief and the sketch disagree, the sketch wins. Say so in the report.

## Words

- Job: one file in the queue, about 15 minutes.
- Round: everything between two tests, usually several jobs.
- Test: one test session in uxlab with one tester.
- Finding: one observation from a test.

Never write "session" or «økt» alone; say job or test.

## Usability testing

- Every page loads the uxlab loader from `src/app.html`, as described in `docs/uxlab.md`. Do not remove it.
- Tests run on test data only.
- A finding from a test is a job like any other. Fix what the finding says, not what is near it.

## Documents

- `docs/decisions.md`: one line per decision, with date, time and who decided. Written in the same job as the decision is built.
- `docs/brief.md` and `docs/sketches/`: what the product is, from the sparring. Read them when a job names them.
- `docs/roadmap.md`: «Nå», «Neste» and «Senere». The chat owns it. Read the part under «Nå» when a job points to it, and never edit the file.
- `docs/tests/`: one findings report per test, written by the chat. Read one only when a job names it.
- `../tests/` holds exports from uxlab and is ignored by git. Never read it. Never read `../queue/` either.
- No other running documents. No job reports in the repo; the report lives in the queue.
- A document shows the current state only. No "last updated" history in the text; git has the history.
- This file stays under 100 lines. When a rule is added, look for one to remove.

## Models

The job sets the model and effort in its first lines. Without them: Opus at high effort. Do not start subagents unless the job has many independent parts.

## The report

Short, 30 lines at most, in Norwegian, in this order:

1. What was done, as points.
2. What you chose where the brief was open.
3. The checks: green, or what failed.
4. What is left of the brief, if anything.
5. Open questions, each on its own line starting with `QUESTION FOR DEVELOPER:`.
6. Commands the developers must run, written out in full.
