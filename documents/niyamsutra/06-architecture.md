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

![The journey of one change from request to merge](../img/journey.svg)

## Building blocks

![One source of rules becomes files for every tool](../img/one-source.svg)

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

![Five layers of protection](../img/layers.svg)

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
