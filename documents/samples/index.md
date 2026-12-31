# Proof: real command output

Real output of NiyamSutra AI commands on a demo project.

## Maturity scan of a project without the kit (exit 0)

```text
$ npx niyamsutra scan
NiyamSutra maturity: Level 0 reached | L1 5%  L2 11%  L3 0% | platform No remote yet unknown
NOTE: kit not installed in this project. Install it (install.cmd / install.sh / ready/) to fix the 1A-1C items.
Do next:
  1. [1C] Work artifacts created from templates and valid (missing) -> For the next ticket: "Use niyamsutra-work-artifact" (story, tasks, test cases). For old work, back-fill only the open tickets.
  2. [1B] Required prompt/skill library (0) (missing) -> Re-run the installer to restore skills.
  3. [1A] Constitution covers all 13 topics (missing) -> Install the kit (ready/ or install.mjs) and keep all 13 topics.
  4. [1A] Agent authorship is disclosed automatically (prepare-commit-msg hook) (missing) -> Re-run the installer; set NIYAMSUTRA_AI=1 in the terminal profile of AI tools that do not add a Co-Authored-By trailer.
  5. [1A] Line endings pinned (.gitattributes) so Windows clones do not drift (missing) -> Re-run the installer (adds the block) or add: .niyamsutra/** text eol=lf and .githooks/* text eol=lf
  6. [1C] Artifact templates available (31) (missing) -> Re-run the installer.
  7. [1B] AI tools: rule files only for the tools you use (missing) -> Say which IDEs/AI tools the team uses: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor [--prune]. Only those get rule files.
  8. [1B] Six agent roles defined (missing) -> Restore .niyamsutra/src/agents/.
Tools not chosen: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor --prune (then the report shows the exact commands for your tools)
Report: demo-shop\.niyamsutra\reports\niyamsutra-maturity.html

[exit code 0]
```

## Install into the project (exit 0)

```text
$ npx niyamsutra init . --tools=claude,cursor
NiyamSutra docs: folder map updated, 282 tool file(s) regenerated.

NiyamSutra kit 0.3.0 installed in demo-shop
  files added: 224, refreshed: 0, kept (you edited): 0   git hooks: active (core.hooksPath=.githooks)
  tools: claude, cursor
  stack detected: - Node.js / JavaScript-TypeScript (npm)
Next:
  1. Check commands in .niyamsutra/niyamsutra.config.json (auto-detected = a first guess) and .niyamsutra/src/constitution/00-project-context.md
  2. node .niyamsutra/scripts/niyamsutra.mjs setup   (where the code is hosted: GitHub Free/Enterprise, GitLab...; which IDEs; documents) then project-review
  3. node .niyamsutra/scripts/niyamsutra.mjs gate   (then commit .niyamsutra/reports - a fresh report is required to push)
  4. Read .niyamsutra/docs/getting-started.html
  5. Start a ticket in your tool(s): Claude Code /niyamsutra-workflow ABC-123 | Cursor /niyamsutra-workflow ABC-123

[exit code 0]
```

## Gate: code changed, no test (exit 1)

