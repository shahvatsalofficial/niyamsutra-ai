<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shahvatsalofficial/niyamsutra-ai/main/documents/brand/logo-horizontal-dark.svg">
    <img alt="NiyamSutra AI" width="420" src="https://raw.githubusercontent.com/shahvatsalofficial/niyamsutra-ai/main/documents/brand/logo-horizontal-light.svg">
  </picture>
</p>

# NiyamSutra AI: agentic SDLC governance for AI coding agents

**One rulebook for every AI coding agent.** An open-source agentic SDLC governance kit: the same rules and skills in Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI, Kiro and more; one quality gate on the laptop and in CI; a named person approves; evidence is kept.

[![CI](https://github.com/shahvatsalofficial/niyamsutra-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/shahvatsalofficial/niyamsutra-ai/actions/workflows/ci.yml)
[![CodeQL](https://github.com/shahvatsalofficial/niyamsutra-ai/actions/workflows/codeql.yml/badge.svg)](https://github.com/shahvatsalofficial/niyamsutra-ai/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/shahvatsalofficial/niyamsutra-ai/badge)](https://securityscorecards.dev/viewer/?uri=github.com/shahvatsalofficial/niyamsutra-ai)
[![npm](https://img.shields.io/npm/v/niyamsutra)](https://www.npmjs.com/package/niyamsutra)
[![Node](https://img.shields.io/badge/node-%3E%3D22-1f6f54)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-1f6f54)](package.json)
[![License](https://img.shields.io/badge/license-Apache--2.0-b4530f)](LICENSE)

Version 0.3.0 · [Website and docs](https://shahvatsalofficial.github.io/niyamsutra-ai/) · [Quick start](documents/niyamsutra/02-quick-start.md) · [Proof](documents/samples/README.md)

```bash
npx niyamsutra scan                          # how mature is this project today? nothing is installed
npx niyamsutra init --light --tools=claude,cursor    # add the rules, hooks and CI
npx niyamsutra gate                          # the same checks CI will run
```

Needs Node.js 22 or newer and git. No dependencies, no server, no account, no telemetry.

Only want the 8 core skills, without the gate? In Claude Code run `/plugin marketplace add shahvatsalofficial/niyamsutra-ai`, then `/plugin install niyamsutra@niyamsutra`. For other tools: `npx skills add shahvatsalofficial/niyamsutra-ai`.

Run the pull request checks on your own machine with `npm run check:all`. Logo files and colours: [brand page](https://shahvatsalofficial.github.io/niyamsutra-ai/brand/). The site is light on first visit, and HTML reports make no network request.

## New here?

NiyamSutra AI gives every AI coding tool your team uses the same rules, checks each change, and records which person approved it. In any project folder, with Node.js 22 or newer and git, run `npx niyamsutra scan`: you get a report and your code is not changed. Next: [Start here](documents/niyamsutra/00-start-here.md).

## See it

![The journey of one change from request to merge](documents/img/journey.svg)

Eight everyday moments, explained: [Real-world scenarios](documents/niyamsutra/17-scenarios.md).

## Why

AI tools write code faster than teams can check it. Each one reads its own rule file. Tests get skipped, secrets slip in, review comments are ignored and nobody can say who accepted the change. A rules file only asks. NiyamSutra also checks.

| You get | What it means |
|---|---|
| **Same rules everywhere** | One source of rules, 64 skills, 6 roles and 31 templates, written into the format each tool reads |
| **One gate, two places** | Tests with code, secrets, change size, review findings and your own build and lint commands |
| **People decide** | Approval commands refuse to run for an AI agent; an approval expires when the code changes |
| **Evidence** | A report per branch, plus append-only ledgers of findings and approvals |
| **A maturity scan** | Read-only, three levels, concrete next steps |

## What it looks like

A change without a test ([full output](documents/samples/03-gate-missing-test.txt)):

```text
[PASS] 2B Secret & credential scan - no secrets in added lines
[FAIL] 2A Tests ship with implementation - 1 source file(s) changed with NO test file in the same PR
GATE FAILED: 1 check(s). No bypass: fix them.
```

An agent trying to approve its own work ([full output](documents/samples/06-approve-by-ai-refused.txt)):

```text
NiyamSutra: approve records a HUMAN decision and cannot run in an AI agent shell
```

All samples are captured from real runs by `node tools/build-samples.mjs`.

## How it works

![One source of rules becomes files for every tool](documents/img/one-source.svg)

| Level | Item | Delivered by |
|---|---|---|
| 1 Standardise | 1A Constitution | Six rule files covering 13 topics |
| | 1B Prompt library | 64 skills and 6 roles |
| | 1C Work artifacts | 31 templates; push to Jira or Redmine |
| 2 Enforce | 2A Tests with code | Gate |
| | 2B CI gate | Hooks and CI for GitHub, GitLab, Azure |
| | 2C Review disposition | Findings ledger |
| 3 Agent-led | 3A, 3B Human approval | Named, stale-aware approvals |
| | 3C Quality | Reverts and hotfixes of agent work |

## Proof

| Check | Result for 0.1.0 |
|---|---|
| End-to-end self-test (real git repositories, hooks, gate, approvals) | 853 passed, 0 failed on Ubuntu, macOS and Windows |
| Package test (pack, install the tarball, run the command) | 25 passed, 0 failed on Node 22, 24 and 26 |
| Coverage, measured 22 December 2026 on Windows | statements 97.15%, branches 80.43% |
| Runtime and development dependencies | 0 |

Details and how to repeat it: [Testing and proof](documents/niyamsutra/14-testing-and-proof.md). Real output: [samples](documents/samples/README.md). These are the project's own tests, not a third-party audit.

## Detected key types

AWS, Azure, GitHub, GitLab, Slack, Discord, Google, Stripe, SendGrid, Twilio, Shopify, Anthropic, OpenAI-style, Hugging Face, npm, PyPI, Databricks, DigitalOcean, private keys, JWTs, bearer tokens and password assignments. Check a value with `niyamsutra secrets test`; add your own rule under `secrets.rules` in the config. Details: [security and privacy](documents/niyamsutra/10-security-and-privacy.md).

## What the command guard blocks

Recursive deletes, database drops and resets, history rewrites, cloud and infrastructure deletes, downloaded scripts piped into a shell, and reading or sending secret files. It cannot see inside scripts or computed strings. Full table and how to add a rule: [quality gate and approvals](documents/niyamsutra/09-quality-gate-and-approvals.md).

## Files an agent cannot change

The NiyamSutra config, its scripts and records, git hooks, AI tool hook settings and CODEOWNERS can be read but not written by the agent hooks. Loosening a control fails the CI gate until a person approves it.

### What a string check cannot catch

Variables and computed paths, script files, symlinks and junctions, and tools other than Claude Code. Details: [quality gate and approvals](documents/niyamsutra/09-quality-gate-and-approvals.md).

## What the secret scan reads

Every staged or tracked file of any size, build output included. Skipped files are listed with the reason, and a file that could not be read gives NOT_SCANNED, not PASS. [Details](documents/niyamsutra/10-security-and-privacy.md).

## What counts as a test

At least one test that is not skipped and asserts something. Empty or comment-only files do not count, and code under `docs/` or in unknown `*.config.*` files needs a test too.

## Unsafe code in new lines

New SQL or shell commands built from variables, `eval` of computed strings and switched-off certificate checks fail the gate unless a written reason is given. [Details](documents/niyamsutra/09-quality-gate-and-approvals.md).

## CI templates

Installed workflows are pinned to commits and digests, check every download and run with a read-only token. [Details](documents/niyamsutra/13-ci-cd-and-releases.md).

## HTML reports

A verdict first, then counts, what needs action, filters and search. Works on a phone, offline, in light or dark.

## Verified upgrade

Upgrades are checked against the release checksum or commit before any code runs, and can be rolled back. [How](documents/niyamsutra/10-security-and-privacy.md#verified-upgrade).

## Blocking hooks

One rule engine refuses dangerous commands and writes to protected files in six agents, before they run. CI stays the real control.

## Dependency coverage

Lock files of all major ecosystems, CycloneDX and SPDX bills of materials, and an honest NOT_COVERED for what was not read.

## Breach radar

`intel` tells you if a package you lock is vulnerable, actively exploited or malicious, and which version fixes it.

## Agent config scanner

`agent-scan` checks a repository for poisoned hooks, MCP servers and rules before you open it, and runs nothing from it.

## Install guard

Before an agent installs a package: malicious is refused, look-alike, brand new or unchecked asks you.

## Database and cloud rules

If you have Trivy or Checkov installed, set `security.iacScanner` to `"trivy"` or `"checkov"` and its findings are added to the cloud row. It reads files only. If it cannot run, the row says NOT_RUN.

Planted mistakes in migrations and infrastructure code are named with file, line and the safer form.

## Faking green

A change that skips tests, drops assertions, lowers limits or silences errors fails the gate and names the line.

## End of life

`eol` warns before your runtime, framework or base image stops getting security fixes.

## My key leaked, what now

`leak` shows where the key is, including old commits and your package, how far it went and where to rotate it.

## GitHub Action

`uses: shahvatsalofficial/niyamsutra-ai@v0.4.0` runs the gate on a pull request, writes SARIF for the Security tab and can comment one summary.

## Verify your install

`verify` names any kit file that was changed, removed or added.

## Finding your scanners

`scanners` proposes build, test, lint and scan commands from your own files; checks without one say NOT_RUN.

## Safe fixes

`fix` previews mechanical fixes (tracked secret files, workflow permissions, pinned actions, `npm ci`) and applies them when you ask.

## Offline and privacy

Nothing leaves your machine unless a command is told to, and each call off the machine leaves a receipt. `NIYAMSUTRA_OFFLINE=1` stops them all. `offline export` / `import` carry advisory data to a machine with no network. Full list: the security and privacy page.

## MCP server

`niyamsutra mcp` lets any MCP agent ask before it acts: check a command or install, scan text for secrets, read the last gate result. Read only, sends nothing.

## CRA readiness pack

`compliance cra` writes SBOM, VEX, a disclosure draft and reporting deadlines for the EU Cyber Resilience Act and lists gaps. An aid, not legal advice; it does not certify compliance.

## AI application checks

Checks apps that call AI models for unsafe use of model output, user text in system prompts, unconfirmed write tools and client-side keys. Pattern checks: they can miss cases.

## Native bridge checks

Text checks for Android, iOS, Electron, React Native, Flutter, JNI and P/Invoke bridges, with file, line and safe setting.

## Access control checks

Express, Next.js, FastAPI, Django, Spring, ASP.NET, Laravel and Rails code is checked for unguarded routes, open CORS with credentials, unverified JWTs, weak cookie flags, secrets in logs and server requests built from user input. Pattern checks: a clean result is not proof of safety.

## Error help by message id

Every block and gate failure prints an id such as NS-GATE-TESTS with a link to [the fix](documents/niyamsutra/18-error-help.md). With no network, run `node .niyamsutra/scripts/niyamsutra.mjs explain <id>`.

The logo and colours are in [documents/brand](documents/brand/README.md).

## Supported tools

Pass a name to `init --tools=` in lower case with dashes (`--tools=codex,claude-code,github-copilot`).

Claude Code, Cursor, GitHub Copilot, Codex and other `AGENTS.md` tools, Antigravity, Gemini CLI, Kiro, Kiro Crew, Windsurf, Cline, Roo Code, Continue, Amazon Q, Augment, JetBrains Junie, Trae, Zed, Aider, Grok Build, OpenCode, Goose, CrewAI, Factory Droid, and your own through `customTools`.

Support levels differ. Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot and Antigravity get in-tool [blocking hooks](documents/niyamsutra/11-ai-tools.md#blocking-hooks) (tested against recorded payloads, not inside each app); several layouts are **experimental** and have not been opened in the real tool. See the [compatibility table](documents/niyamsutra/11-ai-tools.md).

## Documentation

| For | Read |
|---|---|
| Managers | [Executive overview](documents/niyamsutra/01-executive-overview.md) |
| Developers | [Quick start](documents/niyamsutra/02-quick-start.md), [How to use](documents/niyamsutra/03-how-to-use.md), [Commands](documents/niyamsutra/07-cli-reference.md) |
| Analysts and testers | [Functional specification](documents/niyamsutra/04-functional-specification.md), [Skills and roles](documents/niyamsutra/12-skills-and-roles.md) |
| Architects | [Architecture](documents/niyamsutra/06-architecture.md), [Technical reference](documents/niyamsutra/05-technical-reference.md) |
| Security | [Security and privacy](documents/niyamsutra/10-security-and-privacy.md), [Gate and approvals](documents/niyamsutra/09-quality-gate-and-approvals.md) |
| Everything | [Start here](documents/niyamsutra/00-start-here.md), [Complete guide](COMPLETE-GUIDE.md) |

## FAQ

<!-- faq:start -->
**What is NiyamSutra AI?** A free kit for teams that code with AI. It gives your AI tools one set of rules. It checks each change and records who approved it. [More](documents/niyamsutra/01-executive-overview.md)

**What do I need to install it?** Node.js 22 or newer and git. The kit has no npm dependencies. [More](documents/niyamsutra/02-quick-start.md#before-you-begin)

**Which AI coding tools does it work with?** It has 23 built in, such as Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI and Kiro. Support levels differ. Some layouts are experimental and were not opened in the real tool. [More](documents/niyamsutra/11-ai-tools.md#tools)

**Does it send my code anywhere?** No, not on its own. There is no telemetry or account. Data leaves only when a command or your settings tell it to. Your AI tool has its own data rules. [More](documents/niyamsutra/10-security-and-privacy.md#when-data-leaves-your-machine)

**Does it prove my software is secure?** No. It is not a certification, a sandbox or a security audit. It runs checks and records who accepted the result. [More](documents/niyamsutra/16-limits-and-glossary.md#limits)

**Can an AI agent get past the checks?** Yes, it can try. Hooks on its machine can be skipped. Use CI with branch protection and required reviews as the real control. [More](documents/niyamsutra/06-architecture.md)

**Can an AI agent approve its own work?** No, not from a shell it detects as an agent. But detection is not proof of identity. Also require reviews on your code host. [More](documents/niyamsutra/09-quality-gate-and-approvals.md#human-approval)

**Is it free?** Yes. The licence is Apache-2.0. Your AI tools and your CI service may still cost money. [More](documents/niyamsutra/00-start-here.md)

[All 42 questions](documents/niyamsutra/15-troubleshooting-faq.md#questions).

### Add a question

Add one entry to `documents/faq.json`: `id`, `group`, `question`, `answer` (40 words or fewer), `link` (chapter and #section) and `lastReviewed`. Add `"top": true` to show it here and on the home page. Then run `node tools/build-site.mjs` and `node tests/accept/faq.mjs`.
<!-- faq:end -->

## Honest limits

- In a [planted-problem test](documents/niyamsutra/14-testing-and-proof.md) the gate stopped 15 of 18 planted problems. That page lists each one and what was missed. The code checks match patterns, so they can miss cases.
- A typed approval name is a record, not a signature. Turn on required reviews for real separation of duties.
- Hooks and guards reduce mistakes. They are not a sandbox.
- This is not a certification or a third-party security audit. Reviews of the kit were AI-assisted; what is still open is listed in the [review report](documents/guides/audit-report.html).
- Developed on Windows. Linux is covered by CI, not by hands-on use. macOS is not tested.

## Repository layout

| Path | What |
|---|---|
| `payload/` | Source of everything that is installed into a project |
| `bin/`, `install.mjs`, `scan.mjs`, `one-click.mjs` | Command line |
| `tools/` | Builders |
| `tests/` | `npm run test:package`, `npm test` |
| `documents/` | Documentation in Markdown and HTML, and the website |

## Contributing, security, licence

- [Contributing](CONTRIBUTING.md) and [Code of conduct](CODE_OF_CONDUCT.md)
- Report vulnerabilities privately: [Security policy](SECURITY.md)
- [Apache-2.0](LICENSE), [Notice](NOTICE), [Disclaimer](DISCLAIMER.md), [Privacy](PRIVACY.md), [Changelog](CHANGELOG.md)

Created by [Vatsal Shah](https://shahvatsal.com). Product names belong to their owners; no affiliation or endorsement is implied.
