# Security and privacy

## Privacy in one line

The kit collects nothing: no telemetry, no analytics, no account, no update check.

## When data leaves your machine

| Action | Destination | Consent |
|---|---|---|
| `artifact push` | Your Jira or Redmine | `--yes` |
| CI gate reading reviews | Your repository's GitHub API | CI configuration |
| `second-opinion` | The AI command-line tool you name | `--yes` |
| `canary`, `benchmark`, `security --url`, `linkcheck`, `browse` | The URL you give | `--yes` for remote addresses |
| `upgrade --git` | The git server you give | `--yes` |
| Opening a generated HTML document that has diagrams | A public CDN for the Mermaid library | Opening the file |

Commands that send data record a receipt in a hash-chained log: `egress list`, `egress verify`.

## Protections in the kit

| Threat | Protection | Limit |
|---|---|---|
| Secret committed | Pattern scan at commit and in the gate; history scan in `security` | Patterns miss unusual formats; also run a dedicated scanner |
| Destructive command | `guard` asks, some are never allowed; push hook blocks force push in Claude Code | Cannot see inside scripts |
| Agent approving itself | Human-only commands refuse in agent shells | Environment detection, not identity |
| Pull request weakening its own gate | CI uses base branch scripts | Platform admins can override |
| History rewritten | Append-only ledger check | Strongest with branch protection |

## Your responsibilities

- Turn on branch protection and required reviews.
- Keep tokens in environment variables or your CI's secret store.
- Read reports before sharing them: they can contain names, addresses from git history and paths.
- Treat `.git/niyamsutra` as sensitive if you used `browse login`.

## Security of the package itself

- Zero runtime and development dependencies.
- Source is public and readable; the npm package is the same files.
- CI runs the tests, CodeQL and OpenSSF Scorecard.
- Report a vulnerability privately through GitHub security advisories. See `SECURITY.md`.

## Static analysis findings at 0.1.0

CodeQL runs on every push and reports alerts that are still open. They were read by an AI assistant, not by a security specialist:

| Alert group | Why it is judged not exploitable here |
|---|---|
| File system race | A local command line tool reading files of the same user who runs it; no privilege boundary |
| Missing regular expression anchor | The patterns classify text for reports or reserved names; none grants access to a host or path |
| Clear-text logging | Error messages and the reviewer name the person typed |
| File data sent over HTTP, HTTP data written to file | The documented tracker push, pull request review read and local browser protocol |
| Incomplete sanitisation, code construction | Values are limited by the pattern that captured them, or passed with JSON.stringify |
| Unused variables | Tidiness, to be cleaned up |

If you find one that is exploitable, report it privately.

## Not claimed

No third-party penetration test or audit has been done. The kit is not certified against any standard.
