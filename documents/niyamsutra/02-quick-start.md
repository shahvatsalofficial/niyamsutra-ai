# Quick start

**In short:** Scan, install, set your commands, work a ticket, then [gate](16-limits-and-glossary.md#glossary), approve and push.
The scan alone changes nothing but a report.

## The path

| Step | Command | Time | Changes your project? |
|---|---|---|---|
| 1. Look | `npx niyamsutra scan` | about a minute | Only writes a report |
| 2. Install | `npx niyamsutra init` | a minute or two | Adds the kit folder, [hooks](16-limits-and-glossary.md#glossary), rule files |
| 3. Fit it to you | `setup`, `project-review` | a few minutes | Edits configuration |
| 4. Work | your AI tool | your ticket | Your code |
| 5. Check and ship | `gate`, `approve`, `git push` | seconds, plus your tests | Adds a report |

## Before you begin

| Need | Check |
|---|---|
| Node.js 22 or newer | `node -v` |
| git | `git --version` |
| A project folder | Any language. A git repository is needed for the gate and hooks, not for the scan |

## 1. Scan first (nothing installed)

```bash
cd your-project
npx niyamsutra scan
```

This writes `.niyamsutra/reports/niyamsutra-maturity.html`. Open it. Point it at a parent folder to scan every project inside it.

## Only want the skills?

These add the 8 core [skills](16-limits-and-glossary.md#glossary) to your AI tool. They do **not** install the gate, approval or git hooks.

Claude Code:

```text
/plugin marketplace add shahvatsalofficial/niyamsutra-ai
/plugin install niyamsutra@niyamsutra
```

Other tools that read [Agent](16-limits-and-glossary.md#glossary) Skills:

```bash
npx skills add shahvatsalofficial/niyamsutra-ai
```

## 2. Install

```bash
npx niyamsutra init --light --tools=claude,cursor
```

`--light` puts 8 core skills into your AI tools instead of all of them. The rest stay in `.niyamsutra/src/skills`.

| Option | Purpose |
|---|---|
| `--light` | Fewer files and less text for the AI to read. Undo: `config set skillSet all`, then `gen` |
| `--tools=` | Only create rule files for the tools you use. See [AI tools](11-ai-tools.md) |
| `--tracker=jira --key=ABC --url=https://you.atlassian.net` | Link work [artifacts](16-limits-and-glossary.md#glossary) to a tracker |
| `--owners=@lead` | Fill CODEOWNERS |
| `--profile=strict` | Turn every control on |
| `--no-ci`, `--no-hooks` | Skip those parts |

Re-running the same command upgrades. Files you edited are kept; the new default is written next to them as `*.kit-new`.

Prefer a guided setup? `npx niyamsutra one-click` detects your tools, shows the plan and asks before doing it.

## 3. Tell it about your project

```bash
node .niyamsutra/scripts/niyamsutra.mjs setup
node .niyamsutra/scripts/niyamsutra.mjs project-review
```

Then open `.niyamsutra/niyamsutra.config.json` and check `commands`. The installer guesses your build, test and lint commands. Correct them.

`npx niyamsutra <command>` does the same as `node .niyamsutra/scripts/niyamsutra.mjs <command>` inside an installed project.

## 4. Work a ticket

```bash
git checkout -b feature/ABC-123-short-name
```

In your AI tool start the workflow skill (`/niyamsutra-workflow` in Claude Code, Cursor, Copilot and others). It takes the ticket through analysis, design, code and test, and stops for your approval.

## 5. Gate, approve, push

```bash
npx niyamsutra gate                                   # run all checks
npx niyamsutra approve code --reviewer "Your Name"    # a person, in their own terminal
git add .niyamsutra/reports && git commit -m "chore(ABC-123): add gate report"
git push
```

The pre-push hook refuses a push without a fresh, passing report.

**You know it works when** the gate prints `GATE PASSED` and the push goes through. If it prints `FAIL`, the line says what to fix; see [real-world scenarios](17-scenarios.md).

## Try it

After install, ask the kit whether the setup is healthy. It prints more lines than these:

```bash runnable
npx niyamsutra doctor
```

You will see:

```text output
[OK] niyamsutra.config.json is valid JSON
[OK] Git repository
[OK] Generated tool files in sync
```

## Without npm

Download the source from GitHub, then run `install.cmd <project>` on Windows or `./install.sh <project>` on macOS and Linux. Release downloads also include a `ready` archive: folders you can copy straight into a project.

## Remove it

Step by step, with commands: [How to remove it](20-remove-it.md). The short version:

Delete `.niyamsutra/`, `.githooks/`, the rule files the installer added and the `niyamsutra` workflow files, then run `git config --unset core.hooksPath`. `.niyamsutra/.kit-manifest.json` lists what was written; read it before deleting the folder.

## Supported tools

Name the tools your team uses: `npx niyamsutra init --tools=claude,cursor`. Names from the README work in lower case with dashes, such as `codex` (writes `AGENTS.md`), `claude-code` or `github-copilot`. A wrong name is refused with the closest one.
