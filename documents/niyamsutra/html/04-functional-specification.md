# Functional specification

**In short:** What the product does: who uses it, its features, its business rules and how to tell they work.

## Purpose

Give a team one enforceable way of working with AI coding [agents](16-limits-and-glossary.md#glossary), across tools and languages, with evidence.

## Actors

| Actor | Description |
|---|---|
| Developer | Uses the kit every day |
| AI agent | Any coding assistant following the generated rules |
| Reviewer | Named person who approves |
| Lead | Configures and owns the rules |
| [CI](16-limits-and-glossary.md#glossary) system | Repeats the [gate](16-limits-and-glossary.md#glossary) on the server |

## Features

| ID | Feature | Behaviour | Level |
|---|---|---|---|
| F-01 | Maturity scan | Reads files, tests, CI, configuration and git history; reports done, partial, missing, unknown; changes only the report folder | All |
| F-02 | Install and upgrade | Adds the kit; keeps user edits; works for one project or a folder of projects | 1 |
| F-03 | [Constitution](16-limits-and-glossary.md#glossary) | Written rules on 13 topics, applied to every selected tool | 1A |
| F-04 | [Skill](16-limits-and-glossary.md#glossary) and role library | 64 skills and 6 roles generated from one source | 1B |
| F-05 | Work [artifacts](16-limits-and-glossary.md#glossary) | 31 templates; lint; push to Jira or Redmine after a person agrees | 1C |
| F-06 | Tests with code | Source change without a test change fails | 2A |
| F-07 | CI gate | Branch, commit, size, secrets, build, test, coverage, lint, format, static, dependency, SAST, licence | 2B |
| F-08 | Review [disposition](16-limits-and-glossary.md#glossary) | Every finding resolved, rejected with reason or deferred with ticket | 2C |
| F-09 | Human approval | Named approvals for artifacts and code; stale when content changes | 3A, 3B |
| F-10 | Quality after merge | Reverts and hotfixes of agent work, per 100 commits | 3C |
| F-11 | Evidence reports | HTML and JSON per branch; required and fresh before push | All |
| F-12 | [Guard](16-limits-and-glossary.md#glossary) | Asks before destructive commands; can limit edits to a folder | Safety |
| F-13 | Memory | Decisions, learnings, saved context, retrospective | Team |
| F-14 | Browser checks | Drive an installed browser for QA, accessibility, motion, vitals, screenshots | Quality |
| F-15 | Security report | Secrets incl. history, CI and container checks, lock files, bill of materials, OWASP and STRIDE mapping | Security |
| F-16 | Documents | Typed templates, lint, HTML and Word output | Docs |

## Business rules

| ID | Rule |
|---|---|
| R-01 | An AI agent cannot record a human decision |
| R-02 | An approval is bound to the exact change and expires when the code changes |
| R-03 | [Ledgers](16-limits-and-glossary.md#glossary) are append-only; editing or deleting an old event fails the gate in CI and strict mode |
| R-04 | A pull request is checked with the base branch's gate scripts, so it cannot weaken its own check |
| R-05 | Nothing leaves the machine without an explicit yes and a receipt |
| R-06 | A scan never reports "missing" for something it cannot see; it reports "unknown" |

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-1 | A branch that changes source only | the gate runs | it fails on "Tests ship with implementation" |
| AC-2 | A credential in added lines | the gate runs | it fails and names the file and line |
| AC-3 | An agent shell | `approve code` is run | it is refused |
| AC-4 | An approved change | the code is edited | the approval is stale |
| AC-5 | No report, or an old one | `git push` | the push is refused |
| AC-6 | A project without a lock file | the kit is installed | no `npm audit` step is configured |

## Out of scope

Replacing your AI tool, CI service, scanners or tracker. Certifying compliance. Containing a hostile agent.

## Try it

Rule R-01 in action: an approval under an AI name is refused (exit code 1).

```bash runnable exit=1
npx niyamsutra approve code --reviewer Claude
```

You will see:

```text output
NiyamSutra: reviewer must be a named human (got "Claude"). Use --reviewer "First Last".
```
