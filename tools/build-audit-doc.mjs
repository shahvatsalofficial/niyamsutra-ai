// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Builds payload/docs/audit-report.html from this file's data + CHANGELOG.md + FEEDBACK.md.
// Re-run after every release / audit:  node tools/build-audit-doc.mjs   (then node tools/build-ready.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim();
const TESTS = 853; // kept in sync by tests/selftest.mjs summary line; update when tests change
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inl = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

// status: FIXED = closed with a regression test; MITIGATED = risk reduced, residual documented; ACCEPTED = deliberately not changed; INFO = no action
const F = [
  ['AUD-001', 'Critical', 'ledgers (lib, review, hitl, gate)', 'Corrupt or conflict-marked ledger JSON was read as empty: open findings vanished, gate passed, next write destroyed history.', 'FIXED', '`readLedger` throws on a file that exists but does not parse; gate fails with a "Ledger ... readable" check; every writer refuses to overwrite. Per-entry append-only files were NOT adopted (see residual risk R3).', 'AUD-001 gate FAILS on a conflict-marked ledger; AUD-001 tools refuse to overwrite'],
  ['AUD-002', 'Critical', 'approvals (hitl, review, hook)', '"Named human" is only a string; an agent can run approve / resolve / mark under an invented name.', 'MITIGATED', 'Claude Code hook blocks agents from approve, review reject|defer, maturity mark. CI reads the real GitHub PR review (pull_request_review) for agent PRs. Other tools rely on rules; file approvals remain an attestation (R1).', 'AUD-002 hook blocks ... (4 tests)'],
  ['AUD-003', 'High', 'AI detection (lib.isAi)', 'Agent authorship is detected only by commit trailers; commits without them skip 3B.', 'MITIGATED', '`prepare-commit-msg` hook adds `AI-Assisted: yes` in agent shells (CLAUDECODE, NIYAMSUTRA_AI=1 ...); `hitl.approvalScope: "all"` requires approval for every PR. Detection still trailer-based (R2).', 'AUD-003 prepare-commit-msg discloses agent authorship'],
  ['AUD-004', 'High', 'gate 3B', 'A later reject did not cancel an approve; human commits after approval did not invalidate it; author could approve own code.', 'FIXED', 'Latest decision per branch wins; any non-ledger code change after the approval makes it stale; `hitl.independentReviewer` and `hitl.reviewers` allow-list exist. `independentReviewer` stays false by default so solo developers can work (R4).', 'AUD-004 (3 tests)'],
  ['AUD-005', 'High', 'gate runCmd', 'A failing command whose output contained "ENOENT"/"not found" was downgraded to "tool missing" and passed locally.', 'FIXED', 'Missing tool only by exit 127/9009, spawn error, or the shell message naming a token of the command itself.', 'AUD-005 a failing test command is never downgraded'],
  ['AUD-006', 'High', 'gate coverage', 'Threshold checked only from 3 fixed files; stale files trusted; most stacks never read.', 'FIXED', 'Only files written after the command started; lcov, cobertura (incl. dotnet TestResults), jacoco, go cover, coverage-summary.json read; unreadable = WARN (FAIL in CI/strict) unless `coverage.trustCommand`.', 'AUD-006 (2 tests)'],
  ['AUD-007', 'High', 'CI templates / installer', 'Semgrep forced into commands.sast and only Node installed on the runner: fresh install = permanently red CI.', 'FIXED', '`sast`/`deps` are not forced into the gate (they run as their own CI jobs; gate skips them when CI has them). Installer writes setup steps per detected stack and node install per package folder. Not executed on a real runner (R6).', 'installer + gate tests; real runner UNVERIFIED'],
  ['AUD-008', 'High', 'gate defaults', 'All commands empty = WARN only, gate passes, even in CI; PR can edit its own gate config.', 'MITIGATED', 'CI fails when no test command is configured (`allowNoTests` opt-out); PRs run the BASE branch scripts and config in CI; a PR that touches gate/CI/hook files or config sections raises a visible warning. Other empty steps stay WARN unless `strict`.', 'AUD-008 CI fails when no test command is configured'],
  ['AUD-009', 'High', 'gate scope', 'No base branch or shallow clone silently reduced the gate to "working tree": nothing checked.', 'FIXED', 'In CI a missing base or shallow clone is a FAIL; locally a WARN. More base names tried (origin/develop, develop).', 'AUD-009 CI fails when no base branch can be found'],
  ['AUD-010', 'High', 'installer / doctor', 'Install into a sub-folder of a repo left hooks inactive while doctor said OK.', 'FIXED', 'hooks path = `<sub>/.githooks`; hooks find scripts relative to themselves; `.github` is not written into a sub-folder (note printed); doctor checks the real hook file; git commands use `--relative`.', 'AUD-010 (3 tests, real hooks)'],
  ['AUD-011', 'High', 'gen drift / no .gitattributes', 'Windows autocrlf clone: 212 files "drift", hook shebangs broken.', 'FIXED', 'Installer adds `.gitattributes` (LF) block; drift compare normalises CRLF.', 'AUD-011 (2 tests)'],
  ['AUD-012', 'High', 'ready/ copy-paste', 'Copying overwrote user .gitignore, CODEOWNERS, templates; project name was "claude".', 'FIXED', '`ready/` no longer ships .gitignore, .gitattributes, CODEOWNERS or the manifest; project name blank; README lists files to merge by hand.', 'build-ready; ready/README.md'],
  ['AUD-013', 'High', 'artifact push', 'Draft artifacts could be pushed; duplicates; baseUrl from repo config could redirect the token; ticket not encoded.', 'FIXED', 'Needs `status: approved` (`--allow-draft` explicit); refuses when `tracker_ref` is set; https only + optional `tracker.allowedHosts`; dry run names the host; path segments encoded; worklog hours 0-24.', 'AUD-013 (5 tests)'],
  ['AUD-014', 'Medium', 'artifact new / approve', 'Path traversal via --ticket; approve --file could edit any file.', 'FIXED', 'Ticket must match `tracker.ticketPattern`; resolved path must stay inside `.niyamsutra/artifacts`; approve restricted likewise.', 'AUD-014 (2 tests)'],
  ['AUD-015', 'Medium', 'gate 2A', 'Any changed or DELETED test file satisfied "tests ship with code".', 'FIXED', 'Only added/modified tests count; deleted-only fails; unrelated tests raise a warning.', 'AUD-015 (2 tests)'],
  ['AUD-016', 'Medium', 'gate exemptions', 'Tool folders, `ready/`, `.niyamsutra/src` exempt from size/secrets/tests; inline allow without reason; binaries counted 0.', 'FIXED', 'Only GENERATED files are exempt (exact list); `ready/` exemption removed; `niyamsutra-allow-secret: <reason>` required and reported as WARN; binary file = 20 lines. `.niyamsutra/` stays exempt from size (controls-changed warning covers it).', 'AUD-016 (3 tests)'],
  ['AUD-017', 'Medium', 'gate secret scan', 'Missed .env lines, live keys, URL credentials; secrets added then removed in the PR.', 'FIXED', '13 patterns incl. unquoted assignments, Stripe, OpenAI-style, npm, URL credentials, Azure; every commit scanned; `.env*` files blocked (examples allowed). Still a heuristic: gitleaks in CI is the deep scan (R7).', 'AUD-017 (2 tests)'],
  ['AUD-018', 'Medium', 'review ledger', 'resolve needed no evidence; id collisions; filler reasons; list crashed on bad entries.', 'FIXED', 'Unique ids; resolve needs a real commit or note; reject needs 15+ chars / 3+ words; defer needs ticket + reason; entries validated on load. `closedBy` is still the git user name (R1).', 'AUD-018 (5 tests)'],
  ['AUD-019', 'Medium', 'installer merges', 'JSONC settings.json silently replaced; PR template/aider not merged; flag typos silently wrong.', 'FIXED', 'Tolerant parse, backup, unparseable file left untouched with instructions; PR template written as `.niyamsutra.md` beside yours; flags parsed (`--tracker jira`) and validated; ignored flags reported.', 'AUD-019 (5 tests)'],
  ['AUD-020', 'Medium', 'upgrade / version', 'Upgrade did not update src/config; no VERSION/CHANGELOG.', 'FIXED', '`VERSION`, `CHANGELOG.md`, kit manifest: untouched files upgrade, edited files stay (new default as `.kit-new`), new config keys added, version printed.', 'AUD-020 (5 tests)'],
  ['AUD-021', 'Medium', 'report flow', 'First push after a code change fails once; maturity output broke verify; rebase invalidates.', 'FIXED', 'Verify looks only at the two report files; guide documents the loop and the rebase recovery. The extra "update report" commit is by design (R5).', 'AUD-021 maturity does not break report --verify'],
  ['AUD-022', 'Medium', 'Claude hook', 'Many bypass forms returned 0; only Claude Code guarded.', 'MITIGATED', 'Hook covers -n, hooksPath, rm .githooks, -C push, force push, --admin merge, human-only commands. It remains a convenience: other tools have no hook, CI is the control (R1).', 'AUD-022 (3 tests)'],
  ['AUD-023', 'Medium', 'merge.mjs', 'Old approvals counted; COMMENTED hid CHANGES_REQUESTED; no head pin.', 'FIXED', 'Approval must be on the CURRENT head; only approve/changes/dismiss states count; `--match-head-commit`. Not run against live GitHub (R6).', 'code review; live UNVERIFIED'],
  ['AUD-024', 'Medium', 'main-watch workflow', 'Review on an old head accepted; develop ignored; issue creation could hard-fail.', 'FIXED', 'Review `commit_id` must equal PR head; develop added; issue creation failure tolerated. Detective only; not run live (R6).', 'workflow review; live UNVERIFIED'],
  ['AUD-025', 'Medium', 'CI supply chain', 'PR could edit the gate judging it; OSV exit 128 false failure; unpinned downloads/images.', 'MITIGATED', 'Base-branch scripts/config used for PRs; OSV 128 tolerated; GitLab gitleaks pinned. Binary downloads are version-pinned but not checksum-verified (R8).', 'workflow review'],
  ['AUD-026', 'Medium', 'gate commands', 'Repo-controlled commands run on every developer machine.', 'MITIGATED', 'Warning when commands/config/scripts/hooks/workflows change in a branch; CI uses the base config. Execution of repo commands is inherent to a gate (R9).', 'gate controls-changed check'],
  ['AUD-027', 'Medium', 'gen formats', 'Windsurf had no skill index; agent roles unrestricted.', 'FIXED', 'Windsurf index rule; reviewer agent limited to `tools: Read, Grep, Glob, Bash` in Claude Code. Other tools cannot restrict tools per role (R1).', 'gen --check; installer test'],
  ['AUD-028', 'Medium', 'artifact lint / 1C', 'Any text satisfied lint; substring headings; artifacts and PM logging optional.', 'MITIGATED', 'Exact headings, min length, placeholder words rejected; `artifacts.required` (or strict) makes artifacts and the constitution-check mandatory per ticket. Content quality remains a human judgement.', 'AUD-013/1C tests'],
  ['AUD-029', 'Low', 'maturity', 'Regex presence tests could be satisfied by comments; marks unaudited; dead logic; repo-name parse.', 'FIXED', 'CI comments stripped; `maturity mark` needs a 10+ char evidence note and is human-only; dead logic removed; repo regex fixed. Still evidence-based, not an audit (R10).', 'maturity tests'],
  ['AUD-030', 'Low', 'gate commits / pre-push', 'A subject named "Merge ..." skipped the check; pre-push ignored deletes/tags; detached HEAD in CI.', 'FIXED', 'Only real merges (2+ parents) and real reverts exempt; pre-push parses refs (deletes/tags skipped); branch from CI env.', 'AUD-030'],
  ['AUD-031', 'Low', 'gate diff parse', 'Trailing tab for paths with spaces.', 'FIXED', 'Tab stripped; `--relative` paths.', 'code review'],
  ['AUD-032', 'Low', 'name check', 'Real names like "Ai Nguyen" rejected; look-alikes accepted.', 'FIXED', 'Diacritics normalised, tool names matched, bare bot words only; optional `hitl.reviewers` allow-list.', 'AUD-032 (2 tests)'],
  ['AUD-033', 'Low', 'docs accuracy', 'Stale counts (14 skills, 20 templates, 51 checks) and over-claims.', 'FIXED', 'All guides regenerated; counts verified; claims rewritten (merge, upgrade, "does not loop", any technology).', 'docs review'],
  ['AUD-034', 'Low', 'HELP / generated CLI text', 'Only 6 tools and 4 commands named; bare `niyamsutra` ambiguous.', 'FIXED', 'HELP and generated text list all commands/tools; core rules define `niyamsutra <cmd>`.', 'AUD-040 help test'],
  ['AUD-035', 'Low', 'skills consistency', 'Reviewer vs developer closing findings; keyword-based topic check.', 'FIXED', 'Roles clarified (reviewer records, developer resolves, human rejects/defers); constitution topics checked by heading.', 'maturity/report 1A'],
  ['AUD-036', 'Low', 'protect', 'Could lock out merging with no owners.', 'FIXED', '`protect --apply` refuses without CODEOWNERS owners unless `--force`.', 'code review'],
  ['AUD-037', 'Low', 'detect / tests', 'Dead glob; node_modules walked; hooks and CI never exercised by tests.', 'FIXED', 'Depth-limited walk; real git hooks now run in tests (bad message, secret, sub-folder).', 'AUD-037 (3 tests)'],
  ['AUD-038', 'Info', 'claims', 'Check/tool counts off by one.', 'FIXED', 'Counts corrected (46 maturity checks, 16 targets = 15 tools + AGENTS.md).', 'docs review'],
  ['AUD-039', 'Info', 'scan.mjs', 'Creates .niyamsutra/reports in the scanned folder.', 'INFO', 'Documented; `--out` writes elsewhere. No change.', '-'],
  ['AUD-040', 'Info', 'errors', 'Corrupt config printed a stack trace.', 'FIXED', 'Friendly one-line errors for every command (`NIYAMSUTRA_DEBUG=1` for traces).', 'AUD-040 corrupt config'],
];

