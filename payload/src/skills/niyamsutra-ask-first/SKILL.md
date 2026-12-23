---
name: niyamsutra-ask-first
description: Explain and use the destructive-command guard - what it blocks, what it asks about, how to turn it on, and why. Use when working near production, data, infrastructure or git history.
---
# Ask first

`node .niyamsutra/scripts/niyamsutra.mjs guard status` shows the guard.

- **Never allowed** (blocked): recursive delete of `/`, `~`, a drive or parent folder, disk formatting, `DROP DATABASE`, fork bombs.
- **Asks first** (careful on, the default): other recursive deletes, `git reset --hard`, `git clean`, discarding changes, `git branch -D`, stash drop, remote branch delete, `DROP TABLE`/`TRUNCATE`/`DELETE` without WHERE, `kubectl delete`, `terraform destroy`, docker prune, cloud delete, `npm publish`, repo delete.
- Cleaning `node_modules`, `dist`, `build`, `coverage`, caches is allowed.

Your rules:
1. Before a command like these, say what it will do and what it cannot undo. Prefer a safer way (`git stash`, a backup, `--dry-run`, a WHERE).
2. When the tool asks the person, wait for their answer. Never rephrase the command to slip past the check.
3. `guard careful off` is a person's decision. You never run it.
4. Enforced in Claude Code by hooks; in other tools this is a rule you follow, and CI is the real control.
