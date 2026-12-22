---
name: niyamsutra-plan-devex-review
description: Review the developer experience of an API, CLI, SDK or library plan - time to first success, error messages, docs, defaults, upgrade path. Writes a plan-review artifact.
---
# Plan review: developer experience

1. Name the developer persona (first-time user, integrator, maintainer). Write their goal in one line.
2. Walk the path from "I heard of it" to "it worked": install, configure, first call/command, first useful result. Count the steps and estimate the minutes. Target: first success in under 10 minutes.
3. Check: sensible defaults, one obvious way to do the common thing, errors that say what happened, why, and the exact fix, copy-pasteable examples that really run, versioning and deprecation policy, upgrade path, behaviour when used wrongly.
4. If the product has a CLI or API, list every error a newcomer will hit and rewrite the message.
5. `artifact new --type plan-review --title "DevEx review: <plan>"` with findings by severity and a verdict.
6. Verify claims by running the examples when you can; say which you ran and which you did not.