// requirement traceability: [id, sub-item, delivered by, enforcement]
const E = { CODE: 'Enforced by code', CMD: 'Enforced by code through YOUR commands', GUIDE: 'Guidance + human review', MANUAL: 'Manual log', PLAT: 'Platform dependent' };
const T = [
  ['1A', 'Architecture and design patterns', '`01-architecture.md`, skill `niyamsutra-constitution`, `constitution-check` artifact (mandatory with `artifacts.requireConstitutionCheck`/strict)', E.GUIDE],
  ['1A', 'Coding standards and naming conventions', '`02-code-standards.md`; `commands.lint/format` in the gate; maturity 1A.linter', E.CMD],
  ['1A', 'Project and folder structure', '`01-architecture.md`; folder map auto-updated by `niyamsutra docs`', E.GUIDE],
  ['1A', 'Approved technology, framework and library choices', '`01-architecture.md` + stack in `00-project-context.md`; ADR artifact; dependency + license scans', E.GUIDE],
  ['1A', 'Security and secure-coding practices', '`03-security.md`; 14-pattern secret scan per commit, gitleaks, Semgrep, OSV, Dependabot', E.CODE],
  ['1A', 'Testing standards and expectations', '`04-testing.md`; gate 2A; coverage threshold', E.CODE],
  ['1A', 'Error handling and logging conventions', '`02-code-standards.md`', E.GUIDE],
  ['1A', 'API and integration contracts', '`01-architecture.md`; `api-contract` artifact; skill `niyamsutra-integration`', E.GUIDE],
  ['1A', 'Database and data-access conventions', '`01-architecture.md`; skill `niyamsutra-migration`', E.GUIDE],
  ['1A', 'Performance guidelines', '`01-architecture.md`; perf tests via `niyamsutra-testgen`', E.GUIDE],
  ['1A', 'Documentation standards', '`02-code-standards.md`; gate "docs updated with code" (WARN, FAIL with `docs.enforce`); `niyamsutra docs` auto-update', E.CODE],
  ['1A', 'Code review guidelines', '`05-workflow.md`; findings ledger (2C); GitHub review check in CI', E.CODE],
  ['1A', 'Branching, commit and pull request conventions', 'Gate regexes, commit-msg hook, PR template, size limit', E.CODE],
  ['1B', 'Project steering and context files', 'skill `niyamsutra-steering`; `00-project-context.md`', E.GUIDE],
  ['1B', 'Code generation aligned to architecture', 'skill `niyamsutra-codegen`', E.GUIDE],
  ['1B', 'Refactoring', 'skill `niyamsutra-refactor`', E.GUIDE],
  ['1B', 'Debugging and root cause analysis', 'skill `niyamsutra-debug`', E.GUIDE],
  ['1B', 'Test generation', 'skill `niyamsutra-testgen`', E.GUIDE],
  ['1B', 'Documentation generation', 'skill `niyamsutra-docgen`', E.GUIDE],
  ['1B', 'Code review', 'skill `niyamsutra-review`', E.GUIDE],
  ['1B', 'Work artifact generation (stories, tasks, defects)', 'skill `niyamsutra-work-artifact`', E.GUIDE],
  ['1B', 'Estimation and breakdown', 'skill `niyamsutra-estimate`', E.GUIDE],
  ['1B', 'Release and deployment notes', 'skill `niyamsutra-release-notes`', E.GUIDE],
  ['1B', '(library itself: committed, generated into 16 targets, presence checked)', '`gen`, report 1B, maturity 1B.skills/roles/tools', E.CODE],
  ['1C', 'Epics and features', 'template `epic` (+ `story`); `artifact new/lint/push`', E.CODE],
  ['1C', 'User stories', 'template `story`', E.CODE],
  ['1C', 'Acceptance criteria', 'template `acceptance-criteria`', E.CODE],
  ['1C', 'Tasks and sub-tasks', 'templates `task`, `subtask`', E.CODE],
  ['1C', 'Defects and bug reports', 'template `defect`', E.CODE],
  ['1C', 'Change requests', 'template `change-request`', E.CODE],
  ['1C', 'Test cases', 'template `test-case`', E.CODE],
  ['1C', 'Estimations', 'template `estimate`', E.CODE],
  ['1C', 'Work logs and time entries', 'template `worklog` -> Jira worklog / Redmine time entry (hours 0-24)', E.CODE],
  ['1C', 'Status and standup updates', 'template `standup`', E.CODE],
  ['1C', 'Release notes', 'template `release-notes`', E.CODE],
  ['1C', '(logged into the PM system)', '`artifact push`: approved only, no duplicates, https + host allow-list; run by a human', E.MANUAL],
  ['2A', 'Unit tests', '`04-testing.md`, `niyamsutra-testgen`; gate: a related added/modified test file must ship', E.CODE],
  ['2A', 'Integration tests', 'same (kind chosen by the change)', E.GUIDE],
  ['2A', 'API and contract tests', 'same', E.GUIDE],
  ['2A', 'Component tests', 'same', E.GUIDE],
  ['2A', 'Regression tests', '`niyamsutra-debug` (failing test first)', E.GUIDE],
  ['2A', 'End-to-end tests', 'same', E.GUIDE],
  ['2A', 'Negative and edge case tests', 'same', E.GUIDE],
  ['2A', 'Test data and fixtures', '`niyamsutra-testgen`, QA agent', E.GUIDE],
  ['2A', 'Performance tests where applicable', '`niyamsutra-testgen`; run via `commands.*` if you have them', E.GUIDE],
  ['2A', 'Security tests where applicable', '`03-security.md`, `niyamsutra-testgen`', E.GUIDE],
  ['2B', 'Build and compilation', '`commands.build` (auto-detected per stack)', E.CMD],
  ['2B', 'Automated test execution', '`commands.test`; CI fails without it', E.CMD],
  ['2B', 'Code coverage threshold', '`commands.coverage` + fresh-file reader (5 report formats: summary json, lcov, cobertura/dotnet, jacoco, go cover; whole tree searched)', E.CMD],
  ['2B', 'Linting and formatting', '`commands.lint/format`', E.CMD],
  ['2B', 'Static code analysis', '`commands.static`', E.CMD],
  ['2B', 'Secret and credential scanning', 'built-in scan (hook + gate, per commit, .env block) + gitleaks job', E.CODE],
  ['2B', 'Dependency and vulnerability scanning', 'Dependabot file + OSV job + `commands.deps`', E.CODE],
  ['2B', 'SAST security scanning', 'Semgrep job (CodeQL needs GHAS on private repos)', E.CODE],
  ['2B', 'License compliance', '`commands.license` (empty by default: optional until you set it), dependency-review (GHAS on private repos, never blocks)', E.CMD],
  ['2B', 'Pull request size limit', 'gate (400 lines / 25 files, generated files excluded)', E.CODE],
  ['2B', 'Branch protection and required reviewers', '`protect --apply` (public/paid); GitHub Free private: `merge` gatekeeper, main-watch workflow, PR-review CI check', E.PLAT],
  ['2B', 'Commit message and branch naming conventions', 'gate + hooks', E.CODE],
  ['2C', 'Logic and correctness defects', 'category `logic` in the ledger', E.CODE],
  ['2C', 'Architecture and design deviations', 'category `architecture`', E.CODE],
  ['2C', 'Coding standard violations', 'category `coding-standard`', E.CODE],
  ['2C', 'Security vulnerabilities', 'category `security`', E.CODE],
  ['2C', 'Performance concerns', 'category `performance`', E.CODE],
  ['2C', 'Error handling gaps', 'category `error-handling`', E.CODE],
  ['2C', 'Test coverage gaps', 'category `test-coverage`', E.CODE],
  ['2C', 'Duplicate or dead code', 'category `duplicate-dead-code`', E.CODE],
  ['2C', 'Dependency and licensing issues', 'category `dependency-license`', E.CODE],
  ['2C', 'Documentation gaps', 'category `documentation`', E.CODE],
  ['2C', '(resolve / reject with reason / defer with ticket; never silent)', 'ledger + gate 2C; reject/defer are human-only; findings from bots enter by `review import`', E.CODE],
  ['3A', 'Business Analyst agent', '`niyamsutra-business-analyst`: requirements, stories, AC', E.GUIDE],
  ['3A', 'Architect agent', '`niyamsutra-architect`: tech-design, ADR, api-contract', E.GUIDE],
  ['3A', 'Developer agent', '`niyamsutra-developer`: impl-plan, tasks, estimate', E.GUIDE],
  ['3A', 'QA agent', '`niyamsutra-qa`: test-plan, test-case, data', E.GUIDE],
  ['3A', 'Reviewer agent', '`niyamsutra-reviewer` (no Edit/Write tools in Claude Code, Bash kept; instruction elsewhere): review-notes + ledger', E.GUIDE],
  ['3A', 'Documentation agent', '`niyamsutra-documentation`: tech-doc, release-notes', E.GUIDE],
  ['3A', '(approved by a named human reviewer)', '`approve artifact` (human-only: refuses in agent shells; name check; optional allow-list); gate 3A; push needs approval. A typed name is an audit trail; the GitHub review is the strong record', E.PLAT],
  ['3B', 'Feature implementation', '`niyamsutra-codegen`', E.GUIDE],
  ['3B', 'Bug fixes', '`niyamsutra-debug`', E.GUIDE],
  ['3B', 'Refactoring', '`niyamsutra-refactor`', E.GUIDE],
  ['3B', 'Test code', '`niyamsutra-testgen`', E.GUIDE],
  ['3B', 'Data and schema migration scripts', '`niyamsutra-migration`', E.GUIDE],
  ['3B', 'Configuration and infrastructure-as-code', '`niyamsutra-iac`', E.GUIDE],
  ['3B', 'Third-party and API integrations', '`niyamsutra-integration`', E.GUIDE],
  ['3B', 'In-code documentation', '`niyamsutra-docgen`', E.GUIDE],
  ['3B', '(approved through human review)', 'gate 3B: latest approval, stale on any later code change, trailer auto-added; CI reads the GitHub review. Solo use or tools without a hook rely on a typed name unless a GitHub review is required', E.PLAT],
  ['3C', 'Reverted merges', '`quality scan` (git revert commits naming an agent commit)', E.CODE],
  ['3C', 'Hotfixes raised immediately after merge', '`quality scan` heuristic (reported, not enforced): fix commit within 7 days touching the same files', E.CODE],
  ['3C', 'Defects escaping to QA', '`quality log --type qa_escape`', E.MANUAL],
  ['3C', 'Defects escaping to UAT or production', '`quality log --type uat_prod_escape`', E.MANUAL],
  ['3C', 'Rework tickets raised against the change', '`quality log --type rework_ticket`', E.MANUAL],
  ['3C', 'Regression failures traced to the change', '`quality log --type regression_failure`', E.MANUAL],
  ['3C', 'Security findings raised post-merge', '`quality log --type security_post_merge`', E.MANUAL],
  ['3C', 'Client-reported issues', '`quality log --type client_reported`', E.MANUAL],
  ['EX', 'Report (HTML) must exist before push', '`report --verify` in pre-push hook, Claude hook, CI on PRs', E.CODE],
  ['EX', 'Documents auto-update', '`niyamsutra docs`, pre-commit regeneration, folder map, changelog draft', E.CODE],
  ['EX', 'Maturity scan of an existing codebase + suggestions + completed/updated tracking', '`maturity`, `scan.cmd|sh|mjs` (46 checks)', E.CODE],
  ['EX', 'GitHub Free workable', '`merge`, main-watch, Dependabot, OSV, Semgrep, gitleaks, cost controls, per-item workarounds', E.PLAT],
  ['EX', 'Every IDE/tool gets rules, skills, agents', '16 targets generated; `ready/` copy-paste folders', E.CODE],
  ['EX', 'Any project / any technology', 'detection for 15+ stacks and monorepos; generated CI toolchain', E.CMD],
  ['EX', 'User guide, getting started, prompts per tool', '`GETTING-STARTED.html`, `NiyamSutra-Developer-Guide.html`', E.GUIDE],
  ['EX', 'Version, changelog, feedback', '`VERSION`, `CHANGELOG.md`, `FEEDBACK.md`, `niyamsutra feedback|version`', E.CODE],
];


