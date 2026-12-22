---
name: niyamsutra-learn
description: Keep what was learned - patterns, pitfalls, preferences - so the next session starts smarter. Search before a task, add after it. Secrets are refused.
---
# Learn

Before a task: `node .niyamsutra/scripts/niyamsutra.mjs learn search <words from the task>` and read the hits.

After a task, add only things a future reader cannot see in the code:
- `learn add --type pitfall --text "migrations on table orders need the lock timeout set, or deploy hangs" --files db/migrations`
- `learn add --type pattern --text "all new endpoints go through src/api/handler.ts so auth is applied"`
- `learn add --type preference --text "this team wants small PRs, one concern each"`

Rules: one fact per entry, concrete, with the file or command. No secrets or personal data (they are refused). No guesses: if you are not sure, say "unverified" in the text.
Housekeeping: `learn list`, `learn prune --dup --yes`, `learn export --out docs/learnings.md`.
