---
description: Project steering and context - stack, commands, folders, definition of done
---
# Project context (steering)

> The installer fills what it can detect. Replace every `<FILL>` before relying on this file; `niyamsutra doctor` warns until you do.

## Project
- Name: {{PROJECT}}
- Purpose: <FILL one sentence: what the product does and for whom>
- Tracker: <FILL Jira/Redmine key, e.g. ABC>
- Environments: <FILL dev / staging / prod and how they differ>

## Stack (approved technology)
{{STACK}}
- Anything outside this list needs an ADR (`niyamsutra artifact new --type adr`) approved by a named human first.

## Commands
{{COMMANDS}}

## Folder map
<FILL the 5-10 top-level folders and what lives in each>

## Domain glossary
<FILL terms the AI must use consistently>

## Definition of done
- Acceptance criteria met and demonstrated.
- Tests in the same PR; gate passes with no bypass.
- Review findings dispositioned; named human approval recorded.
- Docs and release notes updated; work logged in the tracker.
