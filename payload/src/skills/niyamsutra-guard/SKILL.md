---
name: niyamsutra-guard
description: Start-of-task safety check for risky work - production data, migrations, infrastructure, release. Turns on careful and a freeze, lists what must not be touched.
---
# Guard (careful + freeze)

1. Name the risk in one line (for example "database migration on the orders table").
2. `node .niyamsutra/scripts/niyamsutra.mjs guard on <folder>`: careful on, edits limited to the folder.
3. Write the plan: steps, the check after each step, and the rollback. Show it to the person before any command that changes data or infrastructure.
4. Take a backup or snapshot first when data can be lost, and say where it is.
5. Prefer read-only commands to look first. Run destructive ones one at a time; wait for the result.
6. When done, tell the person the guard is still on; they lift it: `guard unfreeze`.
