---
name: niyamsutra-codegen
description: Generate code that follows the project architecture and constitution, with its tests in the same change. Use for any feature or integration implementation.
---
# Code generation aligned to architecture

Inputs: approved story/task, design or contract, ticket key.

1. Read the constitution, the design/contract, and 2-3 existing files nearest to the change. Copy their patterns, naming and layering.
2. Plan the smallest change: files to add/edit, tests to add. State it in 5 lines before coding.
3. Implement in layers (contract -> domain -> data -> API/UI). Validate input at the boundary, handle errors per the constitution, log per convention.
4. Write tests with the code: unit, negative/edge, plus integration/contract/component as the change needs.
5. No new dependency without justification; no secrets; no unrelated edits.
6. Run the project's format, lint, test commands, then `niyamsutra gate`. Fix before reporting.
7. Commit: `type(scope): summary` + `Co-Authored-By: <tool>`. Ask for human approval (`niyamsutra-hitl`).

Report: what changed, tests added, gate result, anything unverified.
