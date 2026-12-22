---
name: niyamsutra-constitution
description: Work inside the project constitution (1A) - load it before coding, check every change against all 13 topics, and record an adherence checklist. Use at the start of any coding task and before every PR.
---
# Constitution adherence (1A)

The constitution is `.niyamsutra/src/constitution/*.md`. It is the rulebook for architecture, code standards, structure, approved tech, security, testing, errors/logging, API contracts, data access, performance, documentation, code review and branching/commits/PRs.

## Before you write code
1. Read all constitution files and `00-project-context.md` (stack, commands, folder map). If one is empty or still `<FILL>`, stop and ask the human to fill it (or use `niyamsutra-steering`).
2. List which of the 13 topics your change touches. State the rules that apply in one line each.
3. If the task needs something the constitution forbids (new library, layer break, contract break): do not do it silently. Propose an ADR (`artifact new --type adr`), ask for approval.

## While you write
- Copy the nearest existing code's structure and naming. New code goes where similar code lives.
- Respect layering, input validation, error and logging rules, data-access rules, performance budget.
- Tests and docs in the same change.

## Before the PR: adherence check
Create the checklist: `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type constitution-check --title "Adherence <KEY>" --by <your-tool>`. For each of the 13 sections write PASS / N/A / DEVIATION with evidence (file:line, test, command). Every DEVIATION needs a reason and an approver or a ticket.
Then run `niyamsutra gate`.

## Never
Edit the constitution to make your change pass (propose the edit to the human instead). Mark PASS without evidence.
