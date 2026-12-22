---
name: niyamsutra-integration
description: Build third-party and API integrations behind a contract - timeouts, retries, idempotency, error mapping, contract tests, no secrets in code (3B).
---
# Third-party and API integrations

1. Contract first: create/update the `api-contract` artifact (endpoints, schemas, errors, auth, rate limits, versioning) and get it approved before code.
2. Put the integration behind one adapter/client class in the data/integration layer; the rest of the code never calls the vendor directly.
3. Reliability: connect/read timeouts, retry with backoff and jitter on idempotent calls only, idempotency keys on writes, circuit breaker or fallback where the vendor is flaky, rate-limit handling.
4. Errors: map vendor errors to the project's stable error shape; never leak vendor messages or secrets to users; log duration, status and correlation id (no payloads with personal data).
5. Secrets: API keys/tokens from environment or secret manager by name; add the variable name to `.env.example` (never a real value).
6. Tests in the same PR: contract tests against recorded/mock responses (success, 4xx, 5xx, timeout, malformed body, rate limit); an opt-in live/sandbox smoke test that is not run in CI by default.
7. Document: README section (what it does, config names, failure modes, how to test with the sandbox). Run `niyamsutra gate`; ask the human to approve (`niyamsutra-hitl`).
