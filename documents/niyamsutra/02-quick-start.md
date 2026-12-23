# Quick start

## Before you begin

| Need | Check |
|---|---|
| Node.js 22 or newer | `node -v` |
| git | `git --version` |
| A project folder | Any language. A git repository is needed for the gate and hooks, not for the scan |

## 1. Scan first (nothing installed)

> The npm package is not published yet. Until it is, use `npx github:shahvatsalofficial/niyamsutra-ai` wherever you see `npx niyamsutra`.

```bash
cd your-project
npx niyamsutra scan
```

This writes `.niyamsutra/reports/niyamsutra-maturity.html`. Open it. Point it at a parent folder to scan every project inside it.

## 2. Install

```bash
npx niyamsutra init --tools=claude,cursor
```

| Option | Purpose |
|---|---|
| `--tools=` | Only create rule files for the tools you use. See [AI tools](11-ai-tools.md) |
| `--tracker=jira --key=ABC --url=https://you.atlassian.net` | Link work artifacts to a tracker |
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

## Without npm

Download the source from GitHub, then run `install.cmd <project>` on Windows or `./install.sh <project>` on macOS and Linux. Release downloads also include a `ready` archive: folders you can copy straight into a project.

## Remove it

Delete `.niyamsutra/`, `.githooks/`, the rule files the installer added and the `niyamsutra` workflow files, then run `git config --unset core.hooksPath`. `.niyamsutra/.kit-manifest.json` lists what was written; read it before deleting the folder.
