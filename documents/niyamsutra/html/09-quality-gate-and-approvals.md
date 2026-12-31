# Quality gate and approvals

**In short:** The [gate](16-limits-and-glossary.md#glossary) runs the checks a change must pass.
A named person then approves that exact change.

## In one picture

![The journey of one change from request to merge](../../img/journey.svg)

## Run it

```bash
npx niyamsutra gate            # everything, for the branch
npx niyamsutra gate --staged   # only staged changes
npx niyamsutra gate --fast     # skip your slow commands
npx niyamsutra gate --strict
```

## Try it

Run the gate on staged changes. It prints one line per check; two of them are shown:

```bash runnable
npx niyamsutra gate --staged
```

You will see:

```text output
[PASS] 2B Secret & credential scan - no secrets in added lines
GATE PASSED
```

## Checks

| Check | Fails or warns when | Fix |
|---|---|---|
| 1A Branch naming | Branch does not match the pattern | Rename the branch |
| 1A Commit message | Not `type(scope): summary` | Amend |
| 1A Files in sync | Tool files differ from the source | `gen` |
| 2A Tests with code | Source changed, no test changed | Add tests |
| 2B Size | Too many lines or files | Split |
| 2B Secrets | A credential pattern in added lines | Remove it and rotate the secret |
| 2B Commands | A configured command fails | Fix code or command |
| 2C Findings | Open findings remain | `resolve`, `reject --reason`, `defer --ticket` |
| 2C [Ledgers](16-limits-and-glossary.md#glossary) | An old event was edited or deleted | Restore it |
| 3A, 3B Approval | [Agent](16-limits-and-glossary.md#glossary) work without a named approval, or changed since | A person approves |
| 3B Platform review | [CI](16-limits-and-glossary.md#glossary): no approving review where required | Get a review |
| 3C Quality | Too many reverts or hotfixes of agent work | Fix causes |

## Human approval

```bash
npx niyamsutra approve code --reviewer "Full Name"
npx niyamsutra approve artifact --file .niyamsutra/artifacts/ABC-123/story.md
```

- On a new install it needs a real terminal and asks you to type the first 6 characters of the commit (`hitl.requireTerminal`). In Git Bash on Windows use `winpty`, or run it in PowerShell.
- Refused inside an AI agent shell.
- Refused for names that look like an AI.
- Tied to the exact content. Edit the code and the approval is stale.

![An approval goes stale when the code changes](../../img/approval.svg)

Projects installed before 0.3.0 keep the old behaviour; to switch the terminal check on, run `niyamsutra config set hitl.requireTerminal true` yourself.

An agent that drives its own pseudo-terminal could still pass the check. A typed name is a record, not a signature. For real separation of duties turn on required reviews on your platform, or use the strict [profile](16-limits-and-glossary.md#glossary).

## Human-only commands

`approve`, `review reject`, `review defer`, `maturity mark`, `guard unfreeze`, `guard careful off`, `browse login`, `release stamp`, `eval lock`, `team init`, `decision redact`, `queue run --yes`, `upgrade --yes`, `export --install`, `second-opinion --send-anyway`.

## Reports

The branch report is written to `.niyamsutra/reports/branches/<branch>-<hash>/`. Commit it. The pre-push [hook](16-limits-and-glossary.md#glossary) refuses a push when it is missing, old or failing.

See real output in [the samples](../../samples/README.md).

## What the command guard blocks

| Group | Examples | Answer |
|---|---|---|
| Deletes | recursive delete of a root, home or system folder | deny |
| Databases | `DROP DATABASE`, `FLUSHALL`, `dropdb` | deny |
| Data loss | SQL from `-c`, `-f`, `<` or a pipe that drops, truncates or has no `WHERE`; ORM resets; MongoDB wipes | ask |
| Git | `reset --hard`, `clean -f`, force push, branch and ref deletes, with any global option in front | ask |
| Cloud and infrastructure | `terraform apply`/`destroy`, cloud storage delete, `kubectl delete`, secret changes | ask |
| Downloaded code | `curl ... \| bash`, `iwr ... \| iex` | ask |
| Secrets | printing the environment, reading `.env` or key files | ask |
| Exfiltration | sending a secret file to a network host | deny |

**What it cannot see:** commands inside script files, computed strings, variables that hold a path or a command, and tools it does not know. It is a seat belt; the gate, CI and approvals are the controls.

**Add a rule** in `.niyamsutra/niyamsutra.config.json` (a person edits this file; rules only add stops):

```json
{ "guard": { "rules": [ { "regex": "^make deploy", "level": "ask", "why": "deploys production" } ] } }
```

## Files an agent cannot change

The edit hook and the shell hook use one list: `.niyamsutra/niyamsutra.config.json`, the kit's `data`, `scripts`, budget and manifest, `.git/niyamsutra`, `.githooks`, the hook settings of Claude Code, Cursor, Codex, Gemini CLI, Antigravity and GitHub Copilot, and `.github/CODEOWNERS`. Reading them is allowed; writing, moving or deleting them is blocked.

**How a person changes them:** edit the file yourself. When a change loosens a control ([guard](16-limits-and-glossary.md#glossary) off, approvals off, a gate command changed, lower coverage), the CI gate fails until a person runs `niyamsutra approve controls` and commits the record.

## What a string check cannot catch

The shell hook reads command text. It cannot follow variables and computed paths, writes made inside script files, symlinks and junctions that point at a control, or tools other than Claude Code that do not run the hook. The CI check above and code review are what catch those.

## What counts as a test

A changed test file counts only when it holds at least one test that is not skipped and has an assertion (JavaScript/TypeScript, Python, Java, C#, Go, PHP, Ruby). Empty, comment-only, all-skipped and always-true files do not count, and the gate names the file and the reason. A `.only` is reported.

Code with an executable extension is source wherever it sits, including `docs/`. Only known tool configs (Vite, Jest, ESLint and so on) need no test; add your own with `tests.exempt`.

## Unsafe code in new lines

The gate fails a new line that builds SQL or a shell command from a variable, calls `eval` on a computed string, or switches certificate checks off. Old code is reported by `security`, not failed. An exception needs a written reason on the same line, and it is listed in the report:

```js
eval(formula); // niyamsutra-allow-risk: input is validated against a number-only grammar
```

These are line patterns, not data-flow analysis. Keep your SAST tool in `commands.sast`.

## HTML reports

The gate and maturity reports open with a verdict and fail, warn and pass counts, then the checks that need action. They filter by status, search, fold long lists, follow your light or dark setting and print cleanly. On a phone each row becomes a card. Each report is one file that loads nothing from the network.

## Faking green

The gate reads the diff for ways of passing by looking away: skipped or focused tests, fewer test cases or assertions across the test files, lowered coverage limits, `@ts-ignore`, `eslint-disable`, `# noqa`, `continue-on-error`, `|| true` and disabled hooks. Moving a test keeps the totals and passes. An exception needs `niyamsutra-allow-risk: reason` and is listed in the report.

## GitHub Action

Try the gate on pull requests without installing anything in the repository (use a released tag or a commit id):

```yaml
permissions:
  contents: read
  pull-requests: write   # only for comment: true
  security-events: write # only for the SARIF upload
steps:
  - uses: actions/checkout@v7
    with: { fetch-depth: 0 }
  - id: niyam
    uses: shahvatsalofficial/niyamsutra-ai@v0.4.0
    with: { mode: gate, fail-on: fail, comment: 'true' }
  - if: always()
    uses: github/codeql-action/upload-sarif@v4
    with: { sarif_file: '${{ steps.niyam.outputs.sarif }}' }
```

`gate`, `security` and `intel` also take `--json` and `--sarif` on their own.

## Finding your scanners

A gate check without a command says NOT_RUN, never PASS. `scanners` reads the project files and proposes commands; a person writes them with `scanners --write --yes`. Nothing is run or installed by looking.

| Stack | Looked for |
|---|---|
| Node | scripts, eslint, prettier, typescript, lock file audit |
| Python | pytest, ruff or flake8, black, mypy, bandit, pip-audit |
| Go | go build, test, vet; golangci-lint and govulncheck when configured |
| Java | Maven or Gradle; checkstyle, spotbugs, dependency-check in pom.xml |
| .NET | build, test, format check, vulnerable packages |
| Any | semgrep rules in the repository |

## Safe fixes

`fix` shows what it would change and writes nothing. `fix --apply [id]` writes on a clean tree and prints how to undo each fix. It never edits application code.

| Id | Fix |
|---|---|
| secret-files | stop tracking `.env` and key files, add them to `.gitignore` (rotate what was in them) |
| workflow-permissions | add a read-only token to workflows without a permissions block |
| lockfile-install | `npm install` becomes `npm ci` when there is a lock file |
| pin-actions | pin actions to commit ids (`--yes`: asks GitHub) |
| leaked-key | never automatic: rotate first (see `leak`) |

## Who counts as an agent

Approvals are refused when an agent marker is set (`CLAUDECODE`, `CODEX_SANDBOX`, `CURSOR_AGENT` and others; add your own in `hitl.agentEnv`), when a parent process is an agent CLI, or when the shell is not interactive. A person scripting without a terminal can set `NIYAMSUTRA_HUMAN=1`; it never lifts a marker. In Git Bash on Windows, use `winpty` if your terminal is reported as not interactive.

The "Agent Hooks" open contract was looked at (December 2026): it is pre-1.0 and several projects share the name, so it is not supported yet.

## MCP server

`niyamsutra mcp` lets any AI tool ask NiyamSutra before it acts. It talks MCP over standard input and output, on your machine.

| Tool | What it answers |
|---|---|
| `check_command` | May this shell command run: allow, ask a person first, or deny |
| `check_package` | Is this install command risky |
| `scan_text` | Are there secrets in this text (values come back masked) |
| `gate_status` | What the last recorded gate run found |
| `explain_rule` | What a rule means and how to fix it |

It only reads. It cannot write files, change settings or record a human decision, and it sends nothing. An answer is advice the agent has to ask for; hooks, the gate and approvals are still the controls. Masking is pattern based. The setup lines below were not tried in every client.

Claude Code:
```bash
claude mcp add --scope project niyamsutra -- node .niyamsutra/scripts/niyamsutra.mjs mcp
```

Cursor (`.cursor/mcp.json`) and Gemini CLI (`.gemini/settings.json`):
```json
{ "mcpServers": { "niyamsutra": { "command": "node", "args": [".niyamsutra/scripts/niyamsutra.mjs", "mcp"] } } }
```

VS Code (`.vscode/mcp.json`):
```json
{ "servers": { "niyamsutra": { "type": "stdio", "command": "node", "args": ["${workspaceFolder}/.niyamsutra/scripts/niyamsutra.mjs", "mcp"] } } }
```

Codex (`~/.codex/config.toml`, use the full path):
```toml
[mcp_servers.niyamsutra]
command = "node"
args = ["/full/path/to/project/.niyamsutra/scripts/niyamsutra.mjs", "mcp"]
```