// ---- round 1 (audit of the 1.0.0 pre-release build): final status after round 2 and the 1.2.0 fixes
const V2 = { // what the round-2 auditor found when re-trying each round-1 finding
  'AUD-001': 'CLOSED (new gap R2-003 found, fixed)', 'AUD-002': 'PARTIAL', 'AUD-003': 'PARTIAL', 'AUD-004': 'CLOSED', 'AUD-005': 'CLOSED (narrow gap, fixed)', 'AUD-006': 'CLOSED (root-only paths, fixed)', 'AUD-007': 'PARTIAL', 'AUD-008': 'CLOSED for GitHub', 'AUD-009': 'CLOSED (caused R2-001, fixed)',
  'AUD-010': 'CLOSED', 'AUD-011': 'CLOSED', 'AUD-012': 'CLOSED', 'AUD-013': 'PARTIAL', 'AUD-014': 'CLOSED', 'AUD-015': 'CLOSED', 'AUD-016': 'CLOSED', 'AUD-017': 'PARTIAL', 'AUD-018': 'CLOSED', 'AUD-019': 'PARTIAL', 'AUD-020': 'CLOSED (workflows not upgraded, fixed)',
  'AUD-021': 'CLOSED', 'AUD-022': 'PARTIAL', 'AUD-023': 'UNVERIFIED (no test)', 'AUD-024': 'UNVERIFIED (no test)', 'AUD-025': 'PARTIAL', 'AUD-026': 'PARTIAL', 'AUD-027': 'PARTIAL', 'AUD-028': 'CLOSED', 'AUD-029': 'CLOSED', 'AUD-030': 'PARTIAL', 'AUD-031': 'CLOSED', 'AUD-032': 'CLOSED',
  'AUD-033': 'PARTIAL', 'AUD-034': 'CLOSED', 'AUD-035': 'CLOSED', 'AUD-036': 'CLOSED', 'AUD-037': 'CLOSED', 'AUD-038': 'PARTIAL', 'AUD-039': 'CLOSED (info)', 'AUD-040': 'PARTIAL',
};
const FINAL = { // [final status in ${VERSION}, resolution text (replaces the 1.0.0 text where it changed)]
  'AUD-001': ['FIXED', 'Ledgers are append-only event files (one file per change): branches merge without conflict. A file that does not parse stops every tool and fails the gate; rapid writes keep order; a malformed entry is a FAIL line; deleting or editing existing events is flagged (FAIL in CI / strict).'],
  'AUD-002': ['MITIGATED', 'Claude Code hooks block agents from approve / reject / defer / mark, from variable and node -e tricks, and from writing evidence, hooks, scripts and Claude settings. CI reads the real GitHub review (tested against a fake API). Stays MITIGATED: tools other than Claude Code have no hook, and a person with write access can type any name into a file. Closing it needs platform enforcement (branch protection on public/paid repos).'],
  'AUD-003': ['MITIGATED', 'prepare-commit-msg adds AI-Assisted in agent shells (a human co-author no longer suppresses it). The strict profile requires approval on EVERY branch, so detection no longer matters there; the standard profile still depends on trailers.'],
  'AUD-007': ['MITIGATED', 'GitHub workflow gets generated toolchain steps; sast/deps run as their own jobs; scanner downloads are hash-pinned. GitLab/Azure templates stay Node-only (differences documented at the top of each file) and no template has run on a real runner.'],
  'AUD-008': ['MITIGATED', 'CI fails without a test command; PRs run the base-branch scripts; control changes need an owner. The strict profile fails every unconfigured step; the standard profile still only warns for the other steps (by design: adoptable day one).'],
  'AUD-013': ['FIXED', 'Needs an approved artifact; refuses duplicates; https only; token never follows a baseUrl this branch changed (needs --new-host or allowedHosts); encoded path segments.'],
  'AUD-017': ['FIXED', '14 patterns incl. JSON/YAML/properties assignments, unquoted env lines, URL credentials, live keys; every commit scanned; .env files blocked; only the kit\'s own files (exact list) exempt. Heuristic by nature: gitleaks in CI is the deep scan (R7).'],
  'AUD-019': ['FIXED', 'Settings merged with backup; unknown options rejected; --profile applies to existing installs; ignored flags reported; notes printed even with --quiet.'],
  'AUD-022': ['MITIGATED', 'Hook is quote-aware and blocks abbreviations (--no-v*), -n, +refspec, HUSKY=0, hooksPath, sed/rm/tee on hooks and ledgers, variable and node -e indirection, force push, --admin. Stays MITIGATED: it is a convenience for Claude Code only; CI is the control.'],
  'AUD-023': ['FIXED', 'Approval must be on the CURRENT head; plain comments do not cancel change requests; the author cannot approve; red checks block; --match-head-commit. Now covered by tests with a fake gh. Live run against GitHub pending.'],
  'AUD-024': ['FIXED', 'Review commit_id must equal the PR head; develop covered; tolerant issue creation. Detective only, and a push event cannot be simulated offline: live run pending.'],
  'AUD-025': ['FIXED', 'PRs run the base-branch gate scripts and config (GitHub, GitLab, Azure) with the PR\'s own generator checking drift first; OSV exit 128 tolerated; gitleaks (binary and GitLab image) and osv-scanner pinned by version AND SHA-256.'],
  'AUD-026': ['MITIGATED', 'Changes to commands / config / scripts / hooks / workflows raise a warning, need an owner approval in strict, make an earlier approval stale, and CI uses the base-branch config. Running repository-defined commands is inherent to a test gate.'],
  'AUD-027': ['MITIGATED', 'Windsurf index added; reviewer gets no Edit/Write tools in Claude Code (Bash remains and is needed to record findings). Other tools cannot restrict tools per role: instruction only.'],
  'AUD-028': ['MITIGATED', 'Exact headings, minimum length, placeholder words rejected; strict makes artifacts and the constitution-check mandatory. In the standard profile artifacts are warned about, not required.'],
  'AUD-030': ['FIXED', 'Gate: only real merges / reverts are exempt; hook: real merges (MERGE_HEAD), fixup!/squash! (autosquashed) and reverts with a body; pre-push parses refs; CRLF/BOM messages accepted.'],
  'AUD-033': ['FIXED', 'Guides, README and this report rewritten against the 1.2.0 code (counts, files, report location, ledgers, strict profile).'],
  'AUD-038': ['FIXED', 'Counts re-checked: 46 maturity checks, 5 coverage formats, 13+ secret patterns, 16 targets, 21 templates, 18 skills.'],
  'AUD-040': ['FIXED', 'Corrupt config is a one-line error for every command and a BAD line in doctor; missing keys named; scan.mjs with a file argument handled.'],
};
for (const row of F) { const o = FINAL[row[0]]; if (o) { row[4] = o[0]; row[5] = o[1]; } else if (row[4] === 'MITIGATED') row[4] = 'FIXED'; }

// ---- round 2 (audit of the 1.1.0 build)
const F2 = [
  ['R2-001', 'High', 'gate / CI scope', 'Every CI run on a push to main/master/develop was red: base equals HEAD, so the "no base branch" check failed.', 'FIXED', 'Push scope = the pushed commits (`before..HEAD` from the event, else the last commit); a root commit is skipped.', 'R2-001 CI push to main'],
  ['R2-002', 'High', 'strict profile', 'Strict forced a different reviewer, which deadlocks a solo developer; the installer note said the opposite.', 'FIXED', 'Strict no longer forces it; the installer enables it only with a second contributor and prints the note even with --quiet.', 'R2-002 (2 tests)'],
  ['R2-003', 'High', 'event ledgers', 'Deleting or editing event files silently changed state (open finding vanished, gate passed).', 'FIXED', 'Rewrites/deletes of ledger files relative to the base are flagged: FAIL in CI / strict, WARN locally; the allow switch is read from the base branch.', 'R2-003 (2 tests)'],
  ['R2-004', 'Medium', 'gate 3B', 'Edits to .niyamsutra scripts/config after approval kept the approval valid.', 'FIXED', 'Only evidence, reports, artifacts, generated files and the folder map are exempt from "changed after approval".', 'R2-004'],
  ['R2-005', 'High', 'pre-push', 'The hook gated the checked-out branch but let any other branch be pushed.', 'FIXED', 'Pushing a branch other than the checked-out one is refused; deletes and tags are skipped.', 'R2-005 (3 tests, real push to a bare remote)'],
  ['R2-006', 'Medium', 'upgrade', 'Workflows, dependabot and PR template were never refreshed and no note was printed.', 'FIXED', 'Manifest-tracked: upgraded when untouched; kept + .kit-new + note when edited.', 'R2-006'],
  ['R2-007', 'Medium', 'installer flags', '--profile on an existing install and unknown options were silently ignored.', 'FIXED', 'Unknown options rejected; --profile applied to existing installs with a note.', 'R2-007 (2 tests)'],
  ['R2-008', 'Medium', 'commit-msg hook', 'CRLF / BOM messages were rejected.', 'FIXED', 'Normalised before matching.', 'R2-008'],
  ['R2-009', 'Medium', 'report design', 'A committed single report guarantees merge conflicts between two open PRs.', 'FIXED', 'One committed report per branch (reports/branches/<branch>/); the latest copy is git-ignored.', 'report tests + end-to-end push'],
  ['R2-010', 'High', 'CI', 'A kit-upgrade PR could not pass its own CI (base generator vs regenerated files).', 'FIXED', 'The PR\'s own generator checks drift in a separate step; the base scripts judge everything else.', 'workflow structure test'],
  ['R2-011', 'Medium', 'secret scan', 'JSON, YAML and properties credentials passed.', 'FIXED', 'New credential-assignment detector with false-positive guards (env lookups, types, dotted identifiers).', 'R2-011 (2 tests)'],
  ['R2-012', 'Low', 'secret scan', '.niyamsutra/docs|ci|scripts were fully exempt.', 'FIXED', 'Exact kit file list from the manifest.', 'R2-012'],
  ['R2-013', 'Low', 'assertHuman', '--reviewer without a value recorded true; "A B" accepted.', 'FIXED', 'String, 5+ characters, first and last name.', 'R2-013'],
  ['R2-014', 'Medium', '3B detection', 'A human Co-authored-by suppressed the AI-Assisted trailer.', 'FIXED', 'Only an AI co-author counts as disclosure.', 'R2-014 (2 tests)'],
  ['R2-015', 'Medium', 'Claude hook', 'Bypass forms (abbreviations, +refspec, variables, node -e, sed on hooks) and no Write/Edit guard.', 'MITIGATED', 'All listed forms blocked; new Write/Edit guard. Advisory by nature: Claude Code only.', 'R2-015 (3 tests)'],
  ['R2-016', 'Low', 'commit-msg hook', 'Any "Merge ..." / fixup! subject exempt.', 'FIXED', 'Merge only with MERGE_HEAD; fixup!/squash! are autosquashed and rejected by the gate if they survive.', 'R2-016'],
  ['R2-017', 'Medium', 'coverage', 'Only root-level coverage files were read.', 'FIXED', 'Whole tree searched; lowest fresh value counts.', 'R2-017'],
  ['R2-018', 'Low', 'installer', 'Unquoted directories with spaces in commands and CI.', 'FIXED', 'Quoted.', 'R2-018'],
  ['R2-019', 'Medium', 'CI templates', 'GitLab/Azure weaker than GitHub.', 'MITIGATED', 'Base scripts, drift step, report order added; toolchain steps, GitHub review check and main-watch remain GitHub-only (written at the top of each file).', 'template review'],
  ['R2-020', 'Medium', 'ready/', 'No CI / CODEOWNERS / exec-bit guidance.', 'FIXED', 'ready/README explains them; doctor checks the exec bit.', 'build-ready; doctor'],
  ['R2-021', 'Low', 'event ledger', 'Same-millisecond writes could end in the wrong order; clock skew.', 'MITIGATED', 'Monotonic sequence in the file name fixes ties inside one machine. Clock skew BETWEEN machines remains (R3).', 'R2-021'],
  ['R2-022', 'Low', 'event ledger', 'Malformed status crashed the gate; id mismatch created a duplicate.', 'FIXED', 'FAIL check line; event id must equal record id.', 'R2-022 (2 tests)'],
  ['R2-023', 'Low', 'owner check', 'Team owners in CODEOWNERS accepted any approver.', 'FIXED', 'Logins from CODEOWNERS or hitl.controlApprovers; teams cannot be resolved and are not trusted.', 'R2-023 (3 tests with fake GitHub API)'],
  ['R2-024', 'Low', 'strict', 'Strict did not force blockOnUnapprovedArtifacts / allowNoTests / trustCommand.', 'FIXED', 'Forced in effective().', 'code review'],
  ['R2-025', 'Low', 'installer', '--quiet hid notes; SKIPDIR skipped folders like "output".', 'FIXED', 'Notes always printed; regex anchored.', 'R2-025 (2 tests)'],
  ['R2-026', 'Low', 'scan.mjs', 'File argument crashed with ENOTDIR.', 'FIXED', 'Clean message.', 'R2-026'],
  ['R2-027', 'Low', 'UX', 'Tracked report rewritten on every run blocked branch switching.', 'FIXED', 'Latest copy git-ignored; per-branch copy written only when results change.', 'report tests'],
  ['R2-028', 'Info', 'Node 18', 'fs.readdirSync recursive needs 18.17.', 'FIXED', 'Manual walk.', 'code review'],
  ['R2-029', 'Info', '3C tests', 'Revert / hotfix detection untested.', 'FIXED', 'Tests with dated commits.', 'R2-029'],
  ['R2-030', 'Info', 'repo', 'The kit folder is not under version control.', 'ACCEPTED', 'The owner decides when and where to commit; nothing was committed by the tooling.', '-'],
];

