# Technical reference

**In short:** Plain Node.js with no packages. This page lists the files, data, settings and exit codes.

## Stack

| Item | Value |
|---|---|
| Language | JavaScript, ES modules (`.mjs`) |
| Runtime | Node.js 22 or newer |
| Dependencies | None. Node standard library only |
| Other programs used | `git` (required); `gh`, `glab`, Chrome or Edge, Docker, scanners (optional) |
| Storage | Plain files inside the project and `.git` |

## Repository layout

| Path | What it holds |
|---|---|
| `bin/niyamsutra.mjs` | The npm entry point |
| `install.mjs`, `scan.mjs`, `one-click.mjs`, `projects.mjs` | Run without an installed project |
| `payload/scripts/` | The commands, installed as `.niyamsutra/scripts/` |
| `payload/src/` | Source of rules, [skills](16-limits-and-glossary.md#glossary), roles and templates |
| `payload/ci/` | [CI](16-limits-and-glossary.md#glossary) templates for GitHub, GitLab and Azure, and a pull request template |
| `payload/githooks/` | `pre-commit`, `commit-msg`, `prepare-commit-msg`, `pre-push` |
| `payload/docs/` | Generated guides that ship with the kit |
| `tools/` | Builders for guides, documents, samples and the site |
| `tests/` | Self-tests |

## What gets installed

| Path in your project | Purpose |
|---|---|
| `.niyamsutra/scripts/` | Commands |
| `.niyamsutra/src/` | Your editable rules and skills |
| `.niyamsutra/niyamsutra.config.json` | Settings |
| `.niyamsutra/reports/` | [Gate](16-limits-and-glossary.md#glossary) and maturity reports |
| `.niyamsutra/data/events/` | Append-only [ledgers](16-limits-and-glossary.md#glossary) |
| `.niyamsutra/artifacts/` | Stories, tasks, test cases and other work items |
| `.niyamsutra/.kit-manifest.json` | What the installer wrote, used for safe upgrades |
| `.githooks/` | Local [hooks](16-limits-and-glossary.md#glossary) (`core.hooksPath`) |
| Tool files | For example `CLAUDE.md`, `.cursor/`, `AGENTS.md` |

## Data model

Each ledger event is one JSON file, so two branches rarely conflict.

| Ledger | Event records |
|---|---|
| Review findings | Category, severity, file, summary, status, reason or ticket |
| Approvals | Who, what, which change, when |
| Quality events | Reverts and hotfixes traced to [agent](16-limits-and-glossary.md#glossary) commits |
| Decisions | Title, reason, tags, what it replaces |
| Learnings | Patterns, pitfalls, preferences |
| Merge queue | Pull requests waiting to merge |

Per-clone state that must never be committed (freeze, saved context, egress receipts, search index, browser [profile](16-limits-and-glossary.md#glossary)) lives in `.git/niyamsutra/`.

## Environment variables

| Name | Effect |
|---|---|
| `NIYAMSUTRA_AI` | Marks the shell as an AI agent; human-only commands refuse |
| `NIYAMSUTRA_BASE` | Base branch for the diff |
| `NIYAMSUTRA_BROWSER` | Path to the browser for `browse` |
| `NIYAMSUTRA_KIT` | Kit folder for `upgrade` |
| `NIYAMSUTRA_TRACKER_TOKEN` | Tracker token for `artifact push`. Never put it in a file |
| `NIYAMSUTRA_DEBUG` | Show stack traces |

## Exit codes

`0` success. `1` a check failed or the command refused. In the Claude Code hook, `2` blocks the tool call.

## Build the generated files

```bash
npm run build                    # guides and ready/ folders
node tools/build-samples.mjs     # proof samples, from real runs
node tools/build-site.mjs        # documentation site
```

## Try it

Check that the tool files still match their source:

```bash runnable
npx niyamsutra gen --check
```

You will see:

```text output
NiyamSutra generated files are in sync.
```
