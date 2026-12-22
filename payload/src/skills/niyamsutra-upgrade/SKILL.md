---
name: niyamsutra-upgrade
description: Upgrade the NiyamSutra kit in a project to a newer version - check first, keep the team's edits, run migrations, verify - on the stable channel (newest release tag) or main. A person runs the real upgrade.
---
# Upgrade the kit

1. Know where you are: `node .niyamsutra/scripts/niyamsutra.mjs version` and `niyamsutra doctor`.
2. Check without changing anything: `niyamsutra upgrade --kit <new kit folder> --check`, or `niyamsutra upgrade --git <url> --channel stable --check --yes` (downloads; needs the person's yes in chat first; the real `upgrade --yes` is refused in an AI agent shell; an egress receipt is written). `stable` = the newest `vX.Y.Z` tag; `main` = every merge.
3. Read the changelog between the versions and the migrations listed. Warn the person: the upgrade RUNS the new kit's installer and migrations on this machine; use a kit they trust.
4. The person runs `niyamsutra upgrade ... --yes` (agents are refused). Your edited files are kept; new defaults land beside them as `*.kit-new`: review each.
5. Verify: `niyamsutra gen --check`, `niyamsutra doctor`, `niyamsutra gate`, `niyamsutra maturity`. Commit the upgrade on its own branch with a clear message.
6. Roll back with git if something is wrong; report the problem with `niyamsutra feedback add`.
