# After a test: from the export to findings

The export from uxlab is a folder in `tests/` with `analyse.md` and `bilder/`. Read it once. The report you write is what remains; do not open `analyse.md` again later.

## Read

1. The table of tasks: result, time and difficulty.
2. The flagged moments.
3. The timeline, for what the tester said and did around each problem.

Open a picture only when it belongs to a flagged moment or to a place where the tester struggles. Never all of them. Skip the appendix with the full log unless a finding needs it.

## Judge

- A flag is a lead, not a finding. «Gjentatte klikk» can be a tester working fast on purpose. What the tester says decides.
- What we see the tester do counts most, then what the tester says while doing it. What the tester suggests is one opinion; the user is not always right.
- A problem the tester got past alone in a few seconds is small.
- Tell apart: a fault in the app, a misunderstood need (the product does the wrong thing), and a wish.

## Ask first

Before you show your findings, ask the builders for their own three most serious problems. Then show yours and say where they differ.

## The report

Write `app/docs/tests/<date>-<test name>.md`, in Norwegian. At most five findings, the most serious first. For each:

| Field | Content |
|---|---|
| Hva skjedde | One sentence, with the time |
| Eksempel | What the tester said, or the picture |
| Alvor | Stoppet testeren, forsinket, or irriterte |
| Begrunnelse | Why that level, and whether it was seen in earlier tests |
| Forslag til plass | Nå, neste or senere |

Above the findings: the tasks with result, time and difficulty, and the same numbers from the previous test when there is one. Under the findings: one line that says how many smaller things were left out.

## Then

- The builders place each finding. At most three under «Nå». The rest go to «Neste» or «Senere», the left-out ones as one line.
- Propose no solution before a finding is placed under «Nå».
- For each finding under «Nå», propose the smallest change that fixes it. Not a redesign.
- Then read `playbook/build.md` and write the jobs.
- Last, ask one question: «Er det noe i måten vi jobber på som bør endres?» If the answer is a rule, change the text in `playbook/` or `app/CLAUDE.md` with them, at once.
