# Architecture

## Design goals

| Goal | Consequence |
|---|---|
| Works with any AI tool | Rules live in one source and are generated per tool |
| Nothing to host | Files and git only |
| No supply-chain surface of its own | Zero dependencies |
| Cannot be quietly weakened | CI runs the base branch's gate; control files need separate approval |
| Honest | Unknown is reported as unknown |

## Context

```mermaid
flowchart LR
  Dev[Developer] --> Tool[AI coding tool]
  Tool --> Kit[NiyamSutra in the project]
  Kit --> Git[git hooks]
  Git --> CI[CI gate]
  CI --> Host[Hosting platform rules]
```

## Building blocks

```mermaid
flowchart TD
  Src[Rules, skills, roles, templates] --> Gen[gen: per-tool files]
  Cfg[niyamsutra.config.json] --> Gen
  Cfg --> Gate[gate: checks]
  Gate --> Led[Append-only ledgers]
  Gate --> Rep[HTML and JSON reports]
  Scan[maturity: read-only scan] --> Rep
```

| Block | Module | Responsibility |
|---|---|---|
| Dispatcher | `niyamsutra.mjs` | Maps a command to a module |
| Shared helpers | `lib.mjs` | Paths, git, ledgers, agent detection |
| Generator | `gen.mjs`, `toolcalls.mjs` | Writes each tool's files from one source |
| Gate | `gate.mjs`, `report.mjs` | Runs checks, writes evidence, serves the hooks |
| Decisions | `hitl.mjs`, `review.mjs` | Approvals and finding dispositions |
| Scan | `maturity.mjs`, `levels.mjs`, `platform.mjs` | Maturity and platform awareness |
| Safety | `guard.mjs`, `egress.mjs`, `redact.mjs` | Destructive commands, outgoing data |
| Quality | `health.mjs`, `quality.mjs`, `security.mjs`, `browse.mjs` | Measurements |

## Enforcement layers

```mermaid
flowchart TD
  L1[1. Written rules the AI reads] --> L2[2. Tool hooks where the tool supports them]
  L2 --> L3[3. git hooks on the machine]
  L3 --> L4[4. CI gate on the pull request]
  L4 --> L5[5. Platform branch protection and required reviews]
```

Each layer catches what the one above missed. Layers 1 to 3 can be skipped by a determined person. Layers 4 and 5 are the real controls.

## Trust boundaries

| Boundary | Protection |
|---|---|
| Pull request content to CI | Gate scripts taken from the base branch |
| Configuration changes | Security-relevant keys are human-only and reviewed |
| External services | Explicit yes, egress receipt, secret check |
| `upgrade` | Runs code from the kit folder you give it. Only use a source you trust |

## Key decisions

| Decision | Why | Cost |
|---|---|---|
| Plain files instead of a service | Works offline, reviewable in pull requests | No central dashboard |
| One file per ledger event | Few merge conflicts | Many small files |
| Generate tool files | No drift between tools | Vendors change formats; layouts need updating |
| Human-only commands detected by environment | Simple and tool-independent | A guard rail, not a security boundary |
