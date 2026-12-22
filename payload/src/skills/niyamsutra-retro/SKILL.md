---
name: niyamsutra-retro
description: Weekly team retrospective from git facts - commits, who, AI share, test ratio, fixes vs features, reverts, streak. Facilitates the conversation; blames no one.
---
# Retro

1. `node .niyamsutra/scripts/niyamsutra.mjs retro --days 7` (or `--since 2026-10-01`). It writes `.niyamsutra/reports/retro-<date>.md`. For every project in a folder: `retro --folder <dir> --yes` (one overview, each project measured by its own kit; it RUNS each project's own kit scripts, so a person runs it, and the overview lands in `.niyamsutra/reports/`).
2. Read the numbers as questions, not verdicts: low test lines per code line, many fixes per feature, reverts, long gaps, one person doing all the commits.
3. Add context the numbers cannot see (holiday, incident, a big refactor). Ask the team, do not guess.
4. Run the three questions at the end of the report with the person: what went well, where did rework come from, what one change helps next week.
5. Record the agreed change with `niyamsutra decision add`, and a lesson with `niyamsutra learn add`.
6. Keep it about the process. Never rank people.

## Also

Read the "Hotspots" line: a file changed in many commits is rework or a missing seam. Read the comparison with the period before, and say in the retro what changed and why.
