# Before a test

We follow Steve Krug: test early, with few people, keep it short, and fix the most serious problems first. A test takes under 20 minutes.

## Do, in this order

1. Ask for two or three tasks. Sharpen them: a task is a goal in the tester's words («Du skal finne ut om …»), never the clicks. No words from the screen in the task.
2. Ask who the tester is, and add their email to `app/dev-access.txt`.
3. Check that the queue is empty. No job runs during the pair's own test: a job changes the app while the tester uses it. During other pairs' tests, a job may well run.
4. Give the checklist below.
5. Write the tester letter.

## The checklist for the builders

- `pnpm tunnel`. It starts the database if needed and takes over from `pnpm start`. Use the tunnel address yourselves too while it runs.
- The queue is empty until the test is over.
- Make the test in uxlab, with your prefix in the name, the tunnel address as the address, and the tasks typed in.
- Open the test link yourself once. The red dot must show in the corner.
- Tell the tester: the first time the tunnel address opens, Microsoft shows a warning page. Press «Continue».
- One of you leads the test. The other is a silent observer.
- The code for the tester's sign-in shows in the terminal where the tunnel runs.
- Test data only.

## The tester letter

Write it in Norwegian, short, from this, with the tasks filled in. The builder reads it aloud or sends it with the test link.

> Takk for at du hjelper oss. Dette tar under 20 minutter.
>
> Det er produktet vi tester, ikke deg. Du kan ikke gjøre noe feil. Hvis noe er vanskelig, er det vår feil, og det er akkurat det vi vil vite.
>
> Si høyt hva du tenker mens du holder på: hva du ser etter, hva du tror vil skje, og hva som overrasker deg.
>
> Vi svarer ikke på spørsmål underveis. Det er ikke for å være vanskelige, men fordi vi ikke er der når folk bruker dette på ordentlig.
>
> Opptak av skjerm og lyd lagres i uxlab og brukes bare til å forbedre produktet.
>
> Oppgavene: …

## The 20 minutes

| Time | What |
|---|---|
| 2 min | The letter, and the tester starts |
| 12 min | The tasks. Stop when the time is up, also in the middle of a task |
| 3 min | Everyone writes their three most serious problems, in silence |
| 3 min | The observers read theirs. The builders listen and do not explain |

Right after the test: take what the test gave, adjust the roadmap, and write the next job from it. Release it at once; the machine works while the pair observes the next test.

The builders download the export from uxlab into `tests/`, and write their own three most serious problems before they read your report.
