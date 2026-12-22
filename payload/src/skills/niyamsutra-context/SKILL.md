---
name: niyamsutra-context
description: Save where you stopped (branch, changes, next step) and restore it in a fresh chat, so a long task survives a context reset. Use before ending a session or when context is nearly full.
---
# Context save / restore

Save: `node .niyamsutra/scripts/niyamsutra.mjs context save --note "<what is done, what is next, what is risky, which command to run first>"`.
Write the note so a stranger can continue: the goal, the decisions already taken (also `niyamsutra decision add`), the next three steps, and what you did NOT verify.

Restore (new chat, first message): `node .niyamsutra/scripts/niyamsutra.mjs context restore`, then read the files it names, then `git status` to confirm it is still true. If the branch differs, say so and ask.

`context list` shows saved notes; `context clear <name>` removes one. Notes are per clone and never committed, so do not put anything there the team needs: use `decision` and `learn` for that.

## Also

Before you resume, run `context diff <name>`: it lists the commits and files that changed since the save, next to the note you wrote then.
