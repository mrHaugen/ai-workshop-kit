# ai-workshop

This file holds the instructions for Claude Code in this repository.

## Models

A queue job sets the model and effort of the main session in its first lines: `<!-- model: opus -->` and `<!-- effort: medium -->`. Without them the queue runs Opus at high. Whoever writes a job (Claude in a chat, a Claude Code session or a developer) chooses from this table. The aim is high quality without wasting tokens: choose by what the job is, not by how important the product is.

| The job | model | effort |
|---|---|---|
| Small, well-described changes: text, docs, config and dependency lines, clean-up | sonnet | low for a line or two, medium otherwise |
| Building from a finished description: screens, endpoints, fixes, upgrades, migrations from an approved design | opus | medium when small and fully specified, high otherwise |
| Designing schema, RLS, grants, auth or security; work where the right answer is not obvious, such as an algorithm; debugging where the cause is not known; an independent review of code or security | fable | medium; high only for an unusually deep job, such as a new access model |

Haiku is not used for code or for searching the code.

The session that runs the job:
- Does the job itself. A job is one chain where each step builds on the last; splitting it costs more than it saves.
- Never delegates the design of RLS, access, security or anything that touches money. It may hand an agent the implementation of a design that is already approved.
- Gives an agent only a bounded task: the exact files, the exact change and how to check it, and reads the agent's diff before anything is committed. A change of a handful of lines it makes itself. The agents are in `.claude/agents/` and run on Sonnet at high effort unless their file says otherwise; `Explore` (Sonnet) searches many files and sends back only the answer.
- Runs one agent at a time, in the foreground, and none while a heavy run is going.
- Stops a part that is harder than the job's model is meant for (a Sonnet job that meets RLS, say) and writes it as a `QUESTION FOR DEVELOPER:` line instead of going on. A rerun of that part on a stronger model costs less than running everything on it.
- Keeps the context small: reads large files in parts, and only the sections of documents the job needs.
- Ends the report with one line saying which model did which part.