```text
$ npx niyamsutra gate
NiyamSutra gate | branch: feature/SHOP-1-discount | scope: main...HEAD | files: 1
  running test: node --test
[PASS] 1A Branch naming - ok
[PASS] 1A Commit message convention - 1 commit(s) ok
[PASS] 1A Rule/skill files in sync for the tools you use - in sync
[PASS] 2C Evidence ledgers only grow (nothing deleted or edited) - append-only
[PASS] 1A No control was weakened without approval - no control was weakened
[PASS] 2B Pull request size limit - 1 changed lines / 1 files (max 100000 / 1000)
[PASS] 2B Secret & credential scan - no secrets in added lines
[SKIP] 2B Database safety - NOT_APPLICABLE: no such files in this project
[SKIP] 2B Cloud and infrastructure safety - NOT_APPLICABLE: no such files in this project
[PASS] 2A No weakened tests or hidden failures - nothing was skipped, removed or silenced
[SKIP] 1A No unreviewed agent hook or MCP server - no baseline: a person runs `agent-scan --baseline` to record the accepted hooks and MCP servers
[PASS] 2A No new unsafe code - no high-severity pattern in added lines
[FAIL] 2A Tests ship with implementation - 1 source file(s) changed with NO test file in the same PR: src/discount.js
       help NS-GATE-TESTS: https://shahvatsalofficial.github.io/niyamsutra-ai/niyamsutra/html/18-error-help.html#ns-gate-tests  (offline: node .niyamsutra/scripts/niyamsutra.mjs explain NS-GATE-TESTS)
[WARN] 1A Docs updated with code - no README/docs/CHANGELOG/API-doc change with this code (docs.enforce:true makes this fail)
[PASS] 2C AI review findings dispositioned - no open findings
[SKIP] 3B Agent-authored code approved by human - no agent-authored commits (detected by Co-Authored-By / AI-Assisted trailers)
[WARN] 1C Work artifacts from templates - no artifacts for SHOP-1. Run: niyamsutra artifact new --type story --ticket SHOP-1 --title "..." (artifacts.required:true makes this fail)
[WARN] 2B Build / compile - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.build in .niyamsutra/niyamsutra.config.json)
[PASS] 2B Automated tests - ok
[WARN] 2B Coverage threshold - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.coverage in .niyamsutra/niyamsutra.config.json)
[WARN] 2B Lint - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.lint in .niyamsutra/niyamsutra.config.json)
[WARN] 2B Formatting - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.format in .niyamsutra/niyamsutra.config.json)
[WARN] 2B Static analysis - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.static in .niyamsutra/niyamsutra.config.json)
[SKIP] 2B Dependency & vulnerability scan - runs as its own CI job
[SKIP] 2B SAST security scan - runs as its own CI job
[WARN] 2B License compliance - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.license in .niyamsutra/niyamsutra.config.json)

GATE FAILED: 1 check(s). No bypass: fix them.
Report written: .niyamsutra/reports/branches/feature-SHOP-1-discount-627038/niyamsutra-report.html (commit it: it is required before push; latest copy: .niyamsutra/reports/niyamsutra-report.html)
  1A WARN Constitution adherence
  1B PASS Standard prompt library usage
  1C WARN Standardized AI-generated work artifacts
  2A FAIL Test-with-implementation discipline
  2B WARN CI gate compliance
  2C PASS AI-assisted review disposition
  3A WARN Agent-generated artifacts with HITL
  3B PASS Agent-generated code with HITL
  3C PASS Agent output quality

[exit code 1]
```

## Gate: test added (exit 0)

```text
$ npx niyamsutra gate
NiyamSutra gate | branch: feature/SHOP-1-discount | scope: main...HEAD | files: 4
  running test: node --test
[PASS] 1A Branch naming - ok
[PASS] 1A Commit message convention - 2 commit(s) ok
[PASS] 1A Rule/skill files in sync for the tools you use - in sync
[PASS] 2C Evidence ledgers only grow (nothing deleted or edited) - append-only
[PASS] 1A No control was weakened without approval - no control was weakened
[PASS] 2B Pull request size limit - 6 changed lines / 2 files (max 100000 / 1000)
[PASS] 2B Secret & credential scan - no secrets in added lines
[SKIP] 2B Database safety - NOT_APPLICABLE: no such files in this project
[SKIP] 2B Cloud and infrastructure safety - NOT_APPLICABLE: no such files in this project
[PASS] 2A No weakened tests or hidden failures - nothing was skipped, removed or silenced
[SKIP] 1A No unreviewed agent hook or MCP server - no baseline: a person runs `agent-scan --baseline` to record the accepted hooks and MCP servers
[PASS] 2A No new unsafe code - no high-severity pattern in added lines
[PASS] 2A Tests ship with implementation - 1 source / 1 test file(s)
[WARN] 1A Docs updated with code - no README/docs/CHANGELOG/API-doc change with this code (docs.enforce:true makes this fail)
[PASS] 2C AI review findings dispositioned - no open findings
[SKIP] 3B Agent-authored code approved by human - no agent-authored commits (detected by Co-Authored-By / AI-Assisted trailers)
[WARN] 1C Work artifacts from templates - no artifacts for SHOP-1. Run: niyamsutra artifact new --type story --ticket SHOP-1 --title "..." (artifacts.required:true makes this fail)
[WARN] 2B Build / compile - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.build in .niyamsutra/niyamsutra.config.json)
[PASS] 2B Automated tests - ok
[WARN] 2B Coverage threshold - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.coverage in .niyamsutra/niyamsutra.config.json)
[WARN] 2B Lint - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.lint in .niyamsutra/niyamsutra.config.json)
[WARN] 2B Formatting - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.format in .niyamsutra/niyamsutra.config.json)
[WARN] 2B Static analysis - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.static in .niyamsutra/niyamsutra.config.json)
[SKIP] 2B Dependency & vulnerability scan - runs as its own CI job
[SKIP] 2B SAST security scan - runs as its own CI job
[WARN] 2B License compliance - NOT_RUN: not configured (run: niyamsutra scanners, or set commands.license in .niyamsutra/niyamsutra.config.json)

GATE PASSED
Report written: .niyamsutra/reports/branches/feature-SHOP-1-discount-627038/niyamsutra-report.html (commit it: it is required before push; latest copy: .niyamsutra/reports/niyamsutra-report.html)
  1A WARN Constitution adherence
  1B PASS Standard prompt library usage
  1C WARN Standardized AI-generated work artifacts
  2A WARN Test-with-implementation discipline
  2B WARN CI gate compliance
  2C PASS AI-assisted review disposition
  3A WARN Agent-generated artifacts with HITL
  3B PASS Agent-generated code with HITL
  3C PASS Agent output quality

[exit code 0]
```

