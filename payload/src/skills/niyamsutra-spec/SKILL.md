---
name: niyamsutra-spec
description: Turn a vague request into an executable spec - behaviour, acceptance criteria, edge cases, test plan, rollout. Produces a spec artifact a developer or agent can build from without guessing.
---
# Spec

1. Read the request, the design-doc (if any) and the code it touches. List what is unknown.
2. Ask the person only what the code cannot tell you. One batch of numbered questions, each with your proposed default, so "yes to all" works.
3. `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type spec --title "<feature>"` and fill:
   - Behaviour in rules a tester can check ("when X, then Y"), not prose.
   - Acceptance criteria numbered AC-1.. (each testable).
   - Out of scope, so nobody builds it by accident.
   - Edge cases and failure paths: empty, huge, duplicate, concurrent, unauthorised, upstream down.
   - Test plan: which AC is covered by which kind of test.
   - Rollout and rollback in plain steps.
4. Check there is no AC without a test and no test without an AC. Run `artifact lint`.
5. Stop for a person to approve the spec. Then `niyamsutra-codegen`, one task at a time.
6. Never put secrets, real customer data or credentials in a spec.

## Prove the criteria are tested
Number the acceptance criteria (`AC-1`, `AC-2` ...). Put the number and the spec id in each test name or a comment next to it: `it('AC-2 rejects an empty cart')  // SPEC-14`. Then `node .niyamsutra/scripts/niyamsutra.mjs trace <spec file or id>` lists every criterion as COVERED or MISSING and exits 1 on a gap. It checks that a test names the criterion, not that the test is good: read the tests too.
