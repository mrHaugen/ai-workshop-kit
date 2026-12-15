# Building: jobs for the queue

A job is a markdown file in `queue/pending/`. The watcher runs one job at a time, oldest file name first. Name them `NN-short-name.md`, with the next number.

## The job file

```
<!-- model: opus -->
<!-- effort: high -->
# Job NN: What this job makes

Two or three lines on where we are and what this job is for.

## Read first
The files to read, by name. Nothing else.

## Do
Numbered steps. What, not how, unless how matters.

## Do not
What is out of scope.

## Report
As in `app/CLAUDE.md`.
```

- Model: `opus` is the default. `sonnet` for small fixes. `fable` only for the hardest work: a data model, access rules, a failure nobody understands.
- A job is about 15 minutes. Split what is bigger. One finding from a test is usually one job.
- Name the files to read. A job that must explore reads too much.
- The first job in a new area is a mapping job: read, list what exists and the open questions, build nothing.
- A job that adds or changes an access rule asks for the pgTAP test first.
- If the sketch and the brief disagree, the sketch wins.

## The clickable prototype

Two words, two things: a «skisse» is drawn in the chat during the sparring; the «klikkbar prototype» is built in the app. Never call the prototype a sketch.

The first job of the first round builds the screens from the sketches as real pages in the app, with made-up data written in the code. No tables, no migration, nothing saved. It runs behind the same sign-in and the same tunnel, so it can be tested in uxlab like the finished product.

- It must not be trivial. A tester must be able to carry out the two or three tasks from the brief from start to end: move between the screens, fill in, choose, and see a result that looks real. A prototype where nothing can go wrong teaches nothing.
- The made-up data must be believable: real-looking names, amounts and dates from the domain, enough rows to have to look for something.
- What is typed may live in memory until the page is reloaded. Say so in the job.
- Mark nothing as «prototype» on the screen. The tester should meet it as the product.

Test it. If the test shows the need was misunderstood, change the prototype and test again. The data model is built only when a test of the prototype has gone well enough that the builders say so. Then the made-up data is replaced, screen by screen.

## Before you release a job

Say in two lines what the job will make, and ask for a yes. Put it in `queue/drafts/` until then.

## While it runs

Do not start another conversation thread of work in the same files. Use the time: the next sketch, the tasks for the next test, the roadmap.

## When it is done

Read `queue/done/NN-name.log`, the end of it. Tell the builders in a few lines: what was made, whether the checks were green, and each `QUESTION FOR DEVELOPER`. Put your proposed answer next to each question. The answers go into the next job, under a heading «Answers».
