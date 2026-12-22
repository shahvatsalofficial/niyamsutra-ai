---
name: niyamsutra-pr-ready
description: Make a branch ready for pull request - run the full gate, fix failures, and fill the PR template. Use before every push or PR.
---
# PR ready (2A, 2B)

1. `node .niyamsutra/scripts/niyamsutra.mjs gate` - read every FAIL and WARN.
2. Fix causes, not symptoms. Tests missing -> add them (`niyamsutra-testgen`). PR too big -> split. Secret found -> remove, rotate, tell the human. Lint/format -> run the project fixer.
3. Never: `--no-verify`, lowering thresholds, deleting tests, disabling scanners, `.skip` tests.
4. Re-run until PASSED. Run `niyamsutra report` for the HTML evidence.
5. Fill `.github/pull_request_template.md`: ticket, what/why, tests added, AI involvement, approver, findings table.
6. Tell the human exactly what is left: review disposition, approval, anything unverified.