const V3 = { // what the round-3 auditor found when re-trying each round-2 finding
  'R2-001': 'PARTIAL (develop pushes, merged agent PRs)', 'R2-002': 'CLOSED', 'R2-003': 'CLOSED', 'R2-004': 'CLOSED (context file caveat)', 'R2-005': 'CLOSED', 'R2-006': 'CLOSED', 'R2-007': 'CLOSED', 'R2-008': 'CLOSED', 'R2-009': 'PARTIAL (slug collisions, over-claimed)', 'R2-010': 'CLOSED',
  'R2-011': 'PARTIAL (single-line JSON, ReDoS)', 'R2-012': 'PARTIAL (manifest self-exemption)', 'R2-013': 'CLOSED', 'R2-014': 'CLOSED', 'R2-015': 'PARTIAL (quote bypass, case)', 'R2-016': 'CLOSED', 'R2-017': 'CLOSED', 'R2-018': 'CLOSED', 'R2-019': 'PARTIAL (honest)', 'R2-020': 'CLOSED (stale line)',
  'R2-021': 'CLOSED / MITIGATED as stated', 'R2-022': 'CLOSED', 'R2-023': 'CLOSED', 'R2-024': 'CLOSED (no test)', 'R2-025': 'CLOSED', 'R2-026': 'CLOSED', 'R2-027': 'PARTIAL (over-claimed)', 'R2-028': 'CLOSED (no test)', 'R2-029': 'CLOSED', 'R2-030': 'ACCEPTED',
};
// ---- round 3 (audit of 1.2.0)
const F3 = [
  ['R3-001', 'High', 'CI push to main / 3B', 'After a squash/merge of an agent PR, the post-merge CI run on main failed 3B forever (approval was recorded for the feature branch).', 'FIXED', 'A push to a base branch skips the ledger approval: it was enforced on the pull request.', 'R3-001'],
  ['R3-002', 'High', 'secret scan', 'The new credential detector was quadratic (ReDoS): a 1 MB line could hang the gate and pre-push for minutes.', 'FIXED', 'No unbounded prefix; the heuristic detector skips lines over 2000 characters.', 'R3-002 (300 KB line)'],
  ['R3-003', 'High', 'Claude hook', 'A quoted subcommand (`"approve"`, `a""pprove`) bypassed the human-only guard; my own quote-blanking caused it.', 'FIXED', 'Quotes are removed, not blanked, and matching is case-insensitive. Also: approve / review reject|defer / maturity mark refuse to run in ANY agent shell (CLAUDECODE, NIYAMSUTRA_AI, CURSOR_AGENT, GEMINI_CLI, KIRO_AGENT, CODEX_AGENT).', 'R3-003 (3 tests)'],
  ['R3-004', 'High', 'upgrade 1.1 to 1.2', 'No migration: the old tracked top-level report became dirty after every gate and blocked branch switching.', 'FIXED', 'The installer removes the old report from the git index (file kept) and prints a note.', 'R3-004'],
  ['R3-005', 'Medium', 'gate scope', 'A push to develop was gated as origin/main...HEAD, the whole delta.', 'FIXED', 'Any CI push event is gated by the pushed commits (GitHub event.before, GitLab CI_COMMIT_BEFORE_SHA, else the last commit).', 'R3-005'],
  ['R3-006', 'Medium', '2C / branch rename', 'git branch -m hid open findings (matched by branch name).', 'FIXED', 'Findings follow the ticket id as well as the branch name.', 'R3-006'],
  ['R3-007', 'Medium', 'Dependabot', 'Bot PRs could never pass (branch naming, commit message, report).', 'FIXED', 'Generated dependabot.yml uses the build(deps) prefix; branches.exempt (dependabot/, renovate/) skip branch naming and ledger approval; report verify skipped for the bots in CI. The GitHub review still applies.', 'R3-007'],
  ['R3-008', 'Medium', 'claude guards', 'Path guards were case-sensitive and missed the manifest and CODEOWNERS.', 'FIXED', 'Case-insensitive; manifest and CODEOWNERS added.', 'R3-008'],
  ['R3-009', 'Medium', 'secret scan / manifest', 'A PR could exempt its own files from the secret scan by editing the manifest.', 'FIXED', 'The BASE branch manifest decides; the manifest is a control file (flagged, needs an owner in strict).', 'R3-009'],
  ['R3-010', 'Medium', 'secret scan', 'Single-line JSON credentials passed.', 'FIXED', 'Closing quote/brace allowed; quoted keys handled.', 'R3-010'],
  ['R3-011', 'Medium', 'ready/ README', 'Listed one .gitignore line instead of three.', 'FIXED', 'All three listed.', 'build-ready'],
  ['R3-012', 'Medium', 'claims', '3A/3B were labelled "Enforced by code" although on Free private / solo use they are a typed name.', 'FIXED', 'Relabelled "Platform dependent" with the exact limit.', 'this report'],
  ['R3-013', 'Low', 'docs auto-update', 'The folder map changed on every commit, which forced a refused first push (14 generated files).', 'FIXED', 'No counts in the map.', 'R3-013'],
  ['R3-014', 'Low', 'report folder name', 'Names truncated at 80 characters could collide; reserved Windows device names.', 'FIXED', 'Folder = readable part + short hash of the full name.', 'R3-014 (a branch named "con" cannot be created on Windows to test; the hash suffix makes the folder name safe)'],
  ['R3-015', 'Low', 'license', 'dependency-review never blocks and commands.license is empty by default.', 'ACCEPTED', 'Documented as optional until commands.license is set (R19).', 'docs'],
  ['R3-016', 'Low', '3C heuristic', 'Hotfix detection counts any fix commit touching the same files, including on the same PR; never blocks.', 'ACCEPTED', 'Documented as "reported, not enforced".', 'docs'],
  ['R3-017', 'Low', 'strict install', 'Contributor count used names, not unique e-mails, and counted bots.', 'FIXED', 'Unique e-mails without bots.', 'code review'],
  ['R3-018', 'Low', '3B staleness', 'The steering file stayed editable after approval.', 'FIXED', 'Exempt only for the auto-updated folder map block.', 'R3-018 (2 tests)'],
  ['R3-019', 'Low', 'reviewer role', '"No edit tools" was true only by name (Bash can write).', 'FIXED', 'Wording corrected everywhere.', 'docs'],
  ['R3-020', 'Low', 'commit-msg', 'Any Revert subject with a body line was exempt.', 'FIXED', 'The named commit must exist (hook and gate).', 'R3-020'],
  ['R3-021', 'Info', 'counts', '13 secret patterns claimed, 14 exist.', 'FIXED', 'Guides and report say 14.', 'docs'],
  ['R3-022', 'Info', 'test seams', 'NIYAMSUTRA_GH_JS and GITHUB_API_URL are environment-controlled.', 'ACCEPTED', 'Documented (R18); CI environment comes from the workflow file.', 'docs'],
  ['R3-023', 'Info', 'pre-push', 'HEAD:refs/heads/other passes (same commit).', 'ACCEPTED', 'The same commit is what was gated; no weaker.', '-'],
  ['R3-024', 'Info', 'reports', 'Merging main into a branch makes its report stale.', 'ACCEPTED', 'Documented (R17); re-run the gate.', 'docs'],
  ['R3-025', 'Info', 'strict solo', 'The strict install overwrites an existing requirePlatformReview with off for a solo repo.', 'ACCEPTED', 'The installer prints a note; edit the config when a second reviewer joins.', 'note'],
];

const R = [
  ['R1', 'Approvals, review closures and quality events are records in git, not signatures. A tool without a hook, or a person with write access, can type any name. What holds: the GitHub review that CI reads, plus branch protection on public/paid repositories. On GitHub Free private repositories nothing can force it.'],
  ['R2', 'In the standard profile agent authorship is detected from commit trailers (added automatically in recognised agent shells). Use the strict profile (approval on every branch) to not depend on it.'],
  ['R3', 'Event files are ordered by their own timestamp: a machine with a badly wrong clock can order its events before or after others. Within one machine order is exact.'],
  ['R4', 'Standard profile: a reviewer may equal the commit author (solo developers). Strict + a second contributor turns the separation on.'],
  ['R5', 'Every code change needs one extra "update NiyamSutra report" commit before push (per-branch file, so no cross-PR conflicts).'],
  ['R6', 'Never executed against live services: GitHub Actions, GitLab, Azure runners; the main-watch workflow; `gh` plan detection; `protect --apply`; tracker push. Tested offline: PR-review check and owner check (fake GitHub API), `merge` (fake gh), real hooks and real git pushes.'],
  ['R7', 'The built-in secret scan is heuristic; gitleaks (CI) is deeper; secrets already in history are not removed.'],
  ['R8', 'Scanner binaries are pinned by version and SHA-256 taken from the release at the time of writing (trust on first use for that version).'],
  ['R9', 'The gate executes commands from the repository configuration on developer machines (inherent to running tests); changes are flagged and CI uses the base-branch config.'],
  ['R10', 'The maturity scan reads files, CI text, git history and (with `gh`) repository settings; it cannot see organisation settings or judge test quality.'],
  ['R11', 'Tool file formats for 15 AI tools follow public documentation as known when written; they change. Open each tool once and confirm it lists the rules.'],
  ['R12', 'GitHub plan limits quoted for the Free plan are from public plan documentation known when written and are not verified live.'],
  ['R13', 'Both audits were performed by separate AI reviewer agents (separate sessions, fresh context, no authorship of the code). They are not a substitute for a human security review before use on regulated or high-risk systems.'],
  ['R14', 'Claude Code hooks are advisory (Claude Code only; the agent could use a tool the hook does not match). Other tools have no hook: their rules say the same and CI is the control.'],
  ['R15', 'GitLab and Azure templates have no GitHub-review check, no main-watch and need a manual toolchain step.'],
  ['R16', 'Bot PRs (Dependabot / Renovate) are exempt from branch naming and the ledger approval; they rely on the GitHub review (or on your auto-merge policy).'],
  ['R17', 'Merging main into a branch makes its committed report stale: re-run the gate and commit the report again.'],
  ['R18', 'Test seams NIYAMSUTRA_GH_JS (merge) and GITHUB_API_URL (PR-review check sends GITHUB_TOKEN to that host) are environment-controlled; in CI the environment comes from the workflow file.'],
  ['R19', 'License compliance is optional until commands.license is set; the dependency-review action never blocks (GHAS only).'],
];

