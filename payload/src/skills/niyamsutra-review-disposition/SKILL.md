---
name: niyamsutra-review-disposition
description: Close every AI review finding as resolved, rejected with reason, or deferred with ticket - never silently dismissed (2C).
---
# Review disposition

1. `node .niyamsutra/scripts/niyamsutra.mjs review list --open`
2. For each finding decide:
   - **Resolve** (you may run it): fix it, add a test if it was a defect, then `review resolve <id> --commit <sha of the fix>` (or `--note "what you changed"`, 10+ characters). The commit must exist.
   - **Reject** (HUMAN decision): propose a real technical reason (false positive, intended behaviour, already covered) and ask the human to run `review reject <id> --reason "..."` (15+ characters, 3+ words).
   - **Defer** (HUMAN decision): valid but out of scope. Create a ticket first (`artifact new --type task`), then ask the human to run `review defer <id> --ticket KEY-9 --reason "..."`.
3. Security and critical findings cannot be deferred without the human saying so explicitly.
4. Re-run `gate`; the 2C check passes only with zero open findings.
5. Show the human the table of dispositions for confirmation. Reject and defer are theirs to run.
