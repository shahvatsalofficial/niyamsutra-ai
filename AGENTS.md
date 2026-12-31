# NiyamSutra AI - guide for AI coding agents

Same text in `CLAUDE.md`, `AGENTS.md` and `GEMINI.md`.

## What this is

NiyamSutra AI, version in `VERSION` (0.4.0). Agentic SDLC kit. It installs into any project as a `.niyamsutra` folder and gives AI coding tools (Claude Code, Cursor, Codex, Gemini CLI, Kiro and 18 more) the same stages, roles, skills, gates and evidence ledgers. Node 22+, zero dependencies, ESM `.mjs`. Licence: Apache 2.0.
Public name: **NiyamSutra AI**. Repo slug `niyamsutra-ai` under github.com/shahvatsalofficial. CLI: `niyamsutra`. Install folder: `.niyamsutra`. Skills and roles: `niyamsutra-*`.

## Find your way (all tools: Claude Code, Cursor, Antigravity)

Cursor reads `AGENTS.md`, Claude Code reads `CLAUDE.md`, Antigravity and Gemini CLI read `AGENTS.md` / `GEMINI.md`. No other rule file is needed; change all three together.

1. If `graphify-out/graph.json` exists, ask it before searching: `graphify query "<question>"`, `graphify path "<A>" "<B>"`, `graphify explain "<name>"`. If not, build it with `graphify update .` (never commit `graphify-out/`). After a change, run it again.
2. Where the knowledge is:

| Question | Read |
|---|---|
| What it does and for whom | `documents/niyamsutra/01-executive-overview.md` |
| How the parts fit | `documents/niyamsutra/06-architecture.md`, `05-technical-reference.md` |
| Commands | `payload/scripts/niyamsutra.mjs` (`MAP`, `HELP`) |
| Skills by stage | `tools/skill-groups.mjs` |
| Pictures on the site | `tools/build-diagrams.mjs` |
| Release | `documents/niyamsutra/13-ci-cd-and-releases.md` |
| What changed | `CHANGELOG.md` |

## Layout

| Path | What |
|---|---|
| `payload/` | What gets installed as `<project>/.niyamsutra`: `scripts/` (commands), `src/skills` (64 skills), `src/agents`, `src/templates`, `src/doc-templates`, `src/constitution`, `ci/`, `docs/` (generated) |
| `tools/` | Generators: `build-tool-docs`, `build-complete-guide`, `build-scan-doc`, `build-audit-doc`, `build-ready`, `skill-groups` |
| `tests/` | `selftest.mjs` (runs everything), `selftest16` to `selftest19` |
| `ready/` | Built install folders (all-in-one and one per AI tool). Generated, not committed. |
| `bin/`, `package.json` | The npm package `niyamsutra` (`npm run test:package`) |
| `documents/` | Documentation and website. Edit `niyamsutra/*.md` (not 07, 11, 12: generated), then `node tools/build-samples.mjs; node tools/build-site.mjs`. Never edit the HTML |
| `install.*`, `scan.*`, `one-click.mjs`, `projects.mjs`, `NiyamSutra-Setup.*` | Installers and scanners for a person to run |
| `COMPLETE-GUIDE.*`, `SCAN-GUIDE.html`, `AUDIT-REPORT-v0.4.0.html`, `GETTING-STARTED.html` | Generated documents for developers and management |

## Rules

1. Generated files are never hand-edited. Change the source (`payload/src`, `payload/scripts`, `tools/build-*.mjs`), then run the builders in this order: `node tools/build-tool-docs.mjs; node tools/build-complete-guide.mjs; node tools/build-scan-doc.mjs; node tools/build-audit-doc.mjs; node tools/build-ready.mjs; node tools/build-plugin.mjs`.
2. Zero dependencies. Node standard library only. Node 22+.
3. A new command needs: a `MAP` entry and a help line in `payload/scripts/niyamsutra.mjs` (the `HELP` text is a template literal: no backticks inside), a row in `tools/build-complete-guide.mjs`, and a test in the newest `tests/selftestNN.mjs`.
4. A new skill is a folder in `payload/src/skills/<name>/SKILL.md` with `name` and a `description` under 260 characters, and a group entry in `tools/skill-groups.mjs`.
5. Anything that leaves the machine needs `--yes` and an egress receipt. Human-only commands (`humanOnly()`, the `HUMAN_ONLY` list in `payload/scripts/gate.mjs`) must stay human-only.
6. Never print, store or commit a secret. Test fixtures use only the documented fake values (`AKIAIOSFODNN7EXAMPLE`, `ghp_abcd...`).
7. Commit, push and publish only when the owner asks. Never force-push.
8. Report results faithfully. Claim a capability only when a real command with a passing test supports it. Do not name or rank other products.
9. Use our own words. Never copy a skill name, description or text from another kit; name a skill for what it does.

## Tests

```bash
node tests/selftest19.mjs      # the newest commands, about 4 minutes
node tests/selftest.mjs        # everything, 60 to 80 minutes; do not edit files while it runs
```

Last full result: 853 passed, 0 failed (Windows 11, Node 24); 97.15% statements, 80.43% branches. Browser tests need Chrome, Edge, Brave or Chromium (`NIYAMSUTRA_BROWSER` sets the path); without one they count as one skipped pass.

## Pitfalls learned

- Shell heredocs and `sed` mangle backslashes in regexes and `'\n'`. Use the editor tool or write a small `.cjs` patch file.
- `spawnSync` blocks the event loop: never use it while an in-process test server is running. Start the server as a child process.
- Windows file locks (EPERM) need retries in tests and builders.
- Kill stray `selftest` node processes by command line, not all `node.exe`.
- Do not build or edit while the full suite runs.

## Honest limits (do not hide these in documents)

- Reviews were AI-assisted, not a third-party audit.
- The newest code (security report 2, a11y / motion / vitals, Word export, newest small commands) has tests but no separate review round. 11 earlier findings are mitigated, not closed (see the audit report).
- Word output was read back and checked, not opened in Microsoft Word.
- Browser commands were run on Windows with Chrome and Edge only. No macOS or Linux run.
- Merge queue tested with a fake `gh` only.
- macOS is not tested and not in CI (owner has no Mac). Do not add it back or wait on it.
- Left out on purpose: cookie import and pair-agent, a hosted knowledge base, vendor crew controller and VMs.


## Work tracker and review

- Track work in JIRA project `OSC` only (`https://vatsalshahofficial.atlassian.net`). Do not create, comment, or transition ClickUp tasks. Old ClickUp IDs in history stay as history. Do not paste `steering/` into JIRA.
- OpenSSF Gold needs a second unrelated contributor and two-person review. On every pull request, request review from `vatsalshah-ai` and `vatsalshah12`. Do not claim OpenSSF Gold. Requesting those two accounts does not by itself prove a second unrelated contributor.

## Terminal timeout

Every terminal command must finish within 1-2 minutes. Split longer work. Stop a hung command at 2 minutes.
