---
description: Constitution - architecture, structure, approved tech, API contracts, data access, performance
---
# Constitution: architecture and design (1A)

## Architecture and design patterns
- Keep layers one-directional: presentation -> application/service -> domain -> data access. No upward imports.
- Business rules live in the domain/service layer, never in controllers, UI components or SQL.
- Prefer composition over inheritance; inject dependencies; no hidden globals or singletons with state.
- Add a pattern only when a real second use exists. Record non-trivial decisions as an ADR.

## Project and folder structure
- Follow the folder map in `00-project-context.md`. New code goes where similar code already lives.
- One module = one responsibility. Files over ~400 lines or functions over ~50 lines get split.
- No circular dependencies. Shared code lives in an explicit `shared/` or `common/` module.

## Approved technology, framework and library choices
- Use only the stack in `00-project-context.md`. Check licences (no GPL/AGPL in shipped code) and maintenance (release in the last 12 months).
- Do not add a dependency for a few lines of code. New dependency = PR note explaining why, version pinned.

## API and integration contracts
- Contract first: write or update the OpenAPI/schema/proto (`api-contract` artifact) before the implementation.
- Never break a published contract. Additive changes only; breaking changes need a version bump and a migration note.
- Validate every input at the boundary; return a stable error shape `{code, message, details?, traceId}`.
- Integrations: timeouts, retries with backoff and jitter, idempotency keys on writes, circuit-breaker for flaky partners.

## Database and data-access conventions
- All schema changes go through versioned migrations that are reversible or explicitly marked irreversible.
- Access data through the repository/data layer only. Parameterised queries always; no string-built SQL.
- Every foreign key and frequent filter column is indexed. No N+1 queries (batch or join).
- Migrations ship with tests and a rollback note. Never edit an applied migration.

## Performance guidelines
- State a budget for new endpoints/screens (for example p95 < 300 ms, bundle growth < 5%).
- Measure before optimising. Paginate every list. Cache only with an explicit invalidation rule.
- Performance-sensitive changes include a perf test or benchmark in the same PR.
