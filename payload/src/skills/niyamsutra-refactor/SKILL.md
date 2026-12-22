---
name: niyamsutra-refactor
description: Refactor safely - behaviour unchanged, tests first, small steps, in a separate PR from feature work.
---
# Refactoring

1. State the goal (readability, duplication, layering, performance) and the boundary of the change.
2. Make sure behaviour is pinned by tests. If coverage is thin, add characterisation tests first, in the same PR.
3. Change in small, individually green steps. Do not mix refactor with feature or bug fix.
4. No public contract changes. If unavoidable, stop and raise an ADR.
5. Remove dead code you made dead. Keep the diff within the PR size limit; split if needed.
6. Run tests after each step, then `niyamsutra gate`.

Report: before/after (size, duplication, complexity), tests unchanged or added, risks.
