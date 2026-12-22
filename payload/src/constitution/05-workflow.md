---
description: Constitution - branching, commits, pull requests, code review, CI gate, human approval
---
# Constitution: workflow (1A, 2B, 2C, 3A, 3B)

## Branching
- `main` is protected: PRs only, required reviewers, required status checks, no force-push.
- Branch name: `type/KEY-123-short-description` with type in feature, bugfix, hotfix, chore, docs, refactor, test, release.

## Commits
- Conventional Commits: `type(scope): summary` (types: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert). Summary in imperative mood, max 100 chars.
- Agent-authored commits carry a trailer: `Co-Authored-By: <tool>` or `AI-Assisted: yes`.
- One logical change per commit. Never commit generated secrets, build output or large binaries.

## Pull requests
- One ticket, one concern. Limit: 400 changed lines and 25 files (lockfiles and generated files excluded). Split bigger work.
- Description uses the PR template: what/why, ticket, tests added, AI involvement, named human approver, review-findings table.
- CI must be green. No `--no-verify`, no skipped tests, no lowered thresholds, no silenced scanners.

## Code review
- Every PR gets a human reviewer (CODEOWNERS) plus an AI review (`niyamsutra-review`).
- Review for: correctness, design fit, security, performance, error handling, tests, duplication/dead code, dependencies/licence, docs.
- Every AI finding is closed as **resolved**, **rejected (reason written)** or **deferred (ticket id)**. Silent dismissal is forbidden.

## Human in the loop
- Agents draft artifacts and code; a named human approves both (`niyamsutra approve artifact|code`). The approval is tied to the commit and goes stale if agent commits are added after it.
- The approver reads the diff and the tests; "looks fine" without reading is a policy breach.

## After merge
- Reverts, hotfixes, QA/UAT/production escapes, rework tickets, regressions, security findings and client reports are logged against the change (`niyamsutra quality`). The weekly CI report publishes the rates.

## Memory, guard and outside services (1.6)
- Decisions and learnings are committed evidence of reasoning: `niyamsutra decision add`, `niyamsutra learn add`. They never contain secrets or personal data.
- Destructive commands are checked by the guard (`niyamsutra guard`): some are never allowed, others ask first. Focused work may be frozen to one folder; only a person lifts a freeze.
- Anything sent off the machine (outside review, remote probe, download) needs an explicit yes from a person and leaves an egress receipt.
- Release notes are written per branch as fragments in `changelog.d/`; a person stamps the version at merge.
- Agents act under a bot identity or draft for a person; they never post, email or message as a human.
