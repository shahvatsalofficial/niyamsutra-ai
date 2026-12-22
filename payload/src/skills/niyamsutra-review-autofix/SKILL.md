---
name: niyamsutra-review-autofix
description: Fix the MECHANICAL findings of a review (formatting, unused code, typos, missing null checks that tests prove, obvious lint) in separate small commits with tests green; leave design and behaviour changes to a person.
---
# Review auto-fix

1. Take the open findings (`niyamsutra review list`). Split them: **mechanical** (formatting, unused imports and variables, dead code with no callers, typos, missing await, obvious off-by-one with a failing test) versus **judgement** (behaviour, design, naming debates, anything touching security or money).
2. For each mechanical finding: write or find the test that fails or covers it, make the smallest fix, run the project's tests and linter, commit alone (`fix(scope): ...`), then `niyamsutra review resolve <id> --commit <sha>`.
3. Never: change public behaviour, weaken or delete a test, silence a linter, touch generated files, fix more than the finding says. Stop after 3 failed attempts on one finding.
4. Leave judgement findings open and list them for the person with your suggestion. You never reject or defer a finding.
5. Finish: `niyamsutra gate`, then a short table: finding, action, commit.
