# Configuration

**In short:** All settings are in one JSON file in your project.
This page lists each key, its default and the two [profiles](16-limits-and-glossary.md#glossary).

File: `.niyamsutra/niyamsutra.config.json`. Change it in a pull request like any other code, or with `config get|set`.

## Keys

| Key | Meaning | Default |
|---|---|---|
| `tools` | AI tools that get rule files | detected, else `agents` |
| `platform.*` | Hosting, plan, [CI](16-limits-and-glossary.md#glossary) location, declared controls (from `setup`) | empty |
| `docs.format`, `docs.dir`, `docs.theme`, `docs.enforce` | Document output and whether code needs doc changes | `md`, off |
| `tracker.kind`, `baseUrl`, `projectKey`, `ticketPattern`, `allowedHosts` | Jira or Redmine | none |
| `branches.pattern`, `protected`, `exempt` | Branch naming | `type/ABC-123-name` |
| `commits.pattern` | Commit message rule | Conventional Commits |
| `pr.base`, `maxChangedLines`, `maxFiles`, `ignore` | Pull request limits | `origin/main`, 400, 25 |
| `tests.exempt`, `allowNoTests` | Paths that need no test | |
| `coverage.threshold`, `coverage.trustCommand` | Coverage step | 80 |
| `commands.build`, `test`, `coverage`, `lint`, `format`, `static`, `deps`, `sast`, `license` | Your real commands | detected |
| `profile`, `strict` | `standard` warns on gaps; `strict` fails them | `standard` |
| `hitl.*` | Approval scope, independent reviewer, platform review, reviewer lists | [agent](16-limits-and-glossary.md#glossary) changes |
| `artifacts.required`, `requireConstitutionCheck` | Make [artifacts](16-limits-and-glossary.md#glossary) mandatory | false |
| `quality.hotfixWindowDays`, `maxPer100` | Post-merge limits | 7, 10 |
| `guard.careful` | Ask before destructive commands | true |
| `redact.enabled`, `block`, `ignore` | Personal data and secret check | off |
| `team.mode`, `minVersion` | Require [hooks](16-limits-and-glossary.md#glossary) in every clone | off |
| `health.min`, `timeoutSec` | Health score limit | 0, 600 |
| `customTools` | Define your own AI tool layout | none |
| `ledgers.allowRewrite` | Allow editing old [ledger](16-limits-and-glossary.md#glossary) events | false |

## Profiles

| Behaviour | standard | strict |
|---|---|---|
| Missing [gate](16-limits-and-glossary.md#glossary) command | warning | failure |
| Approval | agent changes | every branch |
| Work artifacts | warning | required |
| Second reviewer | optional | required when there is more than one contributor |
| Documents with code | warning | enforced |

## Examples

```json
{
  "commands": { "test": "npm test", "coverage": "npm run coverage", "lint": "npm run lint" },
  "pr": { "maxChangedLines": 600 },
  "tracker": { "kind": "jira", "baseUrl": "https://you.atlassian.net", "projectKey": "ABC" }
}
```

A list runs several commands for one step, which suits monorepos:

```json
{ "commands": { "test": ["npm --prefix web test", "npm --prefix api test"] } }
```

## Try it

Read one setting:

```bash runnable
npx niyamsutra config get profile
```

You will see:

```text output
standard
```
