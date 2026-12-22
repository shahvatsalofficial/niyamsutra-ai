---
name: niyamsutra-land-and-deploy
description: After a person approved the PR - merge through the gatekeeper, wait for CI, deploy using the deploy plan, verify health and watch with a canary. Run only when the person types it.
manual: true
---
# Land and deploy

Preconditions (check, do not assume): PR approved by a named human, gate PASSED, CI green, a `deploy-plan` artifact exists (else run `niyamsutra-setup-deploy` first).

1. Show the person the summary: PR, version (`niyamsutra release plan`), deploy target, rollback. Ask for an explicit "go".
2. Merge with the gatekeeper: `node .niyamsutra/scripts/niyamsutra.mjs merge <PR>` (dry run), then with `--yes`. Never `--admin`, never force.
3. Wait for CI on the base branch. If red: stop, report, do not deploy.
4. Deploy exactly as the deploy plan says. Do not improvise commands against production.
5. Health: run the plan's health checks, then `niyamsutra canary --url <url> --minutes 5` (`--yes` only after the person says yes to probing that URL).
6. If anything fails: run the rollback steps from the plan and tell the person immediately. Log what happened with `niyamsutra decision add`.
7. Record the outcome in a `canary-report` artifact. Stamping the version (`release stamp`) stays a person's action.
