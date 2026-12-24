# Quality gate and approvals

## In one picture

![The journey of one change from request to merge](../img/journey.svg)

## Run it

```bash
npx niyamsutra gate            # everything, for the branch
npx niyamsutra gate --staged   # only staged changes
npx niyamsutra gate --fast     # skip your slow commands
npx niyamsutra gate --strict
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
| 2C Ledgers | An old event was edited or deleted | Restore it |
| 3A, 3B Approval | Agent work without a named approval, or changed since | A person approves |
| 3B Platform review | CI: no approving review where required | Get a review |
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

![An approval goes stale when the code changes](../img/approval.svg)

Projects installed before 0.3.0 keep the old behaviour; to switch the terminal check on, run `niyamsutra config set hitl.requireTerminal true` yourself.

An agent that drives its own pseudo-terminal could still pass the check. A typed name is a record, not a signature. For real separation of duties turn on required reviews on your platform, or use the strict profile.

## Human-only commands

`approve`, `review reject`, `review defer`, `maturity mark`, `guard unfreeze`, `guard careful off`, `browse login`, `release stamp`, `eval lock`, `team init`, `decision redact`, `queue run --yes`, `upgrade --yes`, `export --install`, `second-opinion --send-anyway`.

## Reports

The branch report is written to `.niyamsutra/reports/branches/<branch>-<hash>/`. Commit it. The pre-push hook refuses a push when it is missing, old or failing.

See real output in [the samples](../samples/README.md).