const cnt = (arr, i, vals) => vals.map((v) => `${v}: ${arr.filter((f) => f[i] === v).length}`).join(' · ');
const SEVS = ['Critical', 'High', 'Medium', 'Low', 'Info'], STS = ['FIXED', 'MITIGATED', 'ACCEPTED', 'INFO'];
const date = '2026-11-04';

// tiny markdown -> html for CHANGELOG.md and FEEDBACK.md
function md(src) {
  const out = []; let list = false, tbl = [];
  const flush = () => { if (list) { out.push('</ul>'); list = false; } if (tbl.length) { const rows = tbl.filter((r) => !/^\|[\s|-]+\|$/.test(r)).map((r) => r.slice(1, -1).split('|').map((c) => c.trim())); out.push('<table><tr>' + rows[0].map((c) => `<th>${inl(c)}</th>`).join('') + '</tr>' + rows.slice(1).map((r) => '<tr>' + r.map((c) => `<td>${inl(c)}</td>`).join('') + '</tr>').join('') + '</table>'); tbl = []; } };
  for (const l of src.split('\n')) {
    if (/^\|.*\|$/.test(l)) { if (list) flush(); tbl.push(l); continue; }
    if (tbl.length) flush();
    if (/^- /.test(l)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inl(l.slice(2))}</li>`); continue; }
    if (list) flush();
    if (/^### /.test(l)) out.push(`<h4>${inl(l.slice(4))}</h4>`);
    else if (/^## /.test(l)) out.push(`<h3>${inl(l.slice(3))}</h3>`);
    else if (/^# /.test(l)) { /* title skipped */ } else if (l.trim()) out.push(`<p>${inl(l)}</p>`);
  }
  flush();
  return out.join('\n');
}
const changelog = md(fs.readFileSync(path.join(KIT, 'payload/CHANGELOG.md'), 'utf8'));
const feedback = md(fs.readFileSync(path.join(KIT, 'FEEDBACK.md'), 'utf8').replace(/^# .*\n/, ''));
// ---- round 4 (audit of the 1.4.0 additions only: platform questions, tools in use, project review, hooks matrix, document generator)
const F4 = [
  ['R4-001', 'High', 'platform probe / 2B.ci', 'With gh readable and zero GitHub workflows, CI was set to "none"; Jenkins / Azure Pipelines / central CI showed as MISSING.', 'FIXED', 'Zero workflows never means "no CI"; only a declared --ci=none does. Otherwise UNKNOWN with the question.', 'R4-001 review + R4 tests'],
  ['R4-002', 'Medium', 'setup', 'Platform answers (declare/deny/ci/plan/platform) could be saved from an AI agent shell and turn scored checks green.', 'FIXED', 'Those flags are human-only (refuse in an agent shell); printing the questions stays allowed.', 'R4-002'],
  ['R4-003', 'Medium', 'scoring', 'UNKNOWN is excluded from the score, so levels and --min-level could pass while key controls are unverified.', 'FIXED', 'Console shows how many UNKNOWN are excluded; --min-level N fails while a check at that level is UNKNOWN; documented.', 'R4-003 (2 tests)'],
  ['R4-004', 'Medium', 'hooks matrix', 'A dependency named secretlint / conventional-changelog in package.json counted as a hook tool.', 'FIXED', 'Only hook-manager files and the simple-git-hooks / husky blocks are read, never dependency names.', 'R4-004'],
  ['R4-005', 'Medium', 'hooks matrix', '.husky/pre-push and lefthook were never read; push guard showed MISSING.', 'FIXED', 'All .husky files, lefthook and pre-commit configs are read.', 'R4-005'],
  ['R4-006', 'Medium', 'hooks matrix', 'core.hooksPath counted as active for any path ending in .githooks; no executable-bit check although documented.', 'FIXED', 'The path must resolve to this project .githooks; on macOS/Linux the hook must be executable.', 'R4-006'],
  ['R4-007', 'Medium', 'platform probe (GitLab)', 'glab was called without --hostname (self-managed GitLab); ssh:// port parsed into the repo path.', 'ACCEPTED', 'Fixed in code (--hostname, port stripped) but NOT run against a live GitLab: listed under "Not verified".', 'code review'],
  ['R4-008', 'Medium', 'platform probe (GitLab)', 'Any GitLab protected branch counted as "pull requests required".', 'ACCEPTED', 'Only a branch that allows no direct push counts; otherwise unknown with a note. Not run against live GitLab (see Not verified).', 'code review'],
  ['R4-009', 'Medium', 'project review', 'The 8000-entry cap was spent by one huge folder, so docs/ and the API spec were "not found".', 'FIXED', 'Breadth-first with a cap per folder.', 'R4-009'],
  ['R4-010', 'Medium', 'doc new', 'Non-ASCII titles produced an empty slug (-flow.md) and collided.', 'FIXED', 'Fallback to a short hash; heading ids too.', 'R4-010'],
  ['R4-011', 'Medium', 'doc html', 'javascript: / data: links were emitted as live hrefs (click XSS).', 'FIXED', 'Only http(s), mailto, anchors and relative links; images may be data:image only; rel=noopener.', 'R4-011'],
  ['R4-012', 'Medium', 'doc output paths', 'html --out could write outside the project; doc new --out could target .git or .niyamsutra.', 'FIXED', 'Real-path check inside the project, .git and .niyamsutra refused.', 'R4-012'],
  ['R4-013', 'Medium', 'setup --prune', 'prune deleted generated files the user had edited.', 'FIXED', 'A file is deleted only if it equals what the kit would write; edited files are kept and listed.', 'R4-013'],
  ['R4-014', 'Medium', 'tracking', 'A fact going known to unknown (no gh on this machine) was reported as REGRESSED.', 'FIXED', 'The last known state is kept and marked "cannot be checked on this machine now".', 'code review'],
  ['R4-015', 'Low', 'brand', 'marketing.svg / marker.png were taken as the logo.', 'FIXED', 'Anchored names: logo, brand, wordmark, logomark.', 'R4-015'],
  ['R4-016', 'Low', 'brand', 'A symlinked logo could embed a file from outside the repository.', 'FIXED', 'Symlinks are skipped.', 'code review'],
  ['R4-017', 'Low', 'remote URL', 'A password containing @ leaked its tail into the JSON report.', 'FIXED', 'Credentials removed up to the last @ before the path.', 'R4-017'],
  ['R4-018', 'Low', 'setup', 'constructor / toString passed validation; unsafe --docs-dir accepted.', 'FIXED', 'hasOwnProperty checks; docs-dir must be a relative folder inside the project.', 'R4-018'],
  ['R4-019', 'Low', 'doc new', '$& / $\' in a title corrupted the heading.', 'FIXED', 'Replacer function.', 'R4-019'],
  ['R4-020', 'Low', 'project review', 'File names went unsanitised into the context block read by every AI tool.', 'FIXED', 'Paths in the block are reduced to plain characters and length-capped.', 'code review'],
  ['R4-021', 'Low', 'project review', 'The kit own PR template / workflows counted as project documentation.', 'FIXED', 'Kit files (by manifest hash) are excluded. The review itself still needs a human to confirm the context text.', 'R4-021'],
  ['R4-022', 'Low', '1A.platform', 'Done without a plan although the plan decides which controls exist.', 'FIXED', 'UNKNOWN until the plan is given (for platforms that have plans).', 'code review'],
  ['R4-023', 'Low', 'upgrade', 'A config without a tools list was not backfilled; a wrong type crashed.', 'FIXED', 'Detected tools are written; non-array repaired.', 'R4-023'],
  ['R4-024', 'Low', 'monorepo', 'Tool detection only looks inside the install folder.', 'ACCEPTED', 'The installer prints a note to run setup --tools.', '-'],
  ['R4-025', 'Low', 'facts', 'Nested node_modules counted as source.', 'FIXED', 'Excluded at any depth.', 'code review'],
  ['R4-026', 'Info', 'platform probe', 'Any host with "github" is treated as GitHub; public repos labelled plan free; a pull_request ruleset counts as required reviews without checking the approval count.', 'ACCEPTED', 'Documented as detection limits; declared answers can correct them.', 'docs'],
  ['R4-027', 'Info', 'tests', 'Some new tests were vacuous (|| true, tautologies); no tests for several risk cases.', 'FIXED', 'Vacuous tests replaced; regression tests for R4-002/003/004/005/006/009/010/011/012/013/015/017/018/019/021/023 added.', 'tests/selftest14.mjs'],
];
// ---- round 5 (separate-session AI review of the 1.5.0 additions only: agentic platforms, customTools, export, one-click setup)
const F5 = [
  ['R5-001', 'High', 'customTools path guard', 'The guard was bypassed by ./.git/hooks/x, .niyamsutra/./scripts, a trailing dot or space (Windows), and never covered .niyamsutra/src or .claude/settings.json: a committed config edit could make gen write hooks or overwrite the kit source.', 'FIXED', 'Paths are checked segment by segment (no empty, ., .., trailing dot/space, : ~ * ? " < > |); .git, .githooks, .github, .niyamsutra, node_modules, .claude/settings*, package.json, .gitignore, CODEOWNERS ... are denied; every generated file must still resolve inside the project after symlinks.', 'R5-001 (16 tests)'],
  ['R5-002', 'High', 'one-click report opener (Windows)', 'cmd /c start passed a folder name with & through cmd, so a hostile folder name could start a program.', 'FIXED', 'No shell any more: explorer.exe with the path as one argument.', 'code review (Windows shell behaviour reproduced by the reviewer)'],
  ['R5-003', 'Medium', 'one-click', 'With no argument in a terminal the current folder (for example the home folder) became the target and "Go?" defaulted to yes.', 'FIXED', 'The current folder is offered only if it is a project or holds projects; otherwise the folder is asked for; without a terminal a folder is required.', 'R5-003'],
  ['R5-004', 'Medium', 'one-click', 'Without a terminal and without --yes it answered "Go?" with yes.', 'FIXED', 'Prints the plan and exits 1; --yes or --dry-run are explicit.', 'R5-004'],
  ['R5-005', 'Medium', 'one-click / install', '--tools was ignored when the project already had a config (plan said Claude, config stayed agents); an agents-only project was reported as Antigravity.', 'FIXED', 'The plan shows the config tools unless --tools is given; a different choice is applied with setup --tools; .agents alone no longer means Antigravity.', 'R5-005 (2 tests)'],
  ['R5-006', 'Medium', 'install / scan / one-click', 'A copy of the kit next to the projects was treated as a project and installed into.', 'FIXED', 'isKit(): never listed, install refuses it.', 'R5-006 (2 tests)'],
  ['R5-007', 'Medium', 'gen', 'gen --check never converged when .niyamsutra/src had CRLF line endings.', 'FIXED', 'Generated text is normalised before it is compared and written.', 'R5-007'],
  ['R5-008', 'Medium', 'gen', 'Two spellings of one path (./AGENTS.md, case) defeated the duplicate check: endless drift.', 'FIXED', 'Entries are keyed by normalised, case-insensitive path.', 'R5-008'],
  ['R5-009', 'Medium', 'gen / doctor', 'customTools that is not a list crashed gen and doctor before the BAD line.', 'FIXED', 'Only a list is read; doctor validates before anything else.', 'R5-009'],
  ['R5-010', 'Low', 'tool commands', 'The CrewAI call text showed the dashed name; the YAML key uses underscores.', 'FIXED', '{S_} placeholder for snake_case.', 'R5-010'],
  ['R5-011', 'Low', 'install', 'An upgraded project never got the LF line-ending lines for the new folders.', 'FIXED', 'Missing lines are appended individually, once.', 'R5-011'],
  ['R5-012', 'Low', 'gen front matter', 'Values with ": ", " #" or a leading [ { * were written unquoted (broken YAML).', 'FIXED', 'Such values are quoted; plain values are written as before.', 'R5-012 (2 tests)'],
  ['R5-013', 'Low', 'CrewAI YAML', 'Skill folder names such as "no" or "a b: c" gave invalid unquoted keys.', 'FIXED', 'Keys that are not plain lowercase words are quoted.', 'code review'],
  ['R5-014', 'Low', 'export', 'A refused target left earlier targets rewritten; the zip could overwrite a foreign file; the human-only check ran after writing; --out that is a file gave a stack trace.', 'FIXED', 'All targets are checked first; the zip lives inside the folder export owns; human-only is checked first; friendly error.', 'R5-014 (3 tests)'],
  ['R5-015', 'Low', 'export --install', 'The containment check was lexical: a symlink inside ~/.kiro/crew/skills would be written through.', 'FIXED', 'The real path of the destination folder must stay inside the Crew skills folder.', 'code review (symlink case not exercised on Windows: needs privileges)'],
  ['R5-016', 'Low', 'all-projects overview', 'Report links were not URL-encoded (a#b, a%b).', 'FIXED', 'Each path segment is encoded.', 'R5-016'],
  ['R5-017', 'Low', 'gen / prune', 'Removing a customTools entry leaves its generated files; merge rewrites a CRLF AGENTS.md as LF.', 'ACCEPTED', 'Documented limit: delete the files by hand (they carry the GENERATED banner).', 'documented'],
  ['R5-018', 'Low', 'one-click', '"fully set up" ignored doctor BAD items.', 'FIXED', 'Wording is "installed and scanned"; BAD items are listed as "to fix".', 'code review'],
  ['R5-019', 'Low', 'docs', 'CHANGELOG said every new tool is detected by detectTools; Kiro Crew and a bare GEMINI.md are not.', 'FIXED', 'Text corrected to what the code does.', 'doc review'],
];
// ---- round 6 (separate-session AI review of the 1.6.0 additions only: guard, memory, egress, redact, release, upgrade, config, ops, second opinion, skills)
const F6 = [
  ['R6-001', 'High', 'guard (deny list)', 'Wrappers hid the delete: bash -c, powershell -Command, cmd /c, eval, newlines, subshells, /bin/rm, env/time, escaped quotes, rm -rf "/" (quoted target only reached ask).', 'FIXED', 'The guard now lexes the command like a shell (quotes, newlines, ; && | &, subshells), looks inside shell/PowerShell/cmd/eval strings, strips wrappers and paths, unquotes targets, normalises .. and judges each segment.', 'R6-001 (42 commands)'],
  ['R6-002', 'High', 'redact / second-opinion', 'Lines over 4000 characters were skipped: a secret at the end of a long line was sent to the other agent and missed by redact.', 'FIXED', 'Long lines are scanned in overlapping windows; the whole diff is scanned before truncation.', 'R6-002'],
  ['R6-003', 'High', 'config / state protection', 'config set guard \'{"careful":false}\' bypassed the human-only key check; budget.json and .git/niyamsutra were editable by Write/Edit/shell.', 'FIXED', 'An agent may set only deploy, docs, project (top-level rule, so parent keys cannot smuggle children); budget.json and .git/niyamsutra are protected from Write/Edit and shell writes.', 'R6-003 (3 tests)'],
  ['R6-004', 'High', 'freeze', 'An agent could move or widen a freeze (guard freeze other --also .); the ask was judged before the freeze.', 'FIXED', 'Changing an existing freeze is human-only; --also may not be the project root; freeze is evaluated before the ask.', 'R6-004 (3 tests)'],
  ['R6-005', 'Medium', 'learn export / retro --out', 'Could overwrite hooks, Claude settings or kit files (and on Windows bypass the inside-project check).', 'FIXED', 'One safeOut(): inside the project, never a control or evidence file.', 'R6-005'],
  ['R6-006', 'Medium', 'guard with a broken config', 'A broken niyamsutra.config.json made the Bash hook crash (non-blocking exit 1): careful and freeze off.', 'FIXED', 'The guard treats an unreadable config as careful on; the never-allowed list does not need the config.', 'R6-006'],
  ['R6-007', 'Medium', 'freeze (shell)', 'False denies (quoted target, cd, copy source, /dev); misses (dd of=, curl -o, PowerShell writes); symlink/junction and worktree state.', 'FIXED', 'Quoted targets, cd and copy sources handled; dd/curl/wget/PowerShell targets judged; real paths of the nearest existing ancestor compared; state in the git common dir.', 'R6-007 (2 tests)'],
  ['R6-008', 'Medium', 'careful (safe cleanups)', 'rm -rf node_modules/.. and dist/../src were treated as safe cleanups; /etc, /usr, ../.. only asked.', 'FIXED', 'Targets are normalised before the safe-folder test; system folders and ../.. are never allowed.', 'R6-008'],
  ['R6-009', 'Medium', 'canary / benchmark', 'Redirects were followed to any origin without consent or receipt (SSRF-like); skills put --yes in the command.', 'FIXED', 'Redirects are followed only inside the original origin; skills say --yes only after the person agrees.', 'R6-009'],
  ['R6-010', 'Medium', 'release', 'Unparsable VERSION became 0.0.1; the section landed above [Unreleased]; placeholder text was released; CRLF files got mixed endings.', 'FIXED', 'Stops on an unparsable VERSION; inserted after [Unreleased]; placeholder fragments refused; the file keeps its line endings.', 'R6-010 (3 tests)'],
  ['R6-011', 'Medium', 'gen --budget', 'A deleted or corrupt budget file silently reset the ceilings; descriptions over 260 were not checked on the first run, in gen --check or doctor.', 'FIXED', 'A corrupt file fails; the limit is checked in all three places.', 'R6-011 (2 tests)'],
  ['R6-012', 'Medium', 'redact', 'A missing base branch gave "nothing found"; US phone numbers not found; --block documented but unused; ignore list undocumented.', 'FIXED', 'Missing base fails; US phone pattern; --block removed from the docs; the ignore list is documented.', 'R6-012 (2 tests)'],
  ['R6-013', 'Medium', 'Bash hook (human-only and DROP DATABASE checks)', 'Prose that mentioned a human-only command or DROP DATABASE (commit message, grep, heredoc) was blocked.', 'FIXED', 'Checks run on the command word and its real arguments, with prose strings and heredoc bodies blanked; wrappers are still expanded.', 'R6-013 (2 tests)'],
  ['R6-014', 'Medium', 'egress log', 'Removing the newest receipts (or all) was not detected; the claim "edited or removed" was too strong.', 'ACCEPTED', 'Docs now say a deletion in the middle or an edit breaks the chain; cutting off the newest receipts is not detected. The log is forensic, not tamper-proof.', 'documented'],
  ['R6-015', 'Low', 'guard (flags)', '--force and -Force were read as recursive flags.', 'FIXED', 'Flags are read per command (rm -r/-R/--recursive, Remove-Item -Recurse, rd /s).', 'R6-001 table'],
  ['R6-016', 'Low', 'second-opinion', 'A greedy regex failed on answers like "[...] (see [1])" after the diff was already sent; the file field was unvalidated.', 'FIXED', 'First well-formed array of objects; file path sanitised.', 'R6-016'],
  ['R6-017', 'Low', 'benchmark / canary files', 'Long URLs differing in the query shared a baseline file; canary reports overwrote on the same day.', 'FIXED', 'Baseline name includes a hash of the URL; canary report names include the time.', 'R6-017'],
  ['R6-018', 'Low', 'health', 'A failing test gave a score and exit 0; fast and full runs shared one trend.', 'FIXED', 'Exit 1 when any check fails; trend compares like with like.', 'R6-018'],
  ['R6-019', 'Low', 'memory', 'Tags and files were not scanned; cards and national ids were accepted; learnings could not be redacted.', 'FIXED', 'All fields scanned; cards/ids refused (emails allowed); learn redact (human).', 'R6-019 (2 tests)'],
  ['R6-020', 'Low', 'upgrade', 'Runs the kit folder\'s code (installer, migrations) without warning; gen failure ignored; --min-version not validated.', 'FIXED', 'Documented in the command and the guide; gen failure exits 1; --min-version validated. Running a kit you do not trust remains the person\'s decision.', 'R6-020'],
  ['R6-021', 'Low', 'config set / migration', 'Setting inside a list silently dropped the value; migration had dead code and no BOM handling.', 'FIXED', 'Refused with a message; migration cleaned.', 'R6-021'],
];
// ---- round 7 (separate-session AI review of the 1.7.0 additions only: browse, brain, security, queue, upgrade channels, many-project reports, 14 skills)
const F7 = [
  ["R7-001","High","upgrade","upgrade --yes ran in an AI agent shell although the skill and guide said agents are refused; with --git it runs a downloaded installer and migrations.","FIXED","upgrade --yes is human-only in the command itself (not only in the Claude Bash hook), so every AI tool is covered.","R7-001"],
  ["R7-002","High","queue","After the first merge, update-branch gives the next PR a new head commit; the gatekeeper wants an approval on the CURRENT head, so the train stopped at the second PR on real GitHub (the fake gh hid it).","ACCEPTED","The stop is correct (an old approval must not carry over) and is now explained: \"approve it again, or run the train with --no-update\". --no-update added. Not run against live GitHub.","documented + tests"],
  ["R7-003","High","browse eval","The word deny-list was bypassed with string tricks (document[\"coo\"+\"kie\"], window[\"local\"+\"Storage\"]); cookies and storage could be read, or sent out with new Image().src.","FIXED","eval is read-only by an allow-list: only DOM-reading names, no assignments, no [..] access, no template strings or comments.","R7-003 (2 tests)"],
  ["R7-004","Medium","browse goto / click","A redirect or a link click took the browser to a remote site with no --yes, no allowed-hosts check and no receipt.","FIXED","Every page (document) request is intercepted: a non-local site is refused unless the command carried --yes and the host is allowed; a receipt is written before it continues.","R7-004 (3 tests)"],
  ["R7-005","Medium","browse history / flow save","The command history kept fill values (even refused password fills) and flow save copied them into committed files.","FIXED","History is written only after a command worked; a fill holding personal data or a secret is stored as {{value}}; flow save refuses steps that still contain one; flow clear added.","R7-005 (2 tests)"],
  ["R7-006","Medium","browse start / stop","After a reboot the saved pid could belong to another program, which stop or start then force-killed.","FIXED","The browser is killed only while its debugging port still answers.","review (reproduction needs a reboot)"],
  ["R7-007","Medium","retro / health --folder","Ran the installed scripts and configured commands of every repository in a folder, including an untrusted one, without asking.","FIXED","Needs --yes and a person (human-only); the command says what it will run.","R7-007 (2 tests)"],
  ["R7-008","Medium","retro / health --folder","The overview was written next to the other projects, outside this project, and could overwrite a file there.","FIXED","It is written to .niyamsutra/reports/ inside this project (or a safe --out).","R7-008"],
  ["R7-009","Medium","browse / security / upgrade","--yes is a flag the agent types itself; the skills implied a control that does not exist.","ACCEPTED","Skills now say the person's yes comes in chat BEFORE the flag is typed and that the kit cannot tell who typed it; a receipt is always written; allowedHosts fixes the host list.","documented"],
  ["R7-010","Low","doc pdf","A failing run (bad --out, no browser) left the temporary HTML file in the project.","FIXED","The target is checked first and the temporary file is removed on every exit path.","review"],
  ["R7-011","Low","upgrade --git","The temporary clone leaked on every error exit after cloning.","FIXED","Removed by an exit hook.","R7-011"],
  ["R7-012","Low","doc pdf","The extension regexes did not escape the dot, so build.cmd was treated as Markdown.","FIXED","Escaped.","review"],
  ["R7-013","Low","browse pdf","The file URL was built by hand; # or % in a folder name loaded the wrong file.","FIXED","pathToFileURL.","R7 doc pdf test"],
  ["R7-014","Low","browse console / network / history","URLs with tokens (access_token=...) were stored and shown in full.","FIXED","Token-like query values are masked before they are stored or printed.","R7-014"],
  ["R7-015","Low","queue","A PR with no CI checks made the wait loop run for the full time limit.","FIXED","After three polls with no checks reported, it stops waiting (the gatekeeper still demands the named checks).","review"],
  ["R7-016","Low","queue / skill / guide","\"Rebased on the new main\" was wrong: update-branch merges the base into the branch.","FIXED","Text says \"brought up to date\".","doc review"],
  ["R7-017","Low","browse flow","Parameter replacement matched substrings (id inside userid) and saved steps dropped flags such as --full.","FIXED","Exact parameter names; the flags that change the result are recorded and replayed.","R7-017 (2 tests)"],
  ["R7-018","Low","browse WebSocket client","The buffer was copied on every chunk (quadratic for a full-page screenshot).","FIXED","Chunks are joined once per message.","review + screenshot test"],
];
const mit = [...F, ...F2, ...F3, ...F4, ...F5, ...F6, ...F7].filter((f) => f[4] === 'MITIGATED');
const row = (f, extra = '') => `<tr data-sev="${f[1]}" data-st="${f[4]}"><td><b>${f[0]}</b></td><td><span class="t ${f[1]}">${f[1]}</span></td><td>${inl(f[2])}</td><td>${inl(f[3])}</td>${extra}<td><span class="t ${f[4]}">${f[4]}</span></td><td>${inl(f[5])}</td><td>${inl(f[6])}</td></tr>`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiyamSutra Audit Report v${VERSION}</title><style>
:root{--bg:#f6f7f9;--fg:#15171a;--card:#fff;--mut:#5b6470;--line:#e3e6ea;--acc:#2457d6;--code:#eef1f5;--ok:#0a7d3b;--warn:#a15c00;--bad:#c4261d}
@media(prefers-color-scheme:dark){:root{--bg:#0f1115;--fg:#e8eaed;--card:#171a20;--mut:#9aa3af;--line:#262b33;--acc:#7da2ff;--code:#1f242c;--ok:#3ddc84;--warn:#f5b041;--bad:#ff6b61}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15.5px/1.6 system-ui,Segoe UI,sans-serif}main{max-width:1200px;margin:0 auto;padding:24px 16px 80px}
h1{margin:0}h2{margin:42px 0 8px;padding-bottom:6px;border-bottom:2px solid var(--line)}h3{margin:18px 0 4px}h4{margin:10px 0 2px}.mut{color:var(--mut)}code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.9em}
table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px;display:block;overflow-x:auto}th,td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}th{background:var(--code);position:sticky;top:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:14px 0}.card.warn{border-left:5px solid var(--warn)}.kpis{display:flex;flex-wrap:wrap;gap:12px}.kpi{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 16px;min-width:140px}.kpi b{font-size:24px;display:block}
.t{font:700 11px/1 ui-monospace,monospace;padding:3px 6px;border-radius:5px;color:#fff;background:var(--mut);white-space:nowrap}.t.Critical,.t.bad{background:var(--bad)}.t.High{background:#d9480f}.t.Medium,.t.warn{background:var(--warn)}.t.Low{background:var(--acc)}.t.FIXED,.t.ok{background:var(--ok)}.t.MITIGATED{background:var(--warn)}
@media(prefers-color-scheme:dark){.t{color:#0f1115}}.filters{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.filters button{border:1px solid var(--line);background:var(--card);color:var(--fg);padding:3px 10px;border-radius:99px;cursor:pointer;font:inherit;font-size:13px}.filters button[aria-pressed=true]{background:var(--acc);color:#fff;border-color:var(--acc)}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 20px}nav a{color:var(--acc);text-decoration:none;border:1px solid var(--line);background:var(--card);padding:3px 10px;border-radius:99px;font-size:13.5px}
.sig td{height:42px}</style></head><body><main>
<h1>NiyamSutra AI - AI-Assisted Review Report</h1>
<p class="mut">Kit version <b>${VERSION}</b> · report date ${date} · covers seven AI-assisted review rounds (round 4 = the 1.4.0 additions, round 5 = 1.5.0, round 6 = 1.6.0, round 7 = the 1.7.0 additions only). The 1.8.0 and 1.9.0 additions (security report 2, browse a11y / motion / vitals, doc docx, eval, tune, trace, cleanroom, brain related, deploy check, doc drift, linkcheck, design contrast, brain pack) have automated tests but have NOT had a separate review round yet · supersedes the v1.8.0 / v1.1.0 editions · next review: on every minor/major release or when a Critical/High feedback item is accepted</p>
<nav><a href="#control">Document control</a><a href="#summary">Summary</a><a href="#method">Scope &amp; method</a><a href="#findings">Round 1 (${F.length})</a><a href="#round2">Round 2 (${F2.length})</a><a href="#round3">Round 3 (${F3.length})</a><a href="#round4">Round 4 (${F4.length})</a><a href="#round5">Round 5 (${F5.length})</a><a href="#round6">Round 6 (${F6.length})</a><a href="#round7">Round 7 (${F7.length})</a><a href="#open">What is NOT fully closed</a><a href="#trace">Traceability (${T.length})</a><a href="#residual">Residual risk</a><a href="#unverified">Not verified</a><a href="#versioning">Versioning</a><a href="#changelog">Changelog</a><a href="#feedback">Feedback log</a><a href="#signoff">Sign-off</a></nav>

<h2 id="control">1. Document control</h2>
<table><tr><th>Item</th><th>Value</th></tr>
<tr><td>Subject</td><td>NiyamSutra kit (Agentic SDLC, Levels 1A-3C): installer, scripts, constitution, skills, agents, templates, CI templates, hooks, generated tool files, user guides, copy-paste folders</td></tr>
<tr><td>Version</td><td><b>${VERSION}</b> (round 1 audited the pre-1.0.0 build, round 2 audited 1.1.0, round 3 audited 1.2.0; ${VERSION} contains all fixes)</td></tr>
<tr><td>Auditors</td><td>AI reviewer sessions (not a third-party or human audit): separate agents (one per round) in separate sessions with fresh context, no authorship of the code, read-only access, told to report without softening. Rounds 2 and 3 also re-tested every earlier claim and the author's own audit statuses and test claims.</td></tr>
<tr><td>Remediation</td><td>Author agent; every finding re-tested (section 4/4b and <code>node tests/selftest.mjs</code>)</td></tr>
<tr><td>Verification</td><td>${TESTS} automated checks pass, including regression tests per fixed finding, real git hooks, real <code>git push</code> to a bare remote, sub-folder install, upgrade, CRLF, ledger corruption, a fake GitHub API and a fake <code>gh</code></td></tr>
<tr><td>Status</td><td>Released. <b>Human sign-off pending</b> (section 12). Items not executable offline are in section 8.</td></tr>
<tr><td>Related files</td><td><code>CHANGELOG.md</code> · <code>FEEDBACK.md</code> · <code>VERSION</code> · <code>NiyamSutra-Developer-Guide.html</code> · <code>GETTING-STARTED.html</code></td></tr></table>

<h2 id="summary">2. Executive summary</h2>
<div class="card warn"><b>Read this first.</b> Every review in this document was done by AI agents in separate sessions, not by a third-party auditor or a person. Version numbers 1.x below are internal pre-release builds; the first public release is 0.1.0.</div>
<div class="kpis"><div class="kpi"><b>${F.length + F2.length + F3.length + F4.length + F5.length + F6.length + F7.length}</b>findings in 7 rounds</div><div class="kpi"><b>${[...F, ...F2, ...F3, ...F4, ...F5, ...F6, ...F7].filter((f) => f[4] === 'FIXED').length}</b>fixed</div><div class="kpi"><b>${mit.length}</b>mitigated (limits stated)</div><div class="kpi"><b>${[...F, ...F2, ...F3, ...F4, ...F5, ...F6, ...F7].filter((f) => f[4] === 'ACCEPTED' || f[4] === 'INFO').length}</b>accepted / info</div><div class="kpi"><b>${TESTS}</b>tests passing</div><div class="kpi"><b>${T.length}</b>requirement items traced</div></div>
<p class="mut">Round 1 - ${cnt(F, 1, SEVS)}. Status - ${cnt(F, 4, STS)}.<br>Round 2 - ${cnt(F2, 1, SEVS)}. Status - ${cnt(F2, 4, STS)}.<br>Round 3 - ${cnt(F3, 1, SEVS)}. Status - ${cnt(F3, 4, STS)}.<br>Round 4 (1.4.0 additions) - ${cnt(F4, 1, SEVS)}. Status - ${cnt(F4, 4, STS)}.<br>Round 5 (1.5.0 additions) - ${cnt(F5, 1, SEVS)}. Status - ${cnt(F5, 4, STS)}.<br>Round 6 (1.6.0 additions) - ${cnt(F6, 1, SEVS)}. Status - ${cnt(F6, 4, STS)}.<br>Round 7 (1.7.0 additions) - ${cnt(F7, 1, SEVS)}. Status - ${cnt(F7, 4, STS)}.</p>
<div class="card"><b>What the audits found.</b> Round 1: the kit worked as a convention and report toolkit but was <i>not</i> "no bypass" (self-attested controls, silent-pass paths, corrupt ledgers read as empty, red-or-empty CI, sub-folder and CRLF failures, copy-paste overwrites, stale docs). Round 2 found that of the round-1 fixes 26 were fully closed, 11 only partly, 3 unverifiable, and that new code (event ledgers, strict profile, hooks, installer upgrade) had ${F2.filter((x) => x[1] === 'High').length} High and ${F2.filter((x) => x[1] === 'Medium').length} Medium problems of its own. Round 3 re-tested those fixes: of the 30, 22 were fully closed and 7 only partly (develop pushes, report-folder collisions, a ReDoS in the new secret detector, a manifest self-exemption, a quote bypass created by an earlier fix), and it found 25 more problems (4 High) in the newest code, plus over-claims in this report and the changelog. All are fixed or stated in ${VERSION}; the verdicts of all rounds were not softened here. Lesson: each round's new code is where the next round's defects are, so no round is labelled "final".</div>
<div class="card warn"><b>Is it "100%"? No, and it should not be claimed.</b> ${mit.length} findings are MITIGATED, not closed, because closing them is outside what code in a repository can do: (1) a typed approval is not a signature and tools without hooks cannot be stopped, so the real control is a platform one (branch protection + the GitHub review CI reads), which a <b>GitHub Free private repository does not have</b>; (2) agents without a hook cannot be restrained from using a shell; (3) GitLab/Azure/real-runner behaviour was never executed; (4) opt-in strictness: the <b>strict profile</b> closes AUD-003, AUD-008 and AUD-028 completely, the standard profile keeps them as warnings so the kit stays adoptable on day one. Section 5 lists each one with the exact reason and the owner action that closes it.</div>
<div class="card warn"><b>Still honest:</b> ${mit.length} findings remain mitigated, not closed. The audit report lists each one with the reason and the action that closes it. The reviews were AI-assisted, not a third-party audit.</div>
<p><b>Coverage statement.</b> All ${T.length - T.filter((t) => t[0] === 'EX').length} listed sub-items of 1A-3C plus ${T.filter((t) => t[0] === 'EX').length} extra requirements are mapped to a concrete deliverable in section 7. "100% mapped" is true; "100% enforced by machine" is not and cannot be: ${T.filter((t) => t[3] === E.GUIDE).length} items are, by their nature, guidance plus human review (architecture, naming, logging, test kinds ...), ${T.filter((t) => t[3] === E.MANUAL).length} are manual logs (post-merge escapes), ${T.filter((t) => t[3] === E.PLAT).length} depend on the hosting platform plan.</p>

<h2 id="method">3. Scope, method and independence</h2>
<ul><li><b>Separation (this is not independence in the audit-firm sense):</b> each round was run by a separate agent that did not write the code, started with an empty context, was told to trust nothing in the documentation, and could not edit the kit. The author did not influence the findings; none was removed. Round 2 additionally audited the author's own claims and statuses.</li>
<li><b>Method:</b> traceability of every requirement sub-item; full code review of scripts, installer, hooks and CI; execution of the self-test plus 15+ (round 1) and many more (round 2) adversarial experiments in temporary repositories (empty repo, detached HEAD, shallow clone, corrupt ledgers, CRLF clone, sub-folder install, existing settings/CLAUDE.md/.gitignore, re-install, hook bypass matrix, path traversal, stale coverage, deleted tests, secrets in .env/URLs/JSON/YAML, ledger deletion, push of another branch, clock ties, upgrade flows); review of every skill, agent, template and constitution file against the CLI that exists; accuracy check of every claim in the guides.</li>
<li><b>Remediation rule:</b> every finding was assessed on its evidence, not on the auditor's authority; each fix has an automated test where the behaviour can be tested offline.</li></ul>

<h2 id="findings">4. Round 1 findings (audit of the pre-1.0.0 build) - final status in ${VERSION}</h2>
<p class="mut">Status: <b>FIXED</b> closed and tested · <b>MITIGATED</b> risk reduced, limit stated · <b>ACCEPTED</b> deliberately unchanged · <b>INFO</b> no action. "Round-2 re-test" is what the second auditor found when it tried to reproduce the problem.</p>
<div class="filters" id="flt"></div>
<table id="ft"><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding (what the auditor proved)</th><th>Round-2 re-test</th><th>Status</th><th>Resolution in ${VERSION}</th><th>Proof</th></tr>
${F.map((f) => row(f, `<td>${inl(V2[f[0]] || '')}</td>`)).join('\n')}
</table>

<h2 id="round2">4b. Round 2 findings (audit of 1.1.0) - all handled in ${VERSION}</h2>
<table><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Round-3 re-test</th><th>Status</th><th>Resolution</th><th>Proof</th></tr>
${F2.map((f) => row(f, `<td>${inl(V3[f[0]] || '')}</td>`)).join('\n')}
</table>

<h2 id="round3">4c. Round 3 findings (audit of 1.2.0) - all handled in ${VERSION}</h2>
<table><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Status</th><th>Resolution</th><th>Proof</th></tr>
${F3.map((f) => row(f)).join('\n')}
</table>
<h2 id="round4">4d. Round 4 findings (audit of the 1.4.0 additions only) - all handled in ${VERSION}</h2>
<p class="mut">Scope: platform questions, tools in use, project review, hooks matrix, document generator, scan guide. The auditor ran its own experiments with a fake gh; glab and live GitHub Enterprise could not be exercised.</p>
<table><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Status</th><th>Resolution</th><th>Proof</th></tr>
${F4.map((f) => row(f)).join('\n')}
</table>

<h2 id="round5">4e. Round 5 findings (separate-session AI review of the 1.5.0 additions only) - all handled in ${VERSION}</h2>
<p class="mut">Scope: new tools (Grok Build, OpenCode, Gemini CLI, Goose, Kiro Crew, CrewAI), customTools, export (Cowork plugin and zip, Kiro Crew, prompts), one-click setup, install --all. The reviewer reproduced each finding in temporary folders; it did not open the real tools and could not run the human-only install.</p>
<table><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Status</th><th>Resolution</th><th>Proof</th></tr>
${F5.map((f) => row(f)).join('\n')}
</table>

<h2 id="round6">4f. Round 6 findings (separate-session AI review of the 1.6.0 additions only) - all handled in ${VERSION}</h2>
<p class="mut">Scope: guard (careful/freeze) and its hooks, memory, egress, redact, release, upgrade, config, canary/benchmark, second opinion, the 29 new skills. The reviewer reproduced each finding in temporary folders on Windows; it could not test real Claude Code hook handling or the real Codex/Gemini CLIs.</p>
<table><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Status</th><th>Resolution</th><th>Proof</th></tr>
${F6.map((f) => row(f)).join('\n')}
</table>

<h2 id="round7">4g. Round 7 findings (separate-session AI review of the 1.7.0 additions only) - all handled in ${VERSION}</h2>
<p class="mut">Scope: the browser engine, brain, security report, merge queue, upgrade channels, many-project reports, doc pdf and the 14 new skills. The reviewer reproduced most findings in temporary folders on Windows; it did not run the browser on macOS or Linux, did not run the queue against live GitHub, and did not check what a PDF render fetches.</p>
<table><tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Status</th><th>Resolution</th><th>Proof</th></tr>
${F7.map((f) => row(f)).join('\n')}
</table>

<h2 id="open">5. What is NOT fully closed, and what closes it</h2>
<table><tr><th>ID</th><th>Why it stays MITIGATED</th><th>Owner action that closes it</th></tr>
${mit.map((f) => `<tr><td><b>${f[0]}</b></td><td>${inl(f[5])}</td><td>${{ 'AUD-002': 'Public or paid repo + <code>protect --apply</code> (required reviews); or move to GitLab/Azure DevOps policies.', 'AUD-003': 'Install with <code>--profile=strict</code>.', 'AUD-007': 'Run the workflow once on a real runner; add your toolchain to the GitLab/Azure files.', 'AUD-008': 'Install with <code>--profile=strict</code> (or set <code>strict: true</code>).', 'AUD-022': 'Rely on CI + branch protection; accept the hook as a convenience.', 'AUD-026': 'Keep CODEOWNERS on <code>.niyamsutra/</code> and <code>.github/</code>.', 'AUD-027': 'Use Claude Code agents for restricted roles; others follow the written rules.', 'AUD-028': 'Install with <code>--profile=strict</code> or set <code>artifacts.required</code>.', 'R2-015': 'Same as AUD-022.', 'R2-015b': '', 'R2-019': 'Add toolchain steps; use platform approvals on GitLab/Azure.', 'R2-021': 'Keep developer clocks synchronised (NTP).' }[f[0]] || '-'}</td></tr>`).join('\n')}
</table>

<h2 id="trace">7. Requirement traceability (every item of 1A-3C)</h2>
<p class="mut">Enforcement classes: <b>${E.CODE}</b> (a script blocks or records it) · <b>${E.CMD}</b> (the gate runs the command you configure; auto-detected for your stack) · <b>${E.GUIDE}</b> (skill/constitution tells the AI, checklist and reviewer check it; no script can judge it) · <b>${E.MANUAL}</b> (a person logs it) · <b>${E.PLAT}</b> (depends on the hosting plan; workarounds provided).</p>
<table><tr><th>Req</th><th>Item</th><th>Delivered by</th><th>Enforcement</th></tr>
${T.map((t) => `<tr><td><b>${t[0] === 'EX' ? 'Extra' : t[0]}</b></td><td>${inl(t[1])}</td><td>${inl(t[2])}</td><td>${t[3]}</td></tr>`).join('\n')}
</table>

<h2 id="residual">6. Residual risk and accepted limitations</h2>
<table><tr><th>ID</th><th>Residual risk</th></tr>${R.map((r) => `<tr><td><b>${r[0]}</b></td><td>${inl(r[1])}</td></tr>`).join('')}</table>

<h2 id="unverified">8. Not verified</h2>
<ul><li><b>1.6.0:</b> how real Claude Code treats the "ask" JSON printed by the Bash hook in every version; the real <code>codex exec -</code> and <code>gemini -p</code> invocations (tested with a fake agent); behaviour on macOS/Linux (the review and the tests ran on Windows with Node 24); the guard is pattern/parse based and cannot see inside scripts. Nothing has run on a real CI runner.</li><li><b>1.5.0 vendor file layouts:</b> Kiro Crew (project level; its documented skills folder is <code>~/.kiro/crew/skills</code>), Grok Build <code>.grok/skills</code>, OpenCode <code>.opencode/agents|commands</code>, Gemini CLI <code>.gemini/commands/*.toml</code>, Goose <code>.goose/recipes</code> and <code>.goosehints</code>, CrewAI YAML keys, the Cowork plugin manifest and Kiro <code>#name</code> calls follow vendor documentation found by web search. None was opened in the real tool. "GrokBot" is not a product I could confirm; <code>customTools</code> covers it. The macOS <code>.command</code> exec bit and PowerShell execution policy were not tested.</li><li><b>1.4.0 platform probe:</b> the <code>gh</code> reads (rulesets, workflows, code scanning, alerts) were exercised only with a fake <code>gh</code>; the <code>glab</code> reads (GitLab, incl. self-managed <code>--hostname</code>) and any GitHub Enterprise Server host were never run. Declared answers are labelled "declared, not verified".</li><li>Execution on real GitHub Actions runners, GitLab CI and Azure Pipelines; <code>gh</code>-dependent commands against a live repository (<code>protect --apply</code>, plan detection in <code>maturity</code>) and the main-watch workflow. The PR-review check, the owner check and <code>merge</code> ARE tested offline with a fake GitHub API and a fake <code>gh</code>.</li><li>Tracker push (<code>artifact push --yes</code>) against real Jira/Redmine.</li><li>macOS and Linux execution (tests ran on Windows 11 with Git Bash); POSIX shell wrappers were read, not run; Node versions below 22 (not supported).</li><li>The live behaviour of each AI tool when it loads the generated files; the environment variable names that Cursor, Gemini, Kiro and Codex set in their shells (the hook also honours <code>NIYAMSUTRA_AI=1</code>).</li><li>GitHub plan limits (Free private repository: no branch protection, no CodeQL/secret scanning/dependency-review, 2,000 Actions minutes) are quoted from public documentation, not tested.</li></ul>

<h2 id="versioning">9. Versioning and change control</h2>
<ul><li><b>Scheme:</b> SemVer. PATCH = bug/doc fix, nothing you must react to. MINOR = new features or checks that are off by default or only warn, or a compatible storage change. MAJOR = a change that can make a previously green project red (new default FAIL, config semantics, removed command).</li>
<li><b>Where:</b> <code>VERSION</code> (kit root, copied to <code>.niyamsutra/VERSION</code>), <code>CHANGELOG.md</code> (every change: what and why, referencing <code>AUD-</code>/<code>R2-</code>/<code>FB-</code> ids), <code>.niyamsutra/.kit-manifest.json</code> (what the installer wrote, used for safe upgrades).</li>
<li><b>Every change</b> to payload, installer or docs: add a line under <code>[Unreleased]</code> in <code>payload/CHANGELOG.md</code>, run <code>node tests/selftest.mjs</code>; at release set <code>payload/VERSION</code>, move the lines under the new version heading, run <code>node tools/build-audit-doc.mjs</code> and <code>node tools/build-ready.mjs</code>.</li>
<li><b>Feedback:</b> <code>node .niyamsutra/scripts/niyamsutra.mjs feedback add ...</code> in any project, or a row in <code>FEEDBACK.md</code>. Triage: Critical/High and security items go into the next PATCH; every accepted item is logged in the changelog with its id; declined items keep their reason.</li>
<li><b>Re-audit triggers:</b> any MAJOR release; any change to gate, hooks, approvals, ledgers, installer merge logic or CI templates; any accepted Critical/High feedback; every 6 months. Lesson of this audit: new code is where new defects are, so every release that touches those areas gets a fresh independent pass before it is called audited.</li>
<li><b>Upgrading a project:</b> re-run the installer. Kit-owned files are refreshed; files you edited are kept (new default as <code>*.kit-new</code>, also for workflows); new config keys are added with defaults; the version is printed.</li></ul>

<h2 id="changelog">10. Changelog (from CHANGELOG.md)</h2>
${changelog}

<h2 id="feedback">11. Feedback log (from FEEDBACK.md)</h2>
${feedback}

<h2 id="signoff">12. Sign-off</h2>
<p>This release has passed the automated tests and two AI-assisted review passes. A named human must accept the residual risks (section 6) and the open items (section 5) before production use.</p>
<table class="sig"><tr><th>Role</th><th>Name</th><th>Decision (accept / accept with conditions / reject)</th><th>Date</th><th>Signature</th></tr>
<tr><td>Kit owner</td><td></td><td></td><td></td><td></td></tr><tr><td>Security / engineering lead</td><td></td><td></td><td></td><td></td></tr><tr><td>Project manager</td><td></td><td></td><td></td><td></td></tr></table>
<script>
(function(){var t=document.getElementById('ft'),f=document.getElementById('flt'),cur='ALL';
var keys=['ALL','Critical','High','Medium','Low','Info','FIXED','MITIGATED','ACCEPTED'];
function apply(){Array.prototype.forEach.call(t.rows,function(r,i){if(!i)return;r.style.display=(cur==='ALL'||r.dataset.sev===cur||r.dataset.st===cur)?'':'none';});Array.prototype.forEach.call(f.children,function(b){b.setAttribute('aria-pressed',b.textContent===cur);});}
keys.forEach(function(k){var b=document.createElement('button');b.textContent=k;b.onclick=function(){cur=k;apply();};f.appendChild(b);});apply();})();
</script></main></body></html>`;
fs.writeFileSync(path.join(KIT, 'payload/docs/audit-report.html'), html);
console.log(`audit report written: round1 ${F.length}, round2 ${F2.length}, traced ${T.length}, residual ${R.length}, mitigated ${mit.length}`);
