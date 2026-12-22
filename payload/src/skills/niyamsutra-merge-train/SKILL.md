---
name: niyamsutra-merge-train
description: Merge several approved pull requests safely one after another - each brought up to date with the new main and re-checked by the gatekeeper - and stop at the first failure. The person runs the real merge.
---
# Merge train

1. For each PR that should go: confirm the gate passed and a named person approved (`niyamsutra approve code`); then `node .niyamsutra/scripts/niyamsutra.mjs queue add <PR>`.
2. `queue list` shows the order. Put risky or foundational PRs first, small independent ones after.
3. `queue run` (no `--yes`) is a dry run: it shows whether each PR passes the gatekeeper right now.
4. Tell the person: the merge itself is theirs. They run `queue run --yes` (agents are refused). It merges the first PR, updates the next one's branch, waits for its checks, merges it, and so on; it stops at the first PR that fails and leaves the rest queued.
5. If it stops: read why, fix that PR (not the rules), `queue run` again. `queue remove <PR>` takes one out.
6. Needs the `gh` CLI logged in. On platforms with a native merge queue, use that and keep this for GitHub Free.
