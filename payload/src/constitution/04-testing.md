---
description: Constitution - testing standards and test-with-implementation discipline
---
# Constitution: testing standards (1A, 2A)

## The rule
Tests ship in the **same pull request** as the implementation. "Tests in a later ticket" is not allowed. The gate fails a PR that changes source files with no test file.

## What to write (as the change requires)
| Kind | When |
|---|---|
| Unit | Every new/changed function with logic |
| Negative and edge cases | Always: empty, null, boundary, invalid, too large, duplicate, concurrent |
| Integration | Code touching DB, queue, filesystem, other services |
| API / contract | Any endpoint or consumed API; assert status, schema, errors |
| Component | UI components: render, interaction, states (loading/empty/error) |
| Regression | Every bug fix starts with a failing test that reproduces it |
| End-to-end | Critical user journeys only (keep few, stable) |
| Performance | Where a budget exists (see architecture) |
| Security | Auth, input handling, secrets (see security) |
| Test data and fixtures | Small, deterministic, builders/factories; no production data |

## Standards
- Test names state behaviour: `rejects_expired_token`, `shows empty state when no orders`.
- Arrange-Act-Assert; one reason to fail per test; no logic in tests; no sleeping - wait on conditions.
- Tests are deterministic and independent. No shared mutable state, no real network, no wall-clock dependence.
- Mock at the boundary only; never mock the unit under test.
- Coverage threshold (default 80% lines) is a floor, not a goal. New code should be covered by tests that assert behaviour.
- A flaky test is a bug: fix or quarantine with a ticket the same day.
