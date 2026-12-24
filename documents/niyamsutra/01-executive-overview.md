# Executive overview

## The short answer

| Question | Answer |
|---|---|
| What is it? | Rules, checks and approvals around AI coding tools, kept inside your repository |
| What does it cost? | No licence fee, no server, no account |
| How long to try? | One command; it writes only its own report |
| What is the main risk? | A young project: first public release, reviews so far were AI-assisted |

## The problem

AI coding tools write code quickly. Without shared rules the same speed produces untested changes, leaked secrets, reviews nobody acted on and no record of who accepted the result. Teams also use several tools at once, and each one reads a different rule file.

## What NiyamSutra AI does

It adds one folder, `.niyamsutra/`, to a project, plus git hooks, optional CI workflows and the rule files your chosen AI tools read. It does not change application code.

| Outcome | How |
|---|---|
| Every AI tool follows the same rules | One source of rules and skills, generated into each tool's own format |
| Risky changes do not slip through | One gate, run on the developer machine and again in CI |
| A named person accepts agent work | Approval records tied to the exact change; they expire when the code changes |
| You can show what happened | A report per branch, plus append-only ledgers of findings and approvals |
| You know where you stand | A maturity scan with three levels and concrete next steps |

## Three levels of maturity

![Three maturity levels climbing like stairs](../img/levels.svg)

| Level | Meaning | Examples |
|---|---|---|
| 1. Standardise | Everyone follows the same rules, prompts and templates | Written constitution, skill library, work artifacts |
| 2. Enforce | Machines check what can be checked | Tests with code, CI gate, dispositioned review findings |
| 3. Agent-led with human approval | Agents produce, people decide | Named approvals, quality tracked after merge |

## What a scan shows

The demo project, before and right after install. Real numbers from [the samples](../samples/README.md).

![Maturity before and after install](../img/maturity.svg)

## Cost and effort

- Licence cost: none. Apache-2.0.
- Infrastructure: none. No server, no account, no database.
- Runtime: Node.js 22 or newer and git.
- CI minutes: whatever your gate commands need, on your own CI.
- Adoption: scan first (minutes), install on one project, turn checks from warning to failing when the team is ready.

## What it cannot do

State these openly to anyone deciding:

- It cannot make a person read carefully.
- A typed approval name is not a legal signature. Real separation of duties needs required reviews on your hosting platform.
- Local hooks and guards reduce mistakes. They are not a sandbox against a hostile actor.
- It is not a certification and not a third-party security audit.
- The kit's own reviews were AI-assisted. Version 0.1.0 is the first public release and has no long track record.

## A sensible rollout

1. `npx niyamsutra scan` on a few projects. Share the reports.
2. Install on one willing team with the `standard` profile. Nothing optional blocks them.
3. After two weeks, set the real build, test and lint commands and turn on required reviews.
4. Move to `--profile=strict` where the risk justifies it.
5. Review the maturity report monthly.
