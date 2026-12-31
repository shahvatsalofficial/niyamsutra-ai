# Security and privacy

**In short:** The kit sends no usage data. This page says when anything leaves your machine,
what each protection does and where it stops.

## Privacy in one line

The kit collects nothing: no telemetry, no analytics, no account, no update check.

## When data leaves your machine

| Action | Destination | Consent |
|---|---|---|
| `artifact push` | Your Jira or Redmine | `--yes` |
| [CI](16-limits-and-glossary.md#glossary) [gate](16-limits-and-glossary.md#glossary) reading reviews | Your repository's GitHub API | CI configuration |
| `second-opinion` | The AI command-line tool you name | `--yes` |
| `canary`, `benchmark`, `security --url`, `linkcheck`, `browse` | The URL you give | `--yes` for remote addresses |
| `upgrade --git` | The git server you give | `--yes` |
| Opening a generated HTML document that has diagrams | A public CDN for the Mermaid library | Opening the file |

Commands that send data record a receipt in a hash-chained log: `egress list`, `egress verify`.

## Protections in the kit

| Threat | Protection | Limit |
|---|---|---|
| Secret committed | Pattern scan at commit and in the gate; history scan in `security` | Patterns miss unusual formats; also run a dedicated scanner |
| Destructive command | `guard` asks, some are never allowed; push [hook](16-limits-and-glossary.md#glossary) blocks force push in Claude Code | Cannot see inside scripts |
| [Agent](16-limits-and-glossary.md#glossary) approving itself | Human-only commands refuse in agent shells | Environment detection, not identity |
| Pull request weakening its own gate | CI uses base branch scripts | Platform admins can override |
| History rewritten | Append-only [ledger](16-limits-and-glossary.md#glossary) check | Strongest with branch protection |

## Try it

Ask the [guard](16-limits-and-glossary.md#glossary) about a risky command. Nothing is run:

```bash runnable
npx niyamsutra guard check "git push --force origin main"
```

You will see:

```text output
ASK: force push can overwrite work on the remote
```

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

## Detected key types

The gate, `redact` and memory use one list of rules (`secret-rules.mjs`). Findings never show more than the first 4 characters of a value.

| Provider | What is detected |
|---|---|
| AWS, Azure | access key ids (long-term and temporary), storage account keys |
| GitHub, GitLab | classic and fine-grained tokens, `glpat-` tokens |
| Slack, Discord | tokens and webhook URLs |
| Google, Stripe, SendGrid, Twilio, Shopify | API keys, OAuth client secrets, live keys, webhook secrets |
| AI and package services | Anthropic, OpenAI-style, Hugging Face, npm, PyPI, Databricks, DigitalOcean |
| Any | private keys, JWTs, credentials in a URL, `Authorization: Bearer` values, XML and YAML passwords, hard-coded assignments |

Check one value without putting it in shell history by piping it: `niyamsutra secrets test < line.txt`. `niyamsutra secrets rules` lists every rule.

Add your own rule in `.niyamsutra/niyamsutra.config.json` (rules only add detection):

```json
{ "secrets": { "rules": [ { "id": "acme-key", "name": "Acme key", "regex": "acme_[a-z0-9]{24}", "rotate": "https://example.com/keys" } ] } }
```

A pattern list cannot know every key. An unknown format is found only when it is written as a password, token or secret assignment.

## What the secret scan reads

Every staged or tracked file, of any size, including committed build output in `dist`, `build` and `vendor`.

Skipped, and listed with the reason: `node_modules`, `tests/fixtures`, binary media and other binary files, symbolic links, the kit's own folders, and paths you add to `redact.ignore`. Lock files are read for secrets only.

If a file that should be read cannot be, the result is **NOT_SCANNED**, never PASS. With `--strict` (or `strict` in the config) the command also exits with an error.

## Verified upgrade

An upgrade runs code, so a download is checked first and refused when it does not match.

- **Release file (works offline):** download `niyamsutra-X.Y.Z.tgz` and `SHA256SUMS.txt` from the GitHub release, then `node .niyamsutra/scripts/niyamsutra.mjs upgrade --bundle niyamsutra-X.Y.Z.tgz --yes`, or pass `--sha256`.
- **Git:** give the release tag and the commit id from the release page: `upgrade --git <url> --ref vX.Y.Z --commit <sha> --yes`.
- A branch name, `--channel main` or a missing commit id needs `--unsafe-ref`, which only a person can use.
- The changed files are listed, and `upgrade --rollback --yes` puts the previous kit back.

The checksum proves the file is the one the release lists. It does not prove who made the release; npm provenance does (`npm audit signatures`).

## Dependency coverage

`security` reads the lock files of npm, pnpm, yarn, pip, Poetry, uv, Pipenv, Maven, Gradle, NuGet, Composer, Bundler, Cargo, pub, SwiftPM, CocoaPods, Go and the base images of Dockerfiles, and lists native bridges (JNI, P/Invoke, ctypes, FFI, React Native, Capacitor, Electron). A manifest it cannot read is reported NOT_COVERED, never PASS. A `pom.xml` is always marked partial: parent, BOM and transitive versions are not resolved. `security --sbom` writes CycloneDX 1.6 and SPDX 2.3.

## Breach radar

`node .niyamsutra/scripts/niyamsutra.mjs intel --yes` checks the exact locked versions against OSV.dev (including `MAL-` malicious package records), flags CISA Known Exploited Vulnerabilities, ranks by FIRST EPSS and names the fixed version. Only package names, versions and CVE ids leave the machine, each call with a receipt. `intel check <package>@<version> --yes` answers for one package. The gate reads the saved snapshot and never uses the network: a malicious or exploited package fails it; missing or old data is NOT_RUN. The installed weekly workflow opens or updates one issue.

## Agent config scanner

Config for AI agents can run commands as soon as a folder is opened. `agent-scan <folder or git url>` reads it without running anything and flags downloads, pipe-to-shell, hidden characters, "ignore previous instructions" text, auto-approve settings, auto-run tasks, MCP servers without a fixed version and secrets in their settings. After a person runs `agent-scan --baseline`, a new or changed hook, MCP server or task fails the gate until it is recorded again. It matches patterns: a clean result is not proof that a repository is safe.

## Install guard

When an agent runs an install command, the hook looks at each named package first: malicious ones are refused; a look-alike of a popular name, a version younger than the cooldown, a new install script, lost provenance, a URL or anything that could not be checked asks a person. Installing from a lock file (`npm ci`) is not questioned. Registry checks cover npm and PyPI and happen only with `vet --yes` or `"installGuard": { "online": true, "cooldownDays": 7, "allow": [] }`; offline, every new package asks. Tools that cannot ask (Codex, Gemini CLI, Copilot) refuse instead. `vet --defaults --write` sets a release cooldown and `ignore-scripts` in `.npmrc`.

## Database and cloud rules

If you have Trivy or Checkov installed, set `security.iacScanner` to `"trivy"` or `"checkov"` and its findings are added to the cloud row. It reads files only. If it cannot run, the row says NOT_RUN.

The gate checks added lines, and `security` checks the whole project, for statements and settings that lose or expose data: drop and truncate, delete or update without WHERE, locking index builds, NOT NULL without a default, plain-text password columns, public database ports, TLS off, ORM drops; and in Terraform, CloudFormation, Bicep, ARM, Kubernetes, Helm and Compose: public storage, open admin ports, wildcard IAM, privileged pods, unencrypted stores. A project without such files shows NOT_APPLICABLE. Suppress one line with `niyamsutra-allow-risk: reason`. These are line patterns, not a parser: they miss some cases and can be wrong. `config.database.engines` overrides engine detection.

Cloud files read: Terraform (`.tf`, `.tfvars`), CloudFormation, Bicep, ARM, Kubernetes, Helm templates, Compose and serverless files. Google Cloud encrypts disks and databases at rest by default, so it has no unencrypted-store rule.

<!-- cloud-rules:start -->
| Rule | Cloud or tool | Safer form |
|---|---|---|
| public-bucket | aws | keep the bucket private and block public access |
| public-blob | azure | turn public blob access off |
| public-storage | gcp | grant named principals, not allUsers |
| open-admin-port | network | allow admin and database ports only from your own addresses |
| wildcard-iam | aws | name the actions and resources the role needs |
| wildcard-role | azure | use a built-in role with less than * |
| primitive-role | gcp | use a narrow predefined role |
| privileged-pod | kubernetes | drop privileged mode and host namespaces |
| docker-socket | compose | do not mount the Docker socket into a container |
| unencrypted-store | aws | turn encryption at rest on |
| unencrypted-store-azure | azure | turn infrastructure and host encryption on |
| insecure-transport | azure | require HTTPS and TLS 1.2 or newer |
| unencrypted-transport | gcp | require TLS to the database |
<!-- cloud-rules:end -->

## End of life

`eol --yes` reads runtime, framework, database and base-image versions from your manifests and Dockerfiles and compares them with [endoflife.date](https://endoflife.date). Only product names are sent. Ended versions FAIL, versions ending within 180 days WARN (`config.eol`: `warnDays`, `fail`, `maxAgeDays`), unknown products are NOT_COVERED, and missing or old data is NOT_RUN. The installed weekly workflow refreshes it.

## My key leaked, what now

1. Run `node .niyamsutra/scripts/niyamsutra.mjs leak`. It looks at the working tree, build folders, the npm package file list and the last 300 commits (`--depth`), and says how far each key went: local only, pushed, or published artefact. `--verify --yes` also tells whether the pushed repository is public.
2. Rotate the key at the linked provider page first. Cleaning history comes after.
3. To ask the provider whether the key still works, a person runs `leak --verify --yes` (GitHub, GitLab, Stripe, SendGrid and a few more; others are NOT_SUPPORTED).

Reports are saved in `.niyamsutra/reports` and never hold more than the first 4 characters of a value.

## Verify your install

`node .niyamsutra/scripts/niyamsutra.mjs verify` compares the kit's scripts with the record written at install, offline. For a stronger check download `kit-files.sha256.json` from the GitHub release and run `verify --release kit-files.sha256.json`. Releases also carry `SHA256SUMS.txt`, an SBOM and npm provenance (`npm audit signatures`).

What it does not prove: the verifying script is one of the installed files, so someone who can change them can change it too. For a hostile machine, run `verify` from a fresh download of the package.

## Offline and privacy

No telemetry, no account. Nothing leaves your machine unless a command is told to (`--yes`, `--online`, a URL you give, or your config). Each call off the machine writes a receipt first (`egress list`). `NIYAMSUTRA_OFFLINE=1` or `"net": { "offline": true }` stops them all.

| Call | When | What is sent |
|---|---|---|
| intel | `intel --yes` | package names, versions, CVE ids (OSV, CISA, FIRST) |
| eol | `eol --yes` | product names (endoflife.date) |
| vet | `vet --yes` or `installGuard.online` | package name and version |
| leak-verify | `leak --verify --yes` | the key, to its own provider; the repository address |
| fix-pin | `fix --yes` | action repository names |
| http-probe | `canary`, `security --url` | a request to your URL |
| gate-review | CI on a pull request with a token | asks GitHub who approved |
| tracker-push | `artifact push --yes` | the document you push |
| gh | `merge`, `queue`, branch protection, `--online` reports, platform detection in `setup` | GitHub CLI calls |
| glab | platform detection in `setup` and `--online` reports on GitLab | GitLab CLI calls |
| git-clone | `upgrade`, `agent-scan <url>` | the address you give |

`deploycheck` and `linkcheck` also open the URL you give them.

`offline` shows how old the fetched advisory and end-of-life data is (WARN past its limit). `offline export <file>` writes it as one bundle with a checksum and date; `offline import <file>` uses it on a machine with no network. The kit ships rules, not advisory data.

## CRA readiness pack

`compliance cra` writes a pack for the EU Cyber Resilience Act in `.niyamsutra/reports/cra/`: a CycloneDX bill of materials, VEX statements, a 24 and 72 hour reporting checklist and a list of gaps. A draft `SECURITY.md` is written only if you have none. It is an aid. It is not legal advice and does not certify compliance. It sends nothing.

Reporting duties apply from 11 September 2026, the rest from December 2027. Set `cra.manufacturer`, `product`, `contact` and `supportUntil` in the config. Run `intel --yes` first: a locked package with a known exploited vulnerability gets a draft report with its deadlines. The result is FAIL, INCOMPLETE or PASS.

## AI application checks

For apps that call AI models (JavaScript, TypeScript, Python), mapped to the OWASP Top 10 for LLM applications. These are pattern checks and can miss cases. To accept a risk, write `niyamsutra-allow-risk: <reason>` on the line.

| rule id | what it finds | OWASP |
|---|---|---|
| output-to-eval | model output run as code | LLM05 |
| output-to-shell | model output passed to a shell | LLM05 |
| output-to-sql | model output used as SQL | LLM05 |
| output-to-html | model output written as HTML | LLM05 |
| output-to-path | model output used as a file path | LLM05 |
| user-input-in-system-prompt | user text joined into a system prompt | LLM01 |
| write-tool-without-confirm | a writing tool with no confirm step | LLM06 |
| client-side-model-key | a model key in client code | LLM02 |

## Native bridge checks

Text checks, no SDK needed: Android WebView and exported components, iOS message handlers and URL schemes, Electron settings and IPC, React Native, Flutter, postMessage, JNI and P/Invoke. Each finding names the file, line and safe setting. Flutter and React Native native-side channels are not covered.

## Access control checks

Pattern checks for Express, Next.js, FastAPI, Django, Spring, ASP.NET, Laravel and Rails. High fails; medium warns with the file and line. OWASP ids are from the Top 10 2021. To accept a finding, write `niyamsutra-allow-risk: <reason>` on its line.

| Rule | Severity | OWASP |
|---|---|---|
| admin-route-without-auth | high (medium if an app-wide guard is found) | A01 |
| write-route-without-auth | medium | A01 |
| cors-any-origin-with-credentials | high | A01 |
| jwt-not-verified | high | A07 |
| weak-cookie-flags | high | A07 |
| secret-in-log | medium | A09 |
| request-from-user-input | high | A10 |

Not checked: one user reading another user's record, password strength, brute force limits, session expiry, missing audit logs, cookies that simply omit flags, and other frameworks. A clean result does not prove the app is safe.