## Gate: a credential in the change is blocked (exit 1)

```text
$ npx niyamsutra gate --staged
NiyamSutra gate | branch: feature/SHOP-1-discount | scope: staged changes | files: 3 | fast
[PASS] 1A Branch naming - ok
[PASS] 2B Pull request size limit - 1 changed lines / 1 files (max 100000 / 1000)
[FAIL] 2B Secret & credential scan - src/config.js:1 GitHub token
       help NS-GATE-SECRETS: https://shahvatsalofficial.github.io/niyamsutra-ai/niyamsutra/html/18-error-help.html#ns-gate-secrets  (offline: node .niyamsutra/scripts/niyamsutra.mjs explain NS-GATE-SECRETS)
[SKIP] 2B Database safety - NOT_APPLICABLE: no such files in this project
[SKIP] 2B Cloud and infrastructure safety - NOT_APPLICABLE: no such files in this project
[PASS] 2A No weakened tests or hidden failures - nothing was skipped, removed or silenced
[SKIP] 1A No unreviewed agent hook or MCP server - no baseline: a person runs `agent-scan --baseline` to record the accepted hooks and MCP servers
[PASS] 2A No new unsafe code - no high-severity pattern in added lines
[SKIP] 3B Agent-authored code approved by human - no branch range

GATE FAILED: 1 check(s). No bypass: fix them.

[exit code 1]
```

## An AI agent cannot approve its own work (exit 1)

```text
$ npx niyamsutra approve code --reviewer "AI Assistant"
NiyamSutra: approve records a HUMAN decision and cannot run in an AI agent shell: CLAUDECODE is set. Open your own terminal and run it there.
  help NS-HUMAN-ONLY: https://shahvatsalofficial.github.io/niyamsutra-ai/niyamsutra/html/18-error-help.html#ns-human-only  (offline: node .niyamsutra/scripts/niyamsutra.mjs explain NS-HUMAN-ONLY)

[exit code 1]
```

## Guard stops a destructive command (exit 0)

```text
$ npx niyamsutra guard check "git push --force"
ASK: force push can overwrite work on the remote
  help NS-GUARD-ASK: https://shahvatsalofficial.github.io/niyamsutra-ai/niyamsutra/html/18-error-help.html#ns-guard-ask  (offline: node .niyamsutra/scripts/niyamsutra.mjs explain NS-GUARD-ASK)

[exit code 0]
```

## Doctor: is the setup healthy (exit 0)

```text
$ npx niyamsutra doctor
[OK] niyamsutra.config.json is valid JSON
[OK] Node >= 22 - v24.15.0
[OK] Git repository
[OK] Git hooks active (pre-push found) - demo-shop\.githooks\pre-push
[OK] Skill size budget (descriptions <= 260 chars, ceilings only shrink)
[OK] Generated tool files in sync
[WARN] Project context filled in
[WARN] Gate commands configured - build, coverage, lint, format, static, deps, sast, license empty
[INFO] tool: gitleaks - optional locally, CI installs it (see tools/install-scanners)
[INFO] tool: semgrep - optional locally, CI installs it (see tools/install-scanners)
[INFO] tool: osv-scanner - optional locally, CI installs it (see tools/install-scanners)
[OK] tool: gh
[INFO] Tracker configured - none
[INFO] NIYAMSUTRA_TRACKER_TOKEN env set - only needed for artifact push --yes
[WARN] CODEOWNERS has real owners - required reviewers need it

[exit code 0]
```

