---
name: niyamsutra-modernize
description: Triage a stale pull request - MODERNIZE (rebase and continue), REWORK (idea good, approach outdated) or CLOSE - with reasons. Recommends only; a person closes or merges. Run only when asked.
manual: true
---
# Modernize a stale PR

1. Read the PR: description, age, author's last activity, the diff and the review comments. Compare with the current base branch (`git log base..pr`, `git diff base...pr`).
2. Decide with evidence: **MODERNIZE** (still wanted, conflicts are mechanical), **REWORK** (goal still valid, code now conflicts with a newer design), **CLOSE** (done elsewhere, no longer wanted, or unsafe).
3. For MODERNIZE: rebase on a new branch, keep the author's commits and add them as co-author, run `niyamsutra-verify`, and open a new PR linking the old one.
4. For REWORK: list what to keep (tests, ideas) and what to drop.
5. Never close, merge or comment as a person. Give the person the recommendation and a drafted, kind message for the author.
