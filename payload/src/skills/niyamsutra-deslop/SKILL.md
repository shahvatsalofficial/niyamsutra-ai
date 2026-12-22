---
name: niyamsutra-deslop
description: Find duplicated, dead or over-complicated code and recommend at most three safe clean-ups by value. Recommendations only; no edits until a person picks one.
---
# Deslop

1. Scan for: near-identical blocks in several places, helpers used once, unused exports and files, wrappers that only forward, config options nobody sets, deep nesting, and comments that repeat the code.
2. Prove each candidate: search all callers (also tests, scripts, docs, config). Say how many places use it.
3. Recommend AT MOST three, ordered by (lines removed x safety). For each: what to remove or merge, where, the risk, and the test that proves nothing changed.
4. Do not touch public APIs, generated files or anything with a single caller you cannot see.
5. Wait for a person to pick. Then refactor with `niyamsutra-refactor` in a small PR, tests green before and after.