## Maturity scan after install (exit 0)

```text
$ npx niyamsutra maturity --no-gh
NiyamSutra maturity: Level 0 reached | L1 62%  L2 63%  L3 75% | platform No remote yet unknown
  COMPLETED: 1A.constitution, 1A.sync, 1A.hooks, 1A.pr-template, 1B.skills, 1B.roles, 1B.tools, 1C.templates, 2A.ratio, 2B.ci, 2B.secrets, 2B.sast, 2B.deps, 2B.license, 2B.gate, 2B.cost, 1A.gitattributes, 1A.agent-trailer, 2B.base-scripts, 3B.platform-review, 3B.guard, 3C.tracking
  UPDATED: 1A.codeowners, 1C.tracker, 2A.tests, 2A.coverage, 2B.report, 2B.pr-size
Do next:
  1. [1C] Work artifacts created from templates and valid (missing) -> For the next ticket: "Use niyamsutra-work-artifact" (story, tasks, test cases). For old work, back-fill only the open tickets.
  2. [1C] Project tracker configured (Jira/Redmine) (missing) -> Set tracker.kind/baseUrl/projectKey in config. Token via env NIYAMSUTRA_TRACKER_TOKEN (never in git).
  3. [1A] README + contributor docs (missing) -> Write README (what, setup, run, test) and CONTRIBUTING.md (use niyamsutra-docgen).
  4. [1A] Linter/formatter config committed (machine-enforced style) (missing) -> Add the standard linter + formatter of your stack and put their commands in config.commands.lint/format. Rules that a tool enforces are the only ones that are really followed.
  5. [1A] Project review done (how this project documents things, conventions, look and feel) (missing) -> Run: node .niyamsutra/scripts/niyamsutra.mjs project-review (read-only; writes .niyamsutra/reports/project-review.md and one auto block).
  6. [1A] Project context filled in (stack, commands, glossary) (missing) -> Run: node .niyamsutra/scripts/niyamsutra.mjs project-review, then the skill niyamsutra-steering (confirm the result with a person).
  7. [1A] Documentation landscape (what kinds of documents exist in this project) (partial) -> Generate the missing kinds only when you need them: ask the skill niyamsutra-docgen (Technical, Architecture, Functional, Flow, API...). Documents kept in a wiki/Confluence: declare with maturity mark.
  8. [1A] CODEOWNERS with real owners (partial) -> Create .github/CODEOWNERS: `* @your-lead @your-team`.
Run "niyamsutra-work-artifact" in your tools: Claude Code /niyamsutra-work-artifact | Cursor /niyamsutra-work-artifact
Report: demo-shop\.niyamsutra\reports\niyamsutra-maturity.html

[exit code 0]
```

## Which AI tools are served (exit 0)

```text
$ npx niyamsutra tools
Tools (23 built in); selected: claude, cursor

id          tool                                tier          selected  files
claude      Claude Code                         enforced      yes       71/71
cursor      Cursor                              generated     yes       211/211
kiro        Kiro                                generated     -         
antigravity Antigravity (Gemini)                generated     -         
copilot     GitHub Copilot                      generated     -         
windsurf    Windsurf                            generated     -         
agents      AGENTS.md (Codex, Jules, Devin, others)generated     -         
cline       Cline                               generated     -         
roo         Roo Code                            generated     -         
continue    Continue                            generated     -         
amazonq     Amazon Q                            generated     -         
augment     Augment                             generated     -         
trae        Trae                                rules-only    -         
junie       JetBrains Junie                     generated     -         
zed         Zed                                 rules-only    -         
aider       Aider                               rules-only    -         
grok        Grok Build (xAI)                    experimental  -         
opencode    OpenCode                            experimental  -         
gemini      Gemini CLI                          experimental  -         
goose       Goose                               experimental  -         
kirocrew    Kiro Crew                           experimental  -         
crewai      CrewAI (YAML)                       experimental  -         
factory     Factory Droid                       experimental  -         

enforced: hooks stop the action on the machine (plus rules, skills, agents)
generated: rules/skills/commands written in the vendor documented layout; advisory in the tool, enforced by git hooks + CI
experimental: layout follows vendor documentation found by search; not opened in the real tool by us
rules-only: the tool has no file-based skills/agents/commands: rules + an index only
Change the selection: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor [--prune]

[exit code 0]
```
