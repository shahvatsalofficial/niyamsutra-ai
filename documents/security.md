# Security policy

## Report a vulnerability
Please report privately: on the repository page open **Security** then **Report a vulnerability** (GitHub private vulnerability reporting: https://github.com/shahvatsalofficial/niyamsutra-ai/security/advisories/new). Do not open a public issue and do not post details anywhere public until a fix is released. Include the kit version (`node .niyamsutra/scripts/niyamsutra.mjs version`), your system, the exact steps and what an attacker gains.

You will get an answer as soon as a maintainer can read it. This is a small project: there is no paid response-time promise.

## What counts
- A way for an AI agent or a web page to run something a person was meant to approve (a human-only command, the guard, freeze, approvals, `browse`).
- A way to write outside the project, or into hooks, kit scripts, evidence or settings.
- A secret or personal-data leak through reports, memory, the egress log, `brain`, `redact` or `second-opinion`.
- Path traversal, command or argument injection in any command, the installer or the upgrade path.
- A way to make the gate or CI pass when it should fail.

## What is known and documented (not a vulnerability)
- The guard is a seat belt for the machine, not a sandbox: a determined command can be disguised in a script. Git hooks, CI and approvals are the real controls.
- `browse` keeps a signed-in profile in `.git/niyamsutra`; protect that folder like a password store. `eval` refusal of cookies and storage is a heuristic.
- `upgrade` runs the installer and migrations of the kit folder you point it at: use a kit you trust.
- The egress log shows what the kit sent, it does not stop a person with write access.
- The kit has not been run against a live GitHub Enterprise or GitLab instance; see the review report for the full list.

## How the repository is checked

Every pull request scans the git history for keys. Binary files are not scanned. Maintainer steps: [maintaining](https://github.com/shahvatsalofficial/niyamsutra-ai/blob/main/documents/maintaining.md).

## Supported versions
The newest minor version receives fixes. The kit has had AI-assisted review rounds (not a third-party audit); they are listed in the audit report.
