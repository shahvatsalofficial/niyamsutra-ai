---
name: niyamsutra-review
description: AI code review against the constitution; records every finding in the 2C ledger by category and severity.
---
# Code review

1. Get the diff (`git diff <base>...HEAD`) and read the surrounding code, tests and the ticket's acceptance criteria.
2. Review in this order and tag each finding with a category: `logic`, `architecture`, `coding-standard`, `security`, `performance`, `error-handling`, `test-coverage`, `duplicate-dead-code`, `dependency-license`, `documentation`.
3. Each finding: file, line, what is wrong, why it matters, suggested fix. Severity: critical / high / medium / low. No vague praise, no style nitpicks the formatter handles.
4. Record all of them: `node .niyamsutra/scripts/niyamsutra.mjs review add --category <c> --severity <s> --file <f> --line <n> --summary "..."` (or write JSON and `review import --file`).
5. Verdict: approve-ready / changes needed. Be explicit about what you could not check.
6. Findings stay open until closed with `review resolve|reject|defer` (see `niyamsutra-review-disposition`). The gate fails while any are open.
