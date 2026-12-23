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

## Static analysis

CodeQL runs on every push and pull request. On 23 December 2026 it reported no open alerts for this code. An automated scan finds known patterns only; it is not a security review by a person.

## Not claimed

No third-party penetration test or audit has been done. The kit is not certified against any standard.
