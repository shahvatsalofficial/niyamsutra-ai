---
name: niyamsutra-workflow
description: The end-to-end NiyamSutra flow for one ticket - BA, Architect, Developer, QA, Reviewer, Documentation - with a human approval at every gate. Start here.
---
# NiyamSutra workflow for one ticket (Level 1 -> 3)

Run roles in order. Each produces template artifacts, lints them, and stops for a named human approval.

1. **Business Analyst** (`niyamsutra-business-analyst`): requirements, story, acceptance criteria. -> human approves.
2. **Architect** (`niyamsutra-architect`): tech-design, ADR, api-contract. -> human approves.
3. **Developer** (`niyamsutra-developer`): impl-plan, tasks, estimate; branch `type/KEY-123-name`.
4. **QA** (`niyamsutra-qa`): test-plan, test-cases, fixtures (can run in parallel with step 5).
5. **Developer**: code + tests in the same PR (`niyamsutra-codegen`, `niyamsutra-testgen`). Conventional commits with AI trailer.
6. `niyamsutra-pr-ready`: gate green, PR description complete.
7. **Reviewer** (`niyamsutra-reviewer`): `niyamsutra-review` -> findings in ledger -> all dispositioned (`niyamsutra-review-disposition`).
8. **Human approves code**: `approve code --reviewer "Name"`. CI green, required reviewers merge.
9. **Documentation** (`niyamsutra-documentation`): docs + release notes.
10. After merge: log any escapes with `quality log`; weekly report shows 3C.

Rules: never skip a human gate; never push to the tracker without being told; report honestly what failed.
