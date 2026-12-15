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
- The data model is built from `app/docs/brief.md` only after the sketches are commented on.
- A job that adds or changes an access rule asks for the pgTAP test first.
- If the sketch and the brief disagree, the sketch wins.

## Before you release a job

Say in two lines what the job will make, and ask for a yes. Put it in `queue/drafts/` until then.

## While it runs

Do not start another conversation thread of work in the same files. Use the time: the next sketch, the tasks for the next test, the roadmap.

## When it is done

Read `queue/done/NN-name.log`, the end of it. Tell the builders in a few lines: what was made, whether the checks were green, and each `QUESTION FOR DEVELOPER`. Put your proposed answer next to each question. The answers go into the next job, under a heading «Answers».
