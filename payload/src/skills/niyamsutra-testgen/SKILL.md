---
name: niyamsutra-testgen
description: Generate tests - unit, negative/edge, integration, contract, component, regression, e2e, perf, security - plus fixtures, mapped to acceptance criteria.
---
# Test generation

1. List acceptance criteria and the changed code paths. Build a small matrix: criterion -> test level -> test name.
2. Use the repo's test framework and conventions; copy the nearest existing test file's style.
3. For each unit of logic: happy path, boundary, empty/null, invalid, error path, duplicate/concurrent where relevant.
4. Add integration/contract tests for DB, API and external calls; component tests for UI states (loading, empty, error); one e2e only for a critical journey; perf/security tests where the constitution asks.
5. Fixtures: small, deterministic builders. No real network, clock or random without control.
6. Names describe behaviour. Assertions check outcomes, not implementation details. Every test must be able to fail: briefly break the code (or reason) to confirm.
7. Run the suite and coverage; report numbers.

Output: test files, the matrix, gaps you could not cover and why.
