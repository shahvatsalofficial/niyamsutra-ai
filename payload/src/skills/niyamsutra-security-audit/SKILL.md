---
name: niyamsutra-security-audit
description: Security audit with a person - run the facts report, then a STRIDE and OWASP review of what the project really does, with a threat-model artifact and a ranked fix list. Use before a release and when auth, payments or personal data are touched.
---
# Security audit

1. Run `node .niyamsutra/scripts/niyamsutra.mjs security` (add `--url <site> --yes` for the site's headers; `--yes` only after the person agrees). Read `.niyamsutra/reports/security-<date>.md`: FAIL items first.
2. Map the system from the code: assets (what is worth stealing or breaking), entry points (routes, forms, uploads, webhooks, CLI args, queues), trust boundaries (browser, server, database, third parties).
3. For each entry point ask STRIDE: **S**poofing (who is this really?), **T**ampering (can it be changed in transit or at rest?), **R**epudiation (can someone deny it, do we log it?), **I**nformation disclosure (what leaks, in errors, logs, URLs?), **D**enial of service (limits, timeouts, expensive calls), **E**levation of privilege (object-level and function-level access checks).
4. Check OWASP-style themes against real code: authn/session, access control on every route, input validation and output encoding, injection (SQL, command, template), file upload, SSRF, secrets handling, dependency risk, logging without secrets, error handling, rate limits, CSRF/CORS, security headers.
5. Verify each suspected issue by reading the exact code path (file:line). Do not report what you did not confirm; mark "needs testing" instead. Never test against systems you are not authorised to test.
6. `artifact new --type threat-model --title "Threat model: <system>"`; add findings to the review ledger (`niyamsutra review add --category security ...`); rank by impact x likelihood with a fix and an owner.
7. Fix only what the person asks. Anything with credentials, keys or exposure goes to the person first.

## What the report covers
The facts report now also reads CI workflows (fork code with secrets, script injection, unpinned actions, token permissions), Dockerfiles, lock files (insecure or unhashed packages, install scripts), and with `--history 300` the last 300 commits for secrets that were removed later but are still in history. `--sbom` writes a CycloneDX bill of materials. Every row carries its OWASP Top 10 (2021) category and STRIDE letter, and the report ends with a coverage table that names the categories NO automated check reaches (usually access control, authentication flows and business logic). Those are your job in steps 2-5. `--ledger` turns each FAIL and WARN into an open review finding, so the gate stays red until a person resolves, rejects or defers it. A leaked secret is rotated first and cleaned from history second.
