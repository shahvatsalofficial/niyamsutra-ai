---
name: niyamsutra-hitl
description: Request and record named-human approval of agent-generated artifacts and code (3A, 3B). The agent never approves its own work.
---
# Human-in-the-loop approval

1. Finish: artifacts linted, gate green, findings dispositioned.
2. Give the human a short brief: what changed, files, tests added, risks, what you did not verify, and the diff command.
3. Ask them to review and run, themselves (you NEVER run approve, in any tool; Claude Code blocks it, other tools rely on this rule):
   - `node .niyamsutra/scripts/niyamsutra.mjs approve artifact --file <f> --reviewer "First Last"`
   - `node .niyamsutra/scripts/niyamsutra.mjs approve code --reviewer "First Last"`
   (use `--reject --note "..."` to send it back).
4. Do not run approve commands with a made-up or AI name; the tool refuses AI-like names and the gate checks it.
5. Approval is tied to the HEAD commit. Any new agent commit makes it stale: ask again.
6. The approvals ledger (`.niyamsutra/data/`) is committed by the human, without an AI trailer.
