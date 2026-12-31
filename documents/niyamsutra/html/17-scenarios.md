# Real-world scenarios

**In short:** Eight short stories that show what the kit stops, what you do next, and where its limits are.

Eight moments every team using AI coding tools meets. The people are made up to make the story easy to follow. The command output is shortened from [real runs on a demo project](../../samples/README.md).

| You are worried about | Go to |
|---|---|
| Untested code | [Friday evening, no test](#friday-evening-no-test) |
| Leaked keys | [A token slips into a file](#a-token-slips-into-a-file) |
| AI approving itself | [The agent tries to approve its own work](#the-agent-tries-to-approve-its-own-work) |
| Lost work | [A force push at midnight](#a-force-push-at-midnight) |
| Late edits | [One small change after approval](#one-small-change-after-approval) |
| Mixed tools | [Three developers, three AI tools](#three-developers-three-ai-tools) |
| Audits | [Who approved this?](#who-approved-this) |
| Not knowing where to start | [The manager asks: are we ready?](#the-manager-asks-are-we-ready) |

## Friday evening, no test

**Situation.** Ravi asks the AI tool for a discount rule. The code looks right. It is late, so there is no test.

**What happens.** Ravi runs the [gate](16-limits-and-glossary.md#glossary), or the pre-push [hook](16-limits-and-glossary.md#glossary) refuses to push without a passing report.

```text
[PASS] 2B Secret & credential scan - no secrets in added lines
[FAIL] 2A Tests ship with implementation - 1 source file(s) changed with NO test file in the same PR: src/discount.js
GATE FAILED: 1 check(s). No bypass: fix them.
```

**What Ravi does.** Asks the same tool for a test, runs the gate again.

```text
[PASS] 2A Tests ship with implementation - 1 source / 1 test file(s)
[PASS] 2B Automated tests - ok
GATE PASSED
```

**Why it matters.** The failure arrives in seconds on Ravi's machine, not in production on Monday.

## A token slips into a file

**Situation.** Meera pastes a GitHub token into `src/config.js` to try something quickly and forgets it.

**What happens.**

```text
[FAIL] 2B Secret & credential scan - src/config.js:1 GitHub token
GATE FAILED: 1 check(s). No bypass: fix them.
```

**What Meera does.** Removes the line, reads the token from an environment variable, and **rotates the token**: once written to disk or history, treat it as leaked.

**Limit.** The scan looks for known patterns. Keep your platform's secret scanning on as well.

## The agent tries to approve its own work

**Situation.** An AI [agent](16-limits-and-glossary.md#glossary) finishes a task and, being helpful, runs the approval command itself.

**What happens.**

```text
NiyamSutra: approve records a HUMAN decision and cannot run in an AI agent shell
```

**What the developer does.** Reads the change, opens their own terminal and approves under their own name.

**Limit.** The agent is detected from its shell environment, and on new installs approval also needs a typed code at a real terminal. That stops mistakes, not a determined attacker. Turn on required reviews for real separation of duties.

## A force push at midnight

**Situation.** A branch will not push. The quick answer an agent finds is `git push --force`, which can erase a colleague's commits.

**What happens.** With [guard](16-limits-and-glossary.md#glossary) on, the command is checked before it runs.

```text
ASK: force push can overwrite work on the remote
```

**What the developer does.** Says no, fetches, and rebases instead.

## Try the force push yourself

```bash runnable
npx niyamsutra guard check "git push --force origin main"
```

You will see:

```text output
ASK: force push can overwrite work on the remote
```

## One small change after approval

**Situation.** Asha approved the code on Tuesday. On Wednesday one line changes.

**What happens.** The approval was for the exact code Asha saw, so it no longer counts.

![An approval goes stale when the code changes](../../img/approval.svg)

**What the team does.** Asha reads the new version and approves again.

## Three developers, three AI tools

**Situation.** One uses Claude Code, one Cursor, one GitHub Copilot. Each tool reads a different rule file, so three versions of "our standards" drift apart.

**What happens.** The team keeps one source and generates the rest.

![One source of rules becomes files for every tool](../../img/one-source.svg)

```bash
npx niyamsutra init --tools=claude,cursor,copilot
```

**Result.** A rule changed once changes everywhere, and the gate fails if a generated file was edited by hand and fell out of sync.

## Who approved this?

**Situation.** Three months later an auditor asks who accepted a change to the payment code, and what was checked.

**What happens.** The answer is in the repository, not in somebody's memory:

| Question | Where to look |
|---|---|
| What was checked? | The branch report in `.niyamsutra/reports/branches/` |
| Who approved, and for which commit? | The approval [ledger](16-limits-and-glossary.md#glossary) |
| What did the review find, and what was done? | The findings ledger |
| Was anything deleted later? | The gate fails if an old ledger event was edited or removed |

**Limit.** A typed name is a record, not a signature.

## The manager asks: are we ready?

**Situation.** Before rolling AI tools out to twenty projects, a lead wants facts.

**What happens.** One command, which writes only its report, gives a score per level. This is the demo project before and right after install.

```bash
npx niyamsutra scan
```

![Maturity before and after install](../../img/maturity.svg)

**Read it honestly.** Installing does not finish the job: no level reached 80% on the demo project. The report lists the next steps, such as naming code owners and writing a README.

## Try one yourself

```bash
npx niyamsutra scan
```

It changes nothing in your project except writing a report. Then follow the [Quick start](02-quick-start.md).
