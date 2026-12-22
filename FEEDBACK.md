# NiyamSutra kit - Feedback log

How feedback gets in, gets decided, and gets released. One row per item. Nothing is deleted: closed items stay with their resolution.

**Send feedback:** in a project run `node .niyamsutra/scripts/niyamsutra.mjs feedback add --type bug|idea|question|praise --area <1A..3C|install|docs|scan|gate|report|tools|other> --text "..."` (never include secrets), then send `.niyamsutra/data/feedback.json` or the text to the kit owner. Or add a row below.

**Triage rules:** Critical/High bugs and security items are fixed in the next patch release. Ideas are weighed against "works in any project and technology, zero dependencies". Every accepted item gets a `CHANGELOG.md` line that quotes its id. Declined items keep the reason.

| ID | Date | From | Type | Area | Feedback | Status | Decision / fixed in |
|---|---|---|---|---|---|---|---|
| FB-001 | 2026-11-03 | Owner | bug | install | Cannot see skills/folders after build | Closed | 1.0.0: `ready/` copy-paste folders + installer into the kit folder (skills are only visible after install) |
| FB-002 | 2026-11-03 | Owner | idea | docs | Beginner step-by-step install/setup/report/scan guide with prompts for every tool | Closed | 1.0.0: `GETTING-STARTED.html` |
| FB-003 | 2026-11-04 | Owner | idea | scan | One script that runs inside any code and gives the full maturity report | Closed | 1.0.0: `scan.cmd/sh/mjs` |
| FB-004 | 2026-11-04 | Owner | idea | all | AI-assisted review, version 1.0.0, changelog, feedback log, HTML audit document | Closed | 1.0.0: `AUDIT-REPORT-v1.0.0.html`, `CHANGELOG.md`, `VERSION`, this file, `niyamsutra feedback` |
| FB-005 | | | | | _(next item)_ | Open | |
