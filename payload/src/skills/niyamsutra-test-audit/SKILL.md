---
name: niyamsutra-test-audit
description: Find tests that cost more than they protect - duplicates, tests of mocks, sleeps, snapshot churn, never-failing tests. Report only; nothing is deleted without a person's yes.
---
# Test audit (value bar)

A test earns its place if a real regression would turn it red and a person would care.

1. List the test files. For each group look for: duplicates of another test, assertions on mocks only, `sleep`/fixed waits, huge snapshots that are updated blindly, tests with no assertion, tests that pass with the code deleted, tests of private details that break on every refactor, order-dependent tests.
2. Check one sample for real: temporarily break the code under test (in a scratch copy or by reasoning) and see whether the test would fail.
3. Also list what is NOT tested: public behaviour, error paths and money/security-critical paths with no test.
4. Report as a table: test, problem, proposed action (delete / merge / rewrite / keep), risk. Add a "missing tests" list ranked by risk.
5. Delete or rewrite NOTHING until a person approves the list. Record agreed rules with `niyamsutra decision add`.
