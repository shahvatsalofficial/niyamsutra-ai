---
name: niyamsutra-critique-engineering
description: Review a plan like an engineering manager - architecture, data flow, failure modes, security, tests, rollout. Writes a plan-review artifact. Use before coding any non-trivial change.
---
# Plan review: engineering

1. Read the spec/design and the code areas it will change. Read `.niyamsutra/src/constitution/01-architecture.md` and `03-security.md`.
2. Draw the data flow as a small Mermaid diagram (components, who calls whom, where data is stored).
3. For each step ask: what if it is slow, fails, runs twice, runs concurrently, gets bad input, or the other side is down? List the failure modes and the intended behaviour.
4. Check: data model and migrations (reversible? zero-downtime?), authn/authz, secrets, input validation, limits, observability (what will we see when it breaks), dependencies and licences.
5. Test plan: unit, integration, contract, negative, performance if relevant. Name the hard-to-test parts.
6. Rollout: feature flag, order of deploys, rollback that does not lose data.
7. `artifact new --type plan-review --title "Eng review: <plan>"`; list findings by severity, with the file or step each refers to. End with a verdict: GO, GO WITH CHANGES, or NO GO, and why.
8. `niyamsutra decision add` for each architecture choice that someone will ask about later.
