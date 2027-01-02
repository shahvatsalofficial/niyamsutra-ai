# Changelog

All notable changes to NiyamSutra AI. Format: Keep a Changelog. Versioning: SemVer.

## Unreleased

- `niyamsutra engine` and a small loader: run the pinned engine from your user folder; blocked when it is missing. `init --small` (preview) uses it: no engine copy in the project, 5 core skills, no role agents, CI fetches the pinned engine from npm (needs a release that has `engine`).

- `uninstall` command: takes the kit out and restores what `init` changed.

## [Unreleased]

## [0.4.0] - 2026-12-31

### Added

- Blocking hooks for Cursor, Codex, Gemini CLI, Copilot and Antigravity, next to Claude Code.
- Package check before an agent installs one, and a scan of AI agent config for poisoned hooks, MCP servers and rules.
- Breach radar from OSV, CISA KEV and EPSS; lock files of all major ecosystems; CycloneDX 1.6 and SPDX.
- One phone-friendly report page with verdict, filters and browser checks.
- Release-file upgrade with verification and rollback.
- History secret scan, benchmark and answer pages, known gaps page, maintain guide.
- CI gate, ruleset and auto-merge workflows for this repository (off until the owner switches them on).

### Changed

- An unknown non-interactive shell now counts as an agent.
- `maturity` and `modernize` ask GitHub only with `--online` or the `net.online` setting.
- Many more secret types; files of any size are scanned or reported as NOT_SCANNED.

### Fixed

- Command-guard bypasses, shell edits of NiyamSutra controls, and a broken config no longer turns the guard off.
- The gate counts only real tests and fails new unsafe lines.
- `init --tools` accepts `codex` and other names; `setup --tools` no longer crashes.

## [0.3.0] - 2026-12-24

### Added

- `init --light`: 8 core skills in the AI tools instead of all of them (`skillSet` in the config).
- Claude Code plugin and marketplace; `npx skills add shahvatsalofficial/niyamsutra-ai`.
- Planted-problem test with published catches and misses (`tests/planted.mjs`).

### Changed

- New installs require a real terminal and a typed commit code to approve (`hitl.requireTerminal`). Existing installs are unchanged.

### Fixed

- A ticket id is accepted as a commit scope: `feat(ABC-1): add login`. Existing installs keep their own `commits.pattern`.
- `<command> --help` shows help and no longer runs the command.
- A mistyped command is reported as unknown.
- Website wording: the scan writes its report; approval is refused when an AI tool shell is detected.

## [0.2.1] - 2026-12-24

### Changed

- Website redesigned: light and dark themes, phone menu, pictures that fit a phone screen.
- New repository checks: website build and links, workflow lint and security scan, dependency review.

## [0.2.0] - 2026-12-24

### Changed

- Skills renamed to say what they do: `office-hours` to `idea-check`, `autoplan` to `plan-all`, `plan-product-review` to `critique-product`, `plan-eng-review` to `critique-engineering`, `plan-design-review` to `critique-design`, `plan-devex-review` to `critique-devex`, `plan-tune` to `question-tuning`, `devex-review` to `newcomer-test`, `design-html` to `design-to-page`, `document-release` to `release-docs`, `land-and-deploy` to `merge-deploy`, `setup-deploy` to `deploy-config`, `careful` to `ask-first`, `freeze` to `edit-scope`. Type the new name; CLI commands are unchanged.
- macOS is no longer part of CI and is not tested.

## [0.1.0] - 2026-12-22

First public release.

### Added
- 64 skills, 6 agent roles, 31 templates and a constitution, generated for the AI tools you use (23 supported, plus `AGENTS.md` and custom tools).
- One gate for laptop and CI: tests with code, review dispositions, named-human approvals, secret scan, per-branch report.
- Maturity scan (levels 1A to 3C) that needs no install.
- Installers for Windows, macOS and Linux, a one-click setup and the `niyamsutra` command line (`npx niyamsutra`).
- A real-browser helper for QA (installed Chrome or Edge), security report, document generator, release and upgrade tools.
- No npm dependencies, no telemetry, no update check.

### Hardening before the npm release
- File size checks and reads use one open file, so a file cannot be swapped in between.
- The repository host is read from the parsed remote address, not from a substring.
- Text placed into browser scripts is escaped beyond JSON quoting.

### Requirements
- Node.js 22 or newer, and git.

### Known limits
- Reviews of the kit were AI-assisted, not a third-party audit. See the audit report for findings that are mitigated rather than closed.
- Builds with internal version numbers 1.x existed before this release and were never published. To move such a project to 0.1.0 use `upgrade --force`.
