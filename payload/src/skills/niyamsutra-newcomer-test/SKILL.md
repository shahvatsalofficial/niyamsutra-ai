---
name: niyamsutra-newcomer-test
description: Review a developer product (API, CLI, SDK, library) by actually using it from zero - time to first success, every error you hit, docs that lied. Measures and reports; fixes docs and messages only when asked.
---
# Developer experience review (live)

1. Pick the persona (first-time user) and the goal ("make the first call", "install and run hello world"). Start the clock.
2. Follow ONLY the public docs, in a scratch copy or fresh folder. Write down each step, the time it took, and every point where you had to guess, search or ask.
3. Trigger the errors a newcomer will hit (missing key, wrong version, bad input, no network). For each: was the message clear, did it name the fix, did the docs mention it?
4. Check: install steps count, defaults, naming consistency, examples that run as copied, versioning and upgrade notes, accessibility of the docs themselves.
5. `artifact new --type plan-review --title "DevEx review: <product>"` with: time to first success, the numbered friction list ranked by cost, rewritten error messages, doc fixes.
6. State what you could not test (platforms, versions). Do not change product code or docs unless the person asks.
