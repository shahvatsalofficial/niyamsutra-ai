---
name: niyamsutra-deploy-config
description: One-time setup of how this project is released - platform, exact deploy command, health URL, rollback, who approves. Writes the deploy-plan artifact and the deploy settings.
---
# Deploy configuration

1. Find out, from the repo first (CI files, Dockerfile, Terraform, `vercel.json`, `fly.toml`, Procfile, k8s manifests, scripts) and then from the person: where it runs, how a release is made, how to check it is healthy, how to roll back, who approves, who is on call.
2. Never put credentials in files. Name the secret (for example `FLY_API_TOKEN`) and where it is stored.
3. `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type deploy-plan --title "Deploy plan"` and fill every section with commands that were actually run or are copied from the project's own docs; mark anything you have not run as "not run".
4. Save the non-secret settings: `niyamsutra config set deploy.healthUrl https://...` and `niyamsutra config set deploy.command "<command>"`.
5. A person approves the plan. Until then no agent deploys.

## Also

Before anyone approves, run `deploy check`. It lists what is still open (command, secret in the command, https health URL, rollback, approver, `<FILL>` left in the plan, CI file). Fix every FAIL line first.
