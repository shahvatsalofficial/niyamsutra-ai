# How to use it

**In short:** Who does what on a ticket, which [skill](16-limits-and-glossary.md#glossary) to use when, and the commands for common jobs.

## Who does what

| Role | Does | Never does |
|---|---|---|
| Developer | Works a ticket with an AI tool, runs the [gate](16-limits-and-glossary.md#glossary), commits the report, opens the pull request | Bypasses [hooks](16-limits-and-glossary.md#glossary) or edits the gate to pass |
| AI [agent](16-limits-and-glossary.md#glossary) | Writes [artifacts](16-limits-and-glossary.md#glossary), code and tests, runs the gate, records and resolves review findings | Approves, rejects or defers. These commands refuse in an agent shell |
| Reviewer | Reads the change and approves it under their own name | Approves under an AI-looking name (refused) |
| Lead | Chooses the [profile](16-limits-and-glossary.md#glossary), answers platform questions, reads reports, owns CODEOWNERS | |
| Management | Reads maturity and audit reports | |

## A normal ticket

![Who does what on one ticket](../../img/ticket.svg)

| Step | In your AI tool | In a terminal |
|---|---|---|
| Create artifacts | skill `niyamsutra-work-artifact` | `artifact new --type story --ticket ABC-123 --title "..."` |
| Think first | `niyamsutra-spec`, `niyamsutra-plan-all` | `decision add --title "..." --why "..."` |
| Build | `niyamsutra-codegen`, `niyamsutra-testgen`, `niyamsutra-debug` | |
| Review | `niyamsutra-review` | `review list`, `review resolve <id>` |
| Check | `niyamsutra-verify` | `gate`, `health`, `security` |
| Approve | | `approve code --reviewer "Full Name"` |
| Release note | `niyamsutra-release` | `release fragment` |

## Which skill when

The kit ships skills for every stage of work, not only coding.

![Skills by stage of work](../../img/skills.svg)

The full list is in [Skills, roles and templates](12-skills-and-roles.md).

## Common jobs

### Protect a risky session

```bash
npx niyamsutra guard on src/payments     # ask before destructive commands, keep edits in this folder
npx niyamsutra guard unfreeze            # a person lifts it
```

### Review a change with a second AI

```bash
npx niyamsutra second-opinion --with codex --yes
```

Nothing is sent without `--yes`, and a secret in the diff stops it. A receipt records what left the machine.

### Test the running application

```bash
npx niyamsutra browse start
npx niyamsutra browse goto http://localhost:3000
npx niyamsutra browse a11y
npx niyamsutra browse screenshot --full
npx niyamsutra browse stop
```

It drives the Chrome or Edge already installed. A person signs in with `browse login`.

### Write a document

```bash
npx niyamsutra doc types
npx niyamsutra doc new --type architecture --level 2 --title "Checkout"
npx niyamsutra doc lint docs/checkout-architecture.md
npx niyamsutra doc html docs/checkout-architecture.md
```

### Stop for the day, resume tomorrow

```bash
npx niyamsutra context save --note "halfway through the retry logic"
npx niyamsutra context restore
```

### Release

```bash
npx niyamsutra release fragment          # per branch
npx niyamsutra release plan
npx niyamsutra release stamp --yes       # a person
```

## Habits that pay off

- Run `gate` before you think you are done, not after.
- Record decisions while you still remember why.
- Keep pull requests under the size limit; large changes are reviewed badly.
- When a check is wrong for your project, change the configuration in a reviewed pull request. Do not bypass it.

## Try it

Create the story file for a ticket:

```bash runnable
npx niyamsutra artifact new --type story --ticket ABC-123 --title "Add discount"
```

You will see:

```text output
Created .niyamsutra/artifacts/ABC-123/story-add-discount.md
```
