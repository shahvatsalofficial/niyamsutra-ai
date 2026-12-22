---
name: niyamsutra-decision
description: Record a decision and why - architecture, scope, library, trade-off - so nobody re-argues it later. Append-only and committed. Use whenever a choice between real options is made.
---
# Decision log

Write a decision when: you pick between real options, you reject an obvious approach, you accept a risk, or a person gives a rule.

`node .niyamsutra/scripts/niyamsutra.mjs decision add --title "Use SQLite for the cache" --why "no server to run, fits the 50 MB limit, we can swap later" --tags storage,cache`

- The **why** is the point: constraints, options rejected, what would change the decision. 10+ characters is the minimum; aim for two sentences.
- To change a decision, add a new one with `--supersedes D-XXXX`. The old one stays visible as superseded.
- `decision list` (active), `decision list --all`, `decision show D-XXXX`.
- Secrets are refused. A person can `decision redact` a leaked entry.
- Read `decision list` before proposing a design: do not re-open a settled choice without new facts.
