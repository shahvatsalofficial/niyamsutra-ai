---
description: Constitution - security and secure-coding practices
---
# Constitution: security (1A)

## Secure coding
- Treat all input as hostile: validate type, length, range and format at the boundary; encode on output.
- Prevent injection: parameterised queries, no `eval`/shell string building, safe templating, escape HTML.
- Authentication and authorisation are checked on the server for every request. Deny by default; least privilege.
- Passwords: hashed with a slow salted algorithm (argon2/bcrypt/scrypt). Never roll your own crypto; use vetted libraries. TLS everywhere.
- Sessions/tokens: short-lived, httpOnly + secure cookies or properly stored tokens; rotate on privilege change.
- CSRF, SSRF, path traversal, open redirect, insecure deserialisation, mass assignment: check each for the change you make.
- File uploads: size and type limits, random names, outside web root, scanned if possible.

## Secrets and data
- No secrets in code, config, tests, logs, prompts, screenshots or commit history. Use environment variables or a secret manager.
- A leaked secret is rotated first, then removed from history.
- Personal data: collect the minimum, protect at rest and in transit, honour retention and deletion rules.

## Dependencies and supply chain
- Pin versions, commit the lockfile, review new packages. Fix high/critical vulnerabilities before merge.
- CI runs secret scan, dependency scan, SAST and licence checks; none may be bypassed or silenced without a ticket.

## Security tests
- Add tests for auth failures, forbidden access, malformed input and injection attempts on every change touching these areas.
