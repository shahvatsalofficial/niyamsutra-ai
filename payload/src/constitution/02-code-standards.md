---
description: Constitution - coding standards, naming, error handling, logging, documentation
---
# Constitution: code standards (1A)

## Coding standards and naming conventions
- Follow the language's formatter and linter configured in the repo; the formatter wins every style argument.
- Names say intent: `calculateInvoiceTotal`, not `doIt`. Booleans read as questions (`isActive`, `hasAccess`).
- Types: PascalCase. Functions/variables: camelCase (or the language idiom). Constants: UPPER_SNAKE. Files: match existing folder style.
- No magic numbers or strings; no commented-out code; no TODO without a ticket id (`TODO(ABC-12)`).
- Functions do one thing, have few parameters (max 4), and return early on invalid input.

## Error handling and logging conventions
- Never swallow errors. Catch only where you can handle or add context; otherwise let it propagate.
- Throw/return typed errors with a stable code. User-facing messages are safe; technical detail goes to logs.
- Structured logs (JSON or key=value) with level, timestamp, traceId. Levels: ERROR = action needed, WARN = degraded, INFO = business event, DEBUG = dev only.
- Never log secrets, tokens, passwords, full card numbers or personal data. Mask identifiers.
- Every external call logs duration and outcome. Every caught error logs once, at the boundary.

## Documentation standards
- Public functions, modules and endpoints have a doc comment: purpose, params, returns, errors. Comments explain why, not what.
- Update README, API docs, ADRs and CHANGELOG in the same PR as the behaviour change.
- Docs are Markdown in the repo, written for the next developer who has never seen this code.
