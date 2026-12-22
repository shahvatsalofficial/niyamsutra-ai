---
name: niyamsutra-work-artifact
description: Generate epics, stories, acceptance criteria, tasks, sub-tasks, defects, change requests, test cases, worklogs, standups from templates and log them in Jira/Redmine.
---
# Work artifact generation (1C)

Types: epic, story, acceptance-criteria, task, subtask, defect, change-request, test-case, estimate, worklog, standup, release-notes (+ requirements, tech-design, adr, api-contract, impl-plan, test-plan, review-notes, tech-doc).

1. Create the skeleton - never free-form: `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type <type> --ticket <KEY> --title "..." --by <your-tool>`.
2. Fill every `<FILL>` in `.niyamsutra/artifacts/<KEY>/...` from facts (ticket, code, git log). Unknown = write it under "Open questions", do not invent.
3. Acceptance criteria are Given/When/Then and testable. Defects have exact repro, expected, actual, environment.
4. Standup: yesterday/today/blockers from `git log --since=yesterday` and the tracker. Worklog: hours must be real - ask the human.
5. `artifact lint` must pass. A human approves (`approve artifact`).
6. Log to the tracker only when the human says so: `artifact push <file>` shows a dry run; `--yes` sends it.
