---
name: niyamsutra-ship
description: Take a finished branch to an open pull request - sync with the base, run the gate, write the release fragment, fill the PR template - then stop. Never merges. Run only when the person types it.
manual: true
---
# Ship

Run only when the person asks to ship. Stop at the first problem.

1. `git fetch`, then merge or rebase the base branch (ask which the team uses). Resolve conflicts by reading both sides; never take one side blindly.
2. `niyamsutra gate` must be PASSED on the merged result. Fix with `niyamsutra-verify`. No `--no-verify`.
3. `niyamsutra release fragment` if the change is user-visible (see `niyamsutra-release`).
4. Check docs match behaviour: README, API docs, config reference, changelog fragment.
5. `niyamsutra report` and commit `.niyamsutra/reports` (the push guard needs a fresh report).
6. Push the branch and open the PR with the template filled: what/why, ticket, tests, AI involvement, findings table, what you did NOT verify.
7. STOP. Do not merge, do not approve, do not deploy. Tell the person which human steps remain: review, `niyamsutra approve`, merge (`niyamsutra-land-and-deploy`).
