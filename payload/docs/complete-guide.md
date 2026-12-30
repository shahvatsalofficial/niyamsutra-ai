# NiyamSutra Kit - Complete Guide

Version 0.3.0. For developers and management. Same content as `COMPLETE-GUIDE.html`.

## 1. In one page (for management)

**What it is.** The NiyamSutra kit is a folder of rules, scripts and checks that you put into a software project. After that, every AI coding tool the team uses (Claude Code, Cursor, Kiro, Copilot and others) follows the same written rules, and nothing reaches the shared branch without passing the same automatic checks and a named human approval where AI wrote the code.

**Why it matters.** AI tools write code fast, but speed without control gives untested code, leaked secrets, unreviewed changes and no proof of who approved what. The kit makes the safe way the easy way, and produces evidence you can show (an HTML report per branch).

| Question | Answer |
|---|---|
| What does it change in my project? | Adds one folder `.niyamsutra/` (scripts, rules, templates, reports), git hooks, optional CI workflow files and AI-tool rule files. It does not change your application code. |
| What does it cost? | Nothing to buy. Needs Node.js 22+ and git. No packages are installed (zero dependencies). CI minutes on GitHub Free private repos are limited; the kit has cost controls. |
| Can it block people? | Yes, by design, at three places: git hooks on the developer machine, the CI gate on the pull request, and (if you turn it on) platform rules such as required reviews. You decide how strict (`standard` or `strict` profile). |
| What proof does it give? | A report per branch (what passed, what failed), ledgers of review findings and approvals (who, when, what), a maturity report (how far the project is), and an audit report of the kit itself. |
| What can it NOT do? | It cannot make a person read carefully, cannot control platform settings it cannot see (it asks you), and a typed approval name is not a legal signature. See section 15. |
| How do I start? | Double-click `NiyamSutra-Setup.cmd` (Windows), `NiyamSutra-Setup.command` (macOS) or run `./niyamsutra-setup.sh` (Linux) and give it your project, or a folder of projects. See section 18. |
| Does it work for any technology? | Yes: Node, Python, Java, .NET, Go, Rust, PHP, Ruby, Dart/Flutter, Swift, Elixir, Terraform, monorepos. You tell it your real build/test commands; it runs them. |

> Three levels. **Level 1 Standardise** (everyone follows the same rules, prompts and templates). **Level 2 Enforce** (tests with code, CI gate, reviewed AI findings). **Level 3 Agent-led with human approval** (agents produce artifacts and code; a named human approves; quality is tracked after merge).

## 2. Who does what

| Role | Does | Never does |
|---|---|---|
| Developer | Works a ticket with an AI tool, runs the gate, commits the report, opens the pull request. | Bypasses hooks (`--no-verify`) or edits the gate to pass. |
| AI tool / agent | Writes artifacts, code and tests, runs the gate, records and resolves review findings. | Runs human-only commands (`approve`, `review reject\|defer`, `maturity mark`, platform answers in `setup`). They refuse in an agent shell. |
| Reviewer / approver (a named person) | Reads the change, runs `approve code` / `approve artifact`, rejects or defers findings with a reason or ticket. | Approves under an AI-looking name (checked). |
| Tech lead / PM | Chooses the profile, sets platform answers (`setup`), reads the maturity and branch reports, owns CODEOWNERS. | - |
| Management | Reads the maturity report and the audit report; asks for strict profile where risk is high. | - |

## 3. The stages, from first day to merged code

Each stage says what happens, which command, who does it and what you get.

| # | Stage | Command / action | Who | Result |
|---|---|---|---|---|
| 0 | See where you stand (no install) | `node scan.mjs <folder>` (one project, or a folder with many projects) | Anyone | Maturity report per project (+ overview for many). Nothing in the code is changed. |
| 1 | Install the kit | `install.cmd <project>` / `./install.sh <project>` (or copy `ready/`) | Tech lead | `.niyamsutra/` folder, hooks, CI file, rule files for the AI tools in use. |
| 2 | Tell the kit about the platform and tools | `node .niyamsutra/scripts/niyamsutra.mjs setup` | Tech lead (human) | Hosting + plan + CI location + IDEs + document format saved in the config. Makes the scan correct for GitHub Enterprise, GitLab, central CI. |
| 3 | Review the project | `node .niyamsutra/scripts/niyamsutra.mjs project-review` | Anyone / AI | Which documents exist, real commit/branch style, logo and colours. Written into the project context. |
| 4 | Fill the project context and commands | Skill `niyamsutra-steering`; edit `.niyamsutra/niyamsutra.config.json` -> `commands` | Developer + AI | Purpose, stack, folder map, glossary and the real build/test/lint commands. |
| 4a | Think before building (new work) | Skills `niyamsutra-idea-check`, `niyamsutra-spec`, `niyamsutra-plan-all` (or the four `niyamsutra-plan-*-review` skills) | Developer + AI + a person | `design-doc`, `spec` and `plan-review` artifacts; each choice logged with `decision add`. |
| 4b | Turn the guard on for risky work | `node .niyamsutra/scripts/niyamsutra.mjs guard on <folder>` | Anyone | Careful (asks before destructive commands) and freeze (edits stay inside one folder). Section 20. |
| 5 | Start a ticket | Create branch `feature/ABC-123-short-name`; skill `niyamsutra-workflow` / `niyamsutra-work-artifact` | Developer + AI | Story, tasks, test cases created from templates (1C). |
| 6 | Write code with tests | Skills `niyamsutra-codegen`, `niyamsutra-testgen`, `niyamsutra-refactor`, `niyamsutra-debug` | AI + developer | Code and tests in the same change (2A). |
| 6b | Check quality | Skills `niyamsutra-verify`, `niyamsutra-test-audit`, `niyamsutra-qa-explore` (drives a real browser with `browse`), `niyamsutra-design-review`, `niyamsutra-security-audit`; `node .niyamsutra/scripts/niyamsutra.mjs health`, `node .niyamsutra/scripts/niyamsutra.mjs security` | AI + developer | Green build and tests, a 0-10 health score with trend, a test audit, a QA report. |
| 7 | Commit | `git commit -m "feat(login): add rate limit"` | Developer | Hooks check message format and scan for secrets before the commit is made. |
| 8 | AI review and dispositions | Skill `niyamsutra-review`; `node .niyamsutra/scripts/niyamsutra.mjs review add\|import\|resolve` | AI | Every finding recorded; each one resolved, rejected with a reason, or deferred with a ticket (2C). |
| 8b | Second opinion (optional) | `node .niyamsutra/scripts/niyamsutra.mjs second-opinion --with codex --yes` | AI + a person | Another agent reviews the diff; its findings enter the review ledger. Nothing is sent without a yes; secrets stop it. |
| 9 | Run the gate | `node .niyamsutra/scripts/niyamsutra.mjs gate` | Developer / AI | All checks run locally (same as CI). A branch report is written. |
| 10 | Human approval (agent code) | `node .niyamsutra/scripts/niyamsutra.mjs approve code --reviewer "Full Name"`; `approve artifact --file <f>` | Named human | Approval record, tied to the exact change (becomes stale if code changes after). |
| 11 | Commit the report and push | `git add .niyamsutra/reports && git commit` then `git push` | Developer | Pre-push hook refuses a push without a fresh, passing report for the branch. |
| 11b | Release fragment | Skill `niyamsutra-release`; `node .niyamsutra/scripts/niyamsutra.mjs release fragment` | Developer | `changelog.d/<branch>.md` (no merge conflicts in CHANGELOG.md). |
| 12 | Pull request + CI | Open the PR (template asks for AI disclosure and approver) | Developer | CI runs the gate using the BASE branch scripts (a PR cannot weaken its own gate) and checks the GitHub review. |
| 13 | Merge | Platform merge, or `node .niyamsutra/scripts/niyamsutra.mjs merge <PR> --yes` where branch protection is unavailable | Approver | Merged only with green checks (and review, if required). |
| 13b | Deploy and watch | Skills `niyamsutra-merge-deploy` (type it), `niyamsutra-canary`, `niyamsutra-benchmark`; `node .niyamsutra/scripts/niyamsutra.mjs canary --url U --yes` | Approver + AI | The deploy plan is followed; a canary report says keep or roll back. |
| 14 | After merge | `node .niyamsutra/scripts/niyamsutra.mjs quality scan` (weekly CI job) | Automatic | Reverts/hotfixes of agent code per 100 commits, with limits (3C). |
| 14b | Stamp the release | `node .niyamsutra/scripts/niyamsutra.mjs release stamp --yes` | A person | `CHANGELOG.md` section, new version, fragments removed. Then tag. |
| 14c | Learn | `node .niyamsutra/scripts/niyamsutra.mjs retro`, `learn add`, `decision add`, `context save` | Anyone | Retro report, learnings and decisions for the next session; saved context to resume. |
| 15 | Keep it true | `node .niyamsutra/scripts/niyamsutra.mjs maturity`, `node .niyamsutra/scripts/niyamsutra.mjs docs`, `node .niyamsutra/scripts/niyamsutra.mjs doctor`, `node .niyamsutra/scripts/niyamsutra.mjs gen --check` | Anyone | Maturity progress (COMPLETED / UPDATED / REGRESSED), folder map, drift check. |

## 4. What each level item means and how it is enforced

| Item | Requirement in plain words | Delivered by | Where enforced |
|---|---|---|---|
| 1A | Constitution: one written set of rules (13 topics) that every AI tool must follow | 6 constitution files, rule files generated for each AI tool, linter/hooks, CODEOWNERS, PR template | Gate (branch name, commit message, files in sync), hooks, CI |
| 1B | Standard prompt library: same prompts and agent roles for every tool | 64 skills and 6 agent roles in `.niyamsutra/src`, generated into each selected tool; size ceilings (`gen --budget`) | Maturity check; gate drift check |
| 1C | Work artifacts from templates (story, tasks, test cases ...) pushed to the tracker | 31 templates; `artifact new\|lint\|list\|push` | Gate warns (fails if `artifacts.required`) |
| 2A | Tests ship with implementation | Gate 2A, coverage command + threshold | Gate, CI |
| 2B | CI gate: build, test, coverage, lint, format, static, deps, SAST, license, secrets, size | Gate, hooks, CI templates (GitHub, GitLab, Azure), `protect` | Pre-push (report required), CI, platform rules |
| 2C | Review disposition: every AI review finding is resolved, rejected with reason or deferred with ticket | Findings ledger; `review` commands | Gate |
| 3A | Agent artifacts approved by a named human | `approve artifact`; stale-aware | Gate; GitHub review where required |
| 3B | Agent code approved by a named human; agent commits disclosed | `approve code`; Co-Authored-By / `AI-Assisted: yes` trailers; Claude Code push/edit guards | Gate, CI (reads the GitHub review), platform review rules |
| 3C | Quality of agent output tracked after merge | `quality scan\|log`; weekly CI job | Report; warnings over limits |

> 3A/3B depend on the platform: on GitHub Free private repos a typed name is a record, not a signature. Turn on required reviews (Team/Enterprise) or the `strict` profile for real separation of duties.

## 5. Command list: what, where, when, who

Prefix: `node .niyamsutra/scripts/niyamsutra.mjs` (wrappers: `.niyamsutra\niyamsutra.cmd` on Windows, `.niyamsutra/niyamsutra.sh` elsewhere). Outside a project (kit folder): `scan.cmd`, `scan.sh`, `node scan.mjs`, `install.cmd|sh|ps1`.

| Command | Use it when | Main options | Who / where | Writes |
|---|---|---|---|---|
| `setup` | First day, or when hosting/tools/documents change | `--platform --plan --ci --declare --deny --tools --docs --docs-dir --prune --show` | Tech lead (platform flags: HUMAN-ONLY). Terminal or AI tool (it must ask first) | `niyamsutra.config.json`, tool rule files |
| `project-review` | Onboarding, after big changes | `--no-context` | Anyone | `reports/project-review.md/.json`, auto block in the project context |
| `gen [--check]` | After editing `.niyamsutra/src`; `--check` in CI | `--check` | Anyone | Rule/skill files for the selected tools |
| `gate` | Before every push (CI runs it too) | `--staged --fast --ci --strict` | Developer / AI / CI | Branch report, last-gate record |
| `report [--verify]` | Write the HTML report / check it is committed and fresh | `--verify` | Developer, pre-push hook | `reports/niyamsutra-report.*`, `reports/branches/<branch>-<hash>/` |
| `artifact new\|lint\|list\|push` | Start/finish work on a ticket | `--type --ticket --title --file --yes` | Developer / AI | `.niyamsutra/artifacts/`, tracker |
| `review add\|import\|resolve\|reject\|defer\|list` | AI review of a change | `--reason` (reject), `--ticket` (defer) | AI (add/import/resolve); human (reject, defer) | Findings ledger |
| `approve code\|artifact` | A person has read the change | `--reviewer "Full Name"`, `--file` | Named human ONLY (refuses in agent shell) | Approvals ledger |
| `quality scan\|log` | Weekly / after an escape | `--days N` | Automatic / human | Quality events, report section 3C |
| `maturity [mark\|unmark]` | Know where the project stands | `--no-gh --min-level N`; `mark <id> done --note "evidence"` | Anyone; mark = HUMAN-ONLY | `reports/niyamsutra-maturity.html/.json`, `maturity-state.json` |
| `docs [--changelog]` | Keep folder map and tool files current | `--changelog` | Anyone (also pre-commit) | Folder map block, changelog draft |
| `doc types\|new\|lint\|html\|pdf\|list` | You need a document | `--type --level --title --audience --out --html --force`; html: `--primary --accent --no-logo --out` | Anyone; AI must ASK first | Markdown (+ HTML) in the docs folder |
| `merge <PR> [--yes]` | Branch protection is unavailable (GitHub Free private) | `--yes` | Approver | Merges the PR if every check and approval is in place |
| `protect [--apply]` | Turn on GitHub branch protection | `--apply` | Admin (needs `gh`) | Prints or applies the rule |
| `feedback add\|list\|close` | Bug, idea or question about the kit | - | Anyone | `FEEDBACK.md` ledger |
| `export [--target=..] [--install --yes]` | You use an agent PLATFORM that does not read project files: Claude Cowork, Kiro Crew, CrewAI, Goose; or you want the level prompts | `--target=cowork,kirocrew,crewai,goose,prompts\|all --out <dir> --install --yes --force` | Anyone; `--install` (copies Kiro Crew skills into your home folder) is HUMAN-ONLY | `.niyamsutra/exports/<target>/`, `cowork/niyamsutra-plugin.zip` |
| `guard status\|careful\|freeze\|unfreeze\|on\|check` | Risky work; to stop destructive commands and keep edits in one folder | `freeze <dir> --also a,b`, `check "<cmd>"` | Anyone; `unfreeze` and `careful off` HUMAN-ONLY | Per-clone state in `.git/niyamsutra`; `guard.careful` in the config |
| `decision add\|list\|show\|redact` | A real choice was made | `--title --why --tags --supersedes` | Anyone; `redact` HUMAN-ONLY | Append-only events in `.niyamsutra/data/events/decisions` |
| `learn add\|list\|search\|prune\|export` | You found a trap or a pattern | `--type pattern\|pitfall\|preference --text --files` | Anyone | Events in `.niyamsutra/data/events/learnings` |
| `context save\|list\|restore\|clear` | Stopping, or the chat is full | `--name --note` | Anyone | `.git/niyamsutra/context/<name>.md` (never committed) |
| `egress list\|verify` | What left this machine? | `--last N` | Anyone | Reads `.git/niyamsutra/egress.jsonl` (hash chain) |
| `redact [--staged\|--base\|--all]` | Before commit or before sending code anywhere | config `redact.enabled\|block\|ignore` | Anyone | Nothing (prints masked findings); exit 1 if any |
| `intel`, `intel check p@v` | To know if a locked package is vulnerable, exploited or malicious | lock files; `--yes` to fetch | Developer, CI | Package names and versions, only with `--yes` |
| `agent-scan [folder\|url]` | Before opening a repository, and to watch hooks and MCP servers | agent config files | Anyone; `--baseline` a person | Read only; a URL needs `--yes` |
| `vet "npm install x"` | Before installing a package an agent chose | the install command | Developer, agent hooks | Name and version, with `--yes` or `installGuard.online` |
| `leak` | When a key or password got out | working tree, git history, package file list | Developer; `--verify --yes` is person only | The key to its own provider, only with `--verify --yes` |
| `verify` | To check nobody changed the kit | installed files and the install record or release list | Anyone | Nothing |
| `scanners` | When gate checks say NOT_RUN | project manifests | Developer; `--write --yes` is person only | Nothing |
| `fix` | To apply the mechanical fixes | tracked files, workflows | Developer | Action repository names, only with `--yes` |
| `offline` | To see the network switch and carry data to a machine with no network | offline data snapshots | Developer, Ops | Nothing |
| `mcp` | To let an agent ask before it acts | the config and the last report | Developer | Nothing |
| `compliance cra` | To prepare CRA files and see the gaps | locked packages, breach data | Owner, Security | Nothing |
| `eol` | To see what stops getting security fixes | manifests, Dockerfiles; `--yes` to refresh | Developer, CI | Product names, only with `--yes` |
| `secrets test\|rules` | To see which rule matches a value, or what is detected | value or stdin | Anyone | Nothing (value masked) |
| `release fragment\|plan\|stamp` | End of a branch / at merge time | `--bump patch\|minor\|major --note --version --yes` | Developer; `stamp` HUMAN-ONLY | `changelog.d/*.md`, `CHANGELOG.md`, `VERSION` or `package.json` |
| `upgrade --kit <dir>\|--git <url\|folder>` | A newer kit exists | `--channel stable\|main --check --yes --ref --force` | Tech lead (applying is HUMAN-ONLY in agent shells) | Refreshes kit files, keeps your edits, runs migrations, then `gen` |
| `config list\|get\|set` | Change a setting without editing JSON | `set <key> <value>` | Anyone for deploy, docs, project; everything else (commands, redact, guard, review, hitl, platform, pr ...) is HUMAN-ONLY | `.niyamsutra/niyamsutra.config.json` |
| `team init required\|optional\|off` | Every clone must have hooks on | `--min-version X.Y.Z` | Tech lead (HUMAN-ONLY) | Config `team` + Claude Code SessionStart hook |
| `tools [status]` | Which AI tools, which tier, which files exist | - | Anyone | Nothing |
| `retro [--days 7]` | Weekly team retrospective (add `--folder <dir>` for every project in a folder) | `--since YYYY-MM-DD --out f.md --folder` | Anyone | `.niyamsutra/reports/retro-<date>.md` |
| `health [--fast]` | Code health 0-10 with trend (add `--folder <dir>` for every project in a folder) | `--folder`, config `health.min\|timeoutSec` | Anyone | `.niyamsutra/reports/health.md`, `health-history.json` |
| `canary --url U` / `benchmark --url U` | After a deploy / before and after a performance change | `--minutes --interval --expect --max-ms` / `--runs --save\|--compare --tolerance`; remote URLs need `--yes` | Anyone | `.niyamsutra/reports/canary-*.md`, `benchmarks/*.json` |
| `second-opinion --with claude\|codex\|gemini` | You want another agent to review the diff | `--yes --base --max-kb`; `--send-anyway` HUMAN-ONLY | AI + a person | Findings in the review ledger (source `external:<name>`), an egress receipt |
| `gen --budget [--update]` | You added or changed a skill | `--update` lowers ceilings (HUMAN-ONLY) | Anyone | `.niyamsutra/budget.json` |
| `cleanroom [--docker IMG]` | Run build, lint and tests on a fresh checkout of the committed code with a minimal environment: finds works-on-my-machine problems before CI does. | Developer, before a PR | Terminal | Exit 1 when a step fails or nothing is configured. |
| `eval new\|lock\|run\|list` | Evaluation runner: you write cases (command + what must come out), a person locks the bar before results exist, every run is recorded and a drop is shown. `eval lock` is human-only. | Developer + person | Terminal | Exit 1 below the bar. |
| `tune set\|get\|list\|forget` | Remember answers to taste questions so the AI tool stops asking. Approvals, deploys, deletes and security are never remembered. | AI tool, person | Terminal | - |
| `trace <spec>` | Which acceptance criterion (AC-n) has a test that names it and which has none. | Developer, reviewer | Terminal | Exit 1 on a gap. |
| `browse start\|goto\|snapshot\|click\|fill\|text\|scrape\|screenshot\|pdf\|viewport\|console\|network\|flow\|motion\|vitals\|a11y\|compare\|login\|stop` | Look at, test or scrape a real website or your own running app, at desktop or phone size | `goto <url> [--yes]`, `click @e3\|text=Label\|css`, `fill`, `viewport iphone\|pixel\|ipad\|WxH`, `screenshot --full`, `flow save\|run`; `login` and `reset` HUMAN-ONLY | Anyone; a person signs in with `login` | Screenshots and PDFs in `.niyamsutra/reports/browse`, flows in `.niyamsutra/browser-flows`; the private profile is in `.git/niyamsutra` |
| `brain index\|search\|related\|digest\|status\|guide` | Find the right place by meaning, with the team's decisions next to the code | `search <words> --kind code\|doc\|decision\|learning --limit N` | Anyone | `.git/niyamsutra/brain.json` (private, rebuilt from the clone) |
| `security [--url U --yes] [--history N] [--sbom] [--ledger]` | Before a release; when auth, payments or personal data change | `--fast` (skip your slow scanners), `--out` | Anyone | `.niyamsutra/reports/security-<date>.md`; exit 1 on any FAIL |
| `queue add\|list\|run\|remove\|clear` | Several approved PRs must go in one after another | `run [--yes] [--wait 20] [--checks ..]`; `run --yes` HUMAN-ONLY | Anyone queues; a person runs it | Ledger `merge-queue`; merges through the same gatekeeper as `merge` |
| `doctor` | Something seems off | - | Anyone | Nothing (prints problems) |
| `version` | Which kit version | - | Anyone | - |
| `scan.cmd\|scan.sh\|node scan.mjs <folder>` | No install: maturity of any folder, or of every project inside a folder | `--out --no-gh --min-level --all --single --depth` | Anyone (kit folder) | Per-project report + `niyamsutra-all-projects.html/.md/.json` |
| `NiyamSutra-Setup.cmd` / `.command` / `niyamsutra-setup.sh` / `node one-click.mjs [folder]` | First day, any system, one project or a folder of projects | `--yes --tools= --dry-run --no-open --depth` | Anyone (kit folder; double-click or drag a folder onto it) | Install + review + scan + exports in each project, opens the report |
| `install.cmd\|sh\|ps1 <project>` | Install or upgrade | `--tracker --key --url --owners --tools --platform --plan --ci --docs --profile --no-hooks --no-git-config --no-ci --quiet --force --all --single --depth` | Tech lead | `.niyamsutra/`, hooks, CI, tool files |

## 6. Every report and file: where it is and what it tells

| Report / file | Where | Tells you | Committed? |
|---|---|---|---|
| Branch report | `.niyamsutra/reports/branches/<branch>-<hash>/niyamsutra-report.html/.json` | Per-branch result of 1A to 3C: PASS / WARN / FAIL / SKIP with reasons. **Required before push.** | Yes |
| Latest report | `.niyamsutra/reports/niyamsutra-report.html` | Latest local gate run | No (git-ignored) |
| Maturity report | `.niyamsutra/reports/niyamsutra-maturity.html/.json` | Level 0-3, score per level, every check DONE / PARTIAL / MISSING / UNKNOWN / N/A, evidence, next step, platform box, questions for you, what changed since last scan | Recommended |
| Maturity history | `.niyamsutra/reports/maturity-state.json` | First-completed dates, regressions, manual marks | Yes |
| All-projects overview | `<folder>/niyamsutra-all-projects.html/.md/.json` | One row per project: level, scores, counts, platform, top actions, link to its own report | Your choice |
| Project review | `.niyamsutra/reports/project-review.md/.json` | Documents found/not found, format, doc tools, real commit/branch style with suggestions, logo and colours | Recommended |
| Audit report | `.niyamsutra/docs/audit-report.html` | AI-assisted review of the kit itself: findings, status, what is not closed | Part of the kit |
| Scan guide | `.niyamsutra/docs/scan-guide.html` | What each of the 49 scan checks looks at and how | Part of the kit |
| Findings ledger | `.niyamsutra/data/events/review-findings/` | Every AI review finding, its status, reason or ticket | Yes |
| Approvals ledger | `.niyamsutra/data/events/approvals/` | Who approved what, when, for which change | Yes |
| Quality events | `.niyamsutra/data/events/quality-events/` | Logged escapes (reverts, hotfixes) | Yes |
| Artifacts | `.niyamsutra/artifacts/` | Stories, tasks, test cases, ADRs ... | Yes |

Ledgers are append-only files (one file per event). Deleting or editing an old event is detected and fails the gate in CI and strict mode.

## 7. The gate: every check and what makes it fail

| Check | Fails (or warns) when | How to fix |
|---|---|---|
| 1A Branch naming | Branch does not match `branches.pattern` (default `type/ABC-123-name`), unless exempt (bots) | Rename the branch |
| 1A Commit message | Not `type(scope): summary` | Amend the message |
| 1A Files in sync | Rule/skill files differ from `.niyamsutra/src` for the tools you use | `node .niyamsutra/scripts/niyamsutra.mjs gen` |
| 2A Tests with implementation | Source files changed but no test file changed | Add tests (or `allowNoTests` for a documented exception) |
| 2B Pull request size | More than `pr.maxChangedLines` (400) lines or `pr.maxFiles` (25) files | Split the change |
| 2B Secrets | A credential pattern in added lines (14 patterns + generic key=value) | Remove and rotate the secret |
| 2B Commands | A configured build/test/coverage/lint/format/static/deps/sast/license command fails; empty = warning (fail in strict) | Fix the code or the command |
| 2B Diff base | No base branch found (warning: only the working tree was checked) | Fetch the base or set `NIYAMSUTRA_BASE` |
| 2C Review findings | Open findings remain | `review resolve \| reject --reason \| defer --ticket` |
| 1C Artifacts | No artifacts for the ticket (warning; fail if `artifacts.required`) | `artifact new ...` |
| 3A / 3B Approval | Agent artifacts/code without a named human approval, or code changed after approval | `approve code\|artifact` |
| 3B Platform review | CI: no approving GitHub review when `requirePlatformReview` applies | Get a review |
| 3C Quality | Revert/hotfix rate of agent commits above `quality.maxPer100` | Fix root causes; tighten review |

Profiles: **standard** (default) warns on missing items; **strict** (`--profile=strict`) requires approvals on every branch, artifacts and a constitution check per ticket, a second reviewer where there is more than one contributor, docs enforced, and fails unconfigured steps.

## 8. The maturity scan (read-only)

Reads files, tests, CI, configs and git history of an existing project and says: which level it has reached, what is done, what is missing and what to do next. 49 checks in nine areas. Details of each check: the Scan Guide.

| State | Meaning | Scored? |
|---|---|---|
| DONE | Proven from the repository, or enforced by the platform (detected, or declared by you and marked "not verified") | 1 point |
| PARTIAL | Started, not complete | 0.5 |
| MISSING | Not found | 0 |
| UNKNOWN | The repository cannot answer (e.g. rulesets on GitHub Enterprise). Listed under "Questions for you" | No (left out). `--min-level N` fails while a check at that level is UNKNOWN |
| N/A | Not applicable yet (e.g. no artifacts to push) | No |

- A level is reached at 80% of its weighted checks; each level needs the one below.
- Each re-scan compares with the last: COMPLETED (first time done, date kept), UPDATED, REGRESSED, NEW. A fact that was known and cannot be read now (no `gh` on this machine) keeps its last state, marked "cannot be checked now".
- Things only a person knows: `maturity mark <id> done --note "evidence"` (human-only, note required).

**Platform awareness.** Many controls live on the hosting platform, not in files. The scan reads them with `gh` / `glab` when logged in, adds what you declared with `setup`, and otherwise shows UNKNOWN. It never guesses "missing" for something it cannot see.

## 9. One folder with many projects

Point the scanner at the parent folder. If the folder is not a project itself (no `.git`, no manifest such as `package.json`, `pom.xml`, `go.mod`, `*.sln`), every project inside it (up to `--depth`, default 2) is scanned on its own, with its own git history, config and remote.

```
node scan.mjs D:\work\all-projects                 # scan every project inside
node scan.mjs D:\work\all-projects --out D:\reports    # write all reports somewhere else (one folder per project)
node scan.mjs D:\work\all-projects --depth 3 --no-gh   # look 3 levels deep, skip the GitHub CLI
node scan.mjs D:\work\mono --single                      # treat the folder as ONE project
```

| You get | Where |
|---|---|
| Each project's full report | `<project>/.niyamsutra/reports/niyamsutra-maturity.html` (or `<out>/<project>/`) |
| Overview of all projects | `<folder>/niyamsutra-all-projects.html`, `.md`, `.json` (level, L1-L3 %, counts, platform, top 3 actions, link) |

```
node install.mjs D:/work/all-projects                          # lists the projects it finds, installs nothing
node install.mjs D:/work/all-projects --all --tools=claude,cursor   # installs in EACH project, prints one summary
node install.mjs D:/work/all-projects --all --depth=3              # look 3 levels deep (default 2, max 4)
node install.mjs D:/work/all-projects --single                   # treat the folder itself as the project
```

- Installing in many projects: `--all` runs the installer once per project found. Without `--tools` each project keeps the tools it already uses. A failure in one project does not stop the others (exit code 1, the summary names it). Each project gets its own `.niyamsutra`, config, platform answers and AI-tool selection. Without `--all` or `--single` a folder that holds projects is never touched.
- A project that fails to scan is listed as failed; the others still complete. `--min-level N` makes the exit code 1 if any project is below N.
- A monorepo (one `.git` at the top, many packages) is ONE project: install the kit at the repo root (or in a sub-folder; the installer supports it).

## 10. Platform conditions (what changes on GitHub Free, Team, Enterprise, GitLab ...)

| Control | GitHub Free (private) | GitHub Team / Enterprise | GitLab / Azure / Bitbucket |
|---|---|---|---|
| Branch protection / required reviews | Not available. Workarounds: public repo, `niyamsutra-main-watch` workflow + `merge` command, or move host | Rulesets / protection: read by `gh`, or declared | Declare (GitLab read best-effort by `glab`; Azure/Bitbucket: declared) |
| Secret scanning / push protection | Paid (GHAS); kit uses pre-commit scan + gitleaks job | Platform feature: declare or detected | GitLab secret detection in CI; others declared |
| Code scanning (SAST) | Semgrep job (free); CodeQL needs GHAS on private | CodeQL / code scanning | GitLab SAST; others: Semgrep job |
| Dependency alerts | Dependabot free; OSV-Scanner job replaces dependency-review | Dependency review / alerts | GitLab dependency scanning |
| CI | Workflow in the repo; 2,000 min/month private | Repo workflows or central/required workflows (declare `--ci=central`) | GitLab CI / Azure Pipelines templates in `.niyamsutra/ci/` |
| Server-side commit / branch-name rules | No | Rulesets (declare `commitRules`) | GitLab push rules; others declared |

```
node .niyamsutra/scripts/niyamsutra.mjs setup --platform=github --plan=enterprise-cloud --ci=central \
  --declare=branchProtection,requiredChecks,secretScanning,codeScanning --deny=commitRules
```

Plans accepted: GitHub `free team enterprise-cloud enterprise-server`; GitLab `free premium ultimate self-managed`; Azure `cloud server`; Bitbucket `cloud data-center`; `other`; `none`. Detected facts always win over declared ones; a conflict is shown.

## 11. Hooks and server-side rules (the 1A hooks check)

| Capability | Local kit hook | Other tools recognised | Server-side |
|---|---|---|---|
| Commit message format | `commit-msg` | commitlint config, husky/lefthook commit-msg | Ruleset / push rule (`commitRules`) |
| Secret scan before commit | `pre-commit` | gitleaks / detect-secrets / trufflehog / secretlint in husky, lefthook, pre-commit config | Push protection (`secretScanning`) |
| Push guard (gate + fresh report) | `pre-push` | husky `pre-push`, lefthook/pre-commit push stage | Branch protection / required checks |
| Branch naming | `pre-push` | - | Ruleset branch-name pattern (`commitRules`) |

A kit hook counts only if `core.hooksPath` points at this project's `.githooks` and (macOS/Linux) the file is executable. The check lists every capability line by line as DONE / MISSING / UNKNOWN. Every fresh clone needs `git config core.hooksPath .githooks` once (the installer does it for you).

## 12. The document generator (asks first, Markdown by default)

The kit never writes a document on its own. A person (or the AI, after asking the person) chooses the type, the level and the subject.

| Type | For | Typical content |
|---|---|---|
| technical | Developers | Overview, components, data flow, build/run/test, config, errors, risks |
| architecture | Architects | Context, building blocks (Mermaid), decisions, quality attributes, deployment |
| functional | Business / QA | Purpose, actors, features, rules, acceptance criteria |
| flow | Everyone | Step-by-step flow with a Mermaid diagram, branches, errors |
| api | Integrators | Endpoints, auth, request/response, errors |
| data-model | Developers / data | Entities, relations (ER diagram), rules |
| user-guide | Users | Tasks, screens, troubleshooting |
| runbook | Operations | Start/stop, health, alarms, recovery |
| onboarding | New team members | Setup, first tasks, who to ask |

- Levels: **1 Overview** (1-2 pages), **2 Standard**, **3 Detailed**. A higher level only adds sections.
- Format: Markdown always (diagrams as Mermaid). HTML only if wanted: `doc html <file>` builds a single HTML file with table of contents and dark mode. It uses the project's logo and colours (tailwind config, CSS variables, Android colors, web manifest, `theme-color`) if found, otherwise a neutral default; override with `--primary --accent --no-logo` or `docs.theme` in the config.
- `doc lint` blocks leftover `<FILL>` placeholders and empty sections; `doc html` refuses unfinished documents unless `--force` (draft preview).
- Output stays inside the project and never in `.git` or `.niyamsutra`.

```
node .niyamsutra/scripts/niyamsutra.mjs doc types
node .niyamsutra/scripts/niyamsutra.mjs doc new --type architecture --level 2 --title "Checkout" --audience "developers"
# the AI reads the code and fills every <FILL ...> (facts only; "unknown" where the code does not say)
node .niyamsutra/scripts/niyamsutra.mjs doc lint docs/checkout-architecture.md
node .niyamsutra/scripts/niyamsutra.mjs doc html docs/checkout-architecture.md --primary "#7c3aed"
```

## 13. AI tools and IDEs

Rule, skill and agent files are generated only for the tools your team uses. The installer detects tools already present (`.cursor`, `.claude`, `.kiro`, VS Code recommendations ...) or takes `--tools=`; with none found only the shared `AGENTS.md` is created.

| Tool id | Always-on rules | Skills | Agent roles | Commands / workflows |
|---|---|---|---|---|
| claude | CLAUDE.md | .claude/skills (also /name) | .claude/agents | skills are the slash commands; push and edit guards in .claude/settings.json |
| cursor | .cursor/rules | .cursor/skills | .cursor/agents (subagents) | .cursor/commands |
| kiro | .kiro/steering | .kiro/skills | .kiro/agents | manual steering (#name) |
| antigravity | GEMINI.md, .agents/rules | .agents/skills | as skills in .agents/skills | .agents/workflows |
| copilot | .github/copilot-instructions.md | .github/skills | .github/agents/*.agent.md | .github/prompts |
| windsurf | .windsurf/rules | .windsurf/skills | as workflows | .windsurf/workflows |
| cline | .clinerules | index + workflows | as workflows | .clinerules/workflows (/name.md) |
| roo | .roo/rules | as commands | as commands | .roo/commands |
| continue | .continue/rules | invokable prompts | invokable prompts | .continue/rules/<name>.md (invokable) |
| amazonq | .amazonq/rules | index | .amazonq/cli-agents/*.json (Q CLI) | none documented |
| augment | .augment/rules | .augment/skills | as commands | .augment/commands |
| junie | .junie/guidelines.md | .junie/skills | as commands | .junie/commands |
| grok | AGENTS.md (Grok Build also reads CLAUDE.md) | .grok/skills | as skills in .grok/skills | skills appear as /name |
| opencode | AGENTS.md | as commands | .opencode/agents (subagents) | .opencode/commands |
| gemini | GEMINI.md | as commands | as commands | .gemini/commands/*.toml |
| goose | .goosehints | recipes | recipes | .goose/recipes/*.yaml |
| kirocrew | AGENTS.md, .kiro/steering | .kiro/skills (+ ~/.kiro/crew/skills via export) | .kiro/agents | manual steering (#name) |
| crewai | - | tasks in niyamsutra-crew/config/tasks.yaml | agents in niyamsutra-crew/config/agents.yaml | crew.kickoff |
| your own (customTools) | any path you define | any path | any path | any path (md, plain, mdc, toml, yaml, json) |
| agents | AGENTS.md (Codex, Jules, Devin ...) | .agents/skills | as skills | none |
| factory | AGENTS.md | as commands | .factory/droids (custom droids) | .factory/commands |
| trae / zed / aider | .trae/rules, .rules, CONVENTIONS.md (+ .aider.conf.yml) | index only | index only | the tool has no file-based feature; name the file in your prompt |

Every skill and role is generated from ONE source (`.niyamsutra/src`), so all tools carry identical content. Where a tool has no agent folder, a role becomes a slash command or workflow. File formats follow each vendor's published layout; vendors change them, so if a command does not show up in your tool version, ask it to read `.niyamsutra/src/skills/<name>/SKILL.md`.

| Tool | Install only this tool | Start a ticket (after install) | Run a role |
|---|---|---|---|
| **Claude Code** | `node install.mjs <project> --tools=claude` | `/niyamsutra-workflow` | `"Use the niyamsutra-qa agent"` |
| **Cursor** | `node install.mjs <project> --tools=cursor` | `/niyamsutra-workflow` | `@niyamsutra-qa (subagent) or /niyamsutra-qa` |
| **Kiro** | `node install.mjs <project> --tools=kiro` | `#niyamsutra-workflow` | `#niyamsutra-qa or the custom agent niyamsutra-qa` |
| **Antigravity / Gemini CLI** | `node install.mjs <project> --tools=antigravity` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **GitHub Copilot** | `node install.mjs <project> --tools=copilot` | `/niyamsutra-workflow` | `pick the agent niyamsutra-qa in the agent list` |
| **Windsurf** | `node install.mjs <project> --tools=windsurf` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **Cline** | `node install.mjs <project> --tools=cline` | `/niyamsutra-workflow.md` | `/niyamsutra-qa.md` |
| **Roo Code** | `node install.mjs <project> --tools=roo` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **Continue** | `node install.mjs <project> --tools=continue` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **Amazon Q Developer** | `node install.mjs <project> --tools=amazonq` | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` | `q chat --agent niyamsutra-qa` |
| **Augment** | `node install.mjs <project> --tools=augment` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **Trae** | `node install.mjs <project> --tools=trae` | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` | `Read and follow .niyamsutra/src/agents/niyamsutra-qa.md` |
| **JetBrains Junie** | `node install.mjs <project> --tools=junie` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **Zed** | `node install.mjs <project> --tools=zed` | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` | `Read and follow .niyamsutra/src/agents/niyamsutra-qa.md` |
| **Aider** | `node install.mjs <project> --tools=aider` | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md (add it with /read)` | `/read .niyamsutra/src/agents/niyamsutra-qa.md` |
| **Grok Build (xAI)** | `node install.mjs <project> --tools=grok` | `/niyamsutra-workflow` | `/niyamsutra-qa` |
| **OpenCode** | `node install.mjs <project> --tools=opencode` | `/niyamsutra-workflow` | `@niyamsutra-qa` |
| **Gemini CLI** | `node install.mjs <project> --tools=gemini` | `/niyamsutra-workflow <task>` | `/niyamsutra-qa <task>` |
| **Goose** | `node install.mjs <project> --tools=goose` | `goose run --recipe .goose/recipes/niyamsutra-workflow.yaml --params task=ABC-123` | `goose run --recipe .goose/recipes/niyamsutra-qa.yaml --params task=ABC-123` |
| **Kiro Crew** | `node install.mjs <project> --tools=kirocrew` | `#niyamsutra-workflow` | `ask the agent to use the skill niyamsutra-qa` |
| **CrewAI (YAML)** | `node install.mjs <project> --tools=crewai` | `crew.kickoff(inputs={"task": "ABC-123"})  # task key: niyamsutra_workflow` | `agent key: niyamsutra_qa` |
| **Factory Droid** | `node install.mjs <project> --tools=factory` | `/niyamsutra-workflow` | `use the droid niyamsutra-qa` |
| **Codex / Jules / Devin / other AGENTS.md tools** | `node install.mjs <project> --tools=agents` | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` | `Read and follow .niyamsutra/src/agents/niyamsutra-qa.md` |

The same commands appear at the end of every project's maturity report (section 'Run the skills in YOUR tools', only for the tools you selected) and in the installer's last lines. They all come from one source (`payload/scripts/toolcalls.mjs`).

```
node .niyamsutra/scripts/niyamsutra.mjs setup --tools=cursor,claude --prune    # keep only these; --prune deletes the other tools' generated files (never files you edited)
```

| Tier | What the kit vouches for |
|---|---|
| enforced | Hooks stop the action on the machine (Claude Code: destructive commands, pushes, edits to controls, freeze), plus rules, skills, agents. |
| generated | Rules, skills and commands are written in the vendor's documented layout. Inside the tool they are advice; git hooks and CI enforce. |
| experimental | Layout follows vendor documentation found by search (Grok Build, OpenCode, Gemini CLI, Goose, Kiro Crew, CrewAI, Factory Droid). Not opened in the real tool by us. |
| rules-only | The tool has no file-based skills, agents or commands (Trae, Zed, Aider): rules plus an index. |

`node .niyamsutra/scripts/niyamsutra.mjs tools` prints the tier of every tool, whether it is selected and whether its files exist. No tool is called certified: none was driven end to end by us. The full list of skills is in section 24.

## 14. Conditions and special cases

| Situation | What happens |
|---|---|
| Folder is not a git repository | Scan works (walks the folder); gate and hooks need git. |
| No remote yet | Platform = "No remote yet"; no platform questions asked. |
| Remote has a password in the URL | It is stripped; never written to any report. |
| `gh` / `glab` not installed or not logged in | Scan says so and shows UNKNOWN for platform facts; declared answers still count. |
| Solo developer | Standard profile works. Strict does not force a second reviewer when there is one contributor. |
| Dependabot / Renovate branches | Exempt from branch naming and ledger approval (`branches.exempt`); GitHub review still applies. |
| Squash merge to main | Post-merge CI on main does not demand a new ledger approval (it was enforced on the PR). |
| Windows / macOS / Linux | Works on all; line endings pinned by `.gitattributes`; hooks executable bit checked on macOS/Linux. |
| Monorepo or kit in a sub-folder | Supported: install into the sub-folder; hooks path is set relative to the repository. |
| Upgrading | Re-run the installer. Untouched kit files are refreshed; files you edited are kept and the new default is written as `*.kit-new`; new config keys are added with defaults; a config without `tools` is backfilled. |
| Someone edits code after approval | Approval becomes stale; approve again. |
| Report missing or old at push | Pre-push refuses. Run the gate, commit the report. |
| Emergency bypass | `git push --no-verify` is blocked for Claude Code and the same checks run again in CI, so skipping hooks does not get a change merged. Platform admins can still override platform rules; that is outside the kit. |

## 15. Limits and honest status

- File-name and folder heuristics can miss documents kept in a wiki (Confluence, SharePoint). Declare or mark them.
- The scan cannot judge quality: of tests, documents or reviews.
- A typed approval name is not a signature; real separation of duties needs platform-required reviews.
- GitLab, Azure and Bitbucket detection is weaker than GitHub (best effort or declared answers).
- HTML documents load the Mermaid library from a pinned CDN version; offline the diagram source stays visible.

- `browse` was exercised on Windows with Chrome and Edge only (macOS / Linux untested); its signed-in profile is a credential store: protect `.git/niyamsutra`. `eval` is read-only by an allow-list, but a page script runs in your signed-in profile: treat it as a credential store. The merge queue was tested with a fake `gh`, not against live GitHub. `brain` finds by words (BM25), not by embeddings. Mobile skills for Android and iOS describe the platform tools' documented commands and were not run on real devices.
- The guard is a seat belt. Its shell checks cannot see inside scripts or computed strings; the git hooks, CI and the approvals are the real controls. Freeze judges plain-path write targets only (variables, globs and interpreter one-liners are not judged). `guard.careful` lives in the committed config: a person can edit that file, so review changes to it.
- The egress log is per clone and forensic: it shows what the kit sent, not what other tools sent. `redact` and the second-opinion scan are heuristics.
- `canary`/`benchmark` check reachability and speed from one machine; they do not prove a feature works. `health` runs YOUR commands: it is only as good as they are.
- `second-opinion` commands for Codex and Gemini CLI follow their documented flags and were tested with a fake agent only.
- There is no browser daemon: `niyamsutra-qa-explore` uses the browser or HTTP tool your agent already has.

- The newer commands (security 2, eval, tune, trace, cleanroom, brain related, doc docx, browse a11y / motion / vitals) have automated tests but have NOT had a separate review round yet. The Word writer was checked by reading the zip back, not by opening it in Microsoft Word. a11y, motion and vitals were run against local test pages in Chrome / Edge on Windows. security finds patterns, not proof: access control, authentication flows and business logic still need a person.

> Still honest: 11 findings remain mitigated, not closed. The audit report lists each one with the reason and the action that closes it. The reviews were AI-assisted, not a third-party audit.

## 16. Configuration reference (`.niyamsutra/niyamsutra.config.json`)

| Key | Meaning | Default |
|---|---|---|
| `tools` | AI tools that get rule files | detected, else `agents` |
| `platform.kind/plan/ciLocation/declared` | Answers from `setup` | empty |
| `docs.format/dir/theme` | `md` or `md+html`; documents folder; `{primary, accent}` colours | `md` |
| `tracker.kind/baseUrl/projectKey/ticketPattern` | Jira or Redmine; ticket id pattern | none |
| `branches.pattern/protected/exempt` | Branch naming, protected bases, bot exemptions | `type/ABC-123-name` |
| `commits.pattern` | Commit message regex | Conventional Commits |
| `pr.maxChangedLines/maxFiles/ignore` | Size limits | 400 / 25 |
| `tests.exempt`, `allowNoTests` | Paths without test rule; documented exception | - |
| `coverage.threshold` | Minimum % for the coverage step | 80 |
| `commands.*` | Real build, test, coverage, lint, format, static, deps, sast, license commands (string or list) | detected stack |
| `strict` / `profile` | Strict mode | `standard` |
| `hitl.*` | Approval scope, independent reviewer, platform review, reviewer lists | agent scope |
| `artifacts.required`, `requireConstitutionCheck` | Make artifacts mandatory | false |
| `quality.hotfixWindowDays/maxPer100` | 3C limits | 7 / 10 |
| `guard.careful` | Ask before destructive commands (off = HUMAN-ONLY) | `true` |
| `redact.enabled\|block\|ignore` | Personal-data / secret check on push; fail instead of warn; path regexes to skip | off |
| `deploy.healthUrl\|command` | Written by `niyamsutra-deploy-config`; used by the canary skill | empty |
| `team.mode\|minVersion` | Hooks required or optional for every clone; minimum kit version | off |
| `health.min\|timeoutSec` | Fail `health` below this score; per-command time limit | 0 / 600 |
| `review.external.<name>` | Command (a list) used by `second-opinion` for that agent | claude -p, codex exec -, gemini -p |
| `browse.allowedHosts\|idleMinutes` | Only these hosts may be opened by `browse` (plus localhost); minutes of idle time before the headless browser closes | any host / 30 |
| `upgrade.channel` | `stable` (newest vX.Y.Z tag) or `main` (every merge) for `upgrade --git` | stable |
| `customTools` | Your own AI tools: `[{id, label, rules:{path}, skills:{path,format}, agents:{path,format}, commands:{path,format}}]`, see section 19 | none |
| `ledgers.allowRewrite` | Allow editing old ledger events (read from the base branch) | false |

## 17. If something goes wrong

| Symptom | Likely cause | Do |
|---|---|---|
| Push refused: report missing/old | Gate not run after last commit | `node .niyamsutra/scripts/niyamsutra.mjs gate`, commit `.niyamsutra/reports` |
| "Files out of sync" | Edited `.niyamsutra/src` or changed the tool list | `node .niyamsutra/scripts/niyamsutra.mjs gen` |
| Hooks do not run | `core.hooksPath` not set in this clone | `git config core.hooksPath .githooks`; `chmod +x .githooks/*` |
| Scan shows many UNKNOWN | Platform answers not saved / CLI not logged in | `node .niyamsutra/scripts/niyamsutra.mjs setup` or `gh auth login` |
| A tool's files are missing | Tool not in the selected list | `node .niyamsutra/scripts/niyamsutra.mjs setup --tools=...` |
| `approve` refused | You are in an AI agent shell | Run it in your own terminal |
| Anything else | - | `node .niyamsutra/scripts/niyamsutra.mjs doctor`, then `feedback add` |

## 18. One-click setup (any system)

One program does the whole first day for you and shows what it will do before it does it. Nothing is committed, pushed or approved. Safe to run again: it upgrades in place.

| System | How to start it |
|---|---|
| Windows | Double-click `NiyamSutra-Setup.cmd` in the kit folder, or **drag your project folder onto it**. PowerShell: `.\\NiyamSutra-Setup.ps1 C:\\work\\my-shop`. |
| macOS | Double-click `NiyamSutra-Setup.command` (first time: right-click > Open; if it will not run: `chmod +x NiyamSutra-Setup.command`). Or `./NiyamSutra-Setup.command ~/work/my-shop`. |
| Linux / Git Bash / CI | `./niyamsutra-setup.sh /path/to/project --yes` |
| Any system | `node one-click.mjs [project-or-folder] [--yes] [--tools=a,b] [--dry-run] [--no-open] [--depth N]` |

| Step | What happens | If it fails |
|---|---|---|
| 1. Where | Uses the folder you give. If the folder holds several projects (`.git`, `package.json`, `pom.xml`, `go.mod` ...), every project inside is set up on its own. | Not a folder, or the kit folder itself: it stops and says so. |
| 2. Which AI tools | Looks in the project (`.cursor`, `.claude`, `.kiro`, `.grok`, `.opencode`, `.gemini`, `.goose`, crewai dependency ...). If none: looks on this computer (`~/.claude`, `~/.kiro`, `~/.kiro/crew`, `~/.grok` ...) and asks you. `--tools=` overrides everything. | Nothing found anywhere: only the shared `AGENTS.md` is made. |
| 3. Plan | Prints projects and tools. Asks "Go?" (skipped with `--yes`). `--dry-run` stops here. | - |
| 4. Install | Runs the installer for those tools: `.niyamsutra`, hooks, CI files, tool files. | Shown as FAIL with the last lines; the other projects continue. |
| 5. Review and check | `project-review`, `gen`, `doctor` (BAD items are listed as "to fix", they do not stop anything), `maturity` scan. | Re-run is safe. |
| 6. Exports | `export`: level prompt pack always; Cowork plugin if Claude is a tool; Kiro Crew / CrewAI / Goose files if chosen. | - |
| 7. Kiro Crew copy | Only if Kiro Crew is a tool and you are in a terminal: asks (default No) before copying skills into `~/.kiro/crew/skills`. | Skipped in `--yes` mode and in AI agent shells (human-only). |
| 8. Report | Opens the maturity report (one project) or `niyamsutra-all-projects.html` (a folder). Prints how to start a ticket in each tool. | Not opened without a terminal or with `--no-open`; the path is printed. |

> What it does NOT do: set platform answers for you (run `setup` to tell the kit about GitHub Free / Enterprise / GitLab), fill the project context text (the skill `niyamsutra-steering` does that with a person), commit, push, approve, or touch files outside the project (except the Kiro Crew copy you confirm).

## 19. Agent platforms (Kiro Crew, Claude Cowork, Grok Build, CrewAI ...) and your own tools

Some tools read rule files from the project folder (Cursor, Claude Code ...). Others are **platforms** with their own place for skills or a YAML format. The kit covers both from the same source (`.niyamsutra/src`), so the content is identical everywhere.

| Platform | What it is | What the kit makes | How to use it |
|---|---|---|---|
| Claude Cowork / Claude Code plugin | Anthropic plugin = a folder with `.claude-plugin/plugin.json`, `skills/`, `agents/` | `export --target=cowork` -> `.niyamsutra/exports/cowork/niyamsutra-plugin/` and `niyamsutra-plugin.zip` | Cowork: upload the zip as a plugin. Claude Code: `claude --plugin-dir <folder>`. |
| Kiro Crew (AWS, open source) | Persistent agent workspace; its skills live in your home folder `~/.kiro/crew/skills` (or `$KIROCREW_HOME`) | Project files as for Kiro (steering, skills, agents, AGENTS.md) + `export --target=kirocrew` | `export --target=kirocrew --install` shows what it would copy; add `--yes` in your own terminal to copy. Add steering in the Crew dashboard. |
| Grok Build (xAI) | Terminal coding agent; reads AGENTS.md, `.grok/skills`, also CLAUDE.md | AGENTS.md + `.grok/skills/<name>/SKILL.md` | `/niyamsutra-workflow ABC-123`; `grok inspect` shows what it found. |
| Gemini CLI | Reads GEMINI.md and TOML commands | GEMINI.md + `.gemini/commands/<name>.toml` | `/niyamsutra-codegen ABC-123`; `/commands reload` after a change. |
| OpenCode | AGENTS.md, subagents and commands in markdown | `.opencode/agents/*.md` (subagent), `.opencode/commands/*.md` | `/niyamsutra-testgen`, `@niyamsutra-qa`. |
| Goose (Block) | Recipes in YAML | `.goosehints` + `.goose/recipes/<name>.yaml` (parameter `task`) | `goose run --recipe .goose/recipes/niyamsutra-codegen.yaml --params task=ABC-123` |
| CrewAI | Python framework; agents and tasks in YAML | `niyamsutra-crew/config/agents.yaml`, `tasks.yaml` (6 roles, one task per skill) | Copy into `src/<package>/config`; `crew.kickoff(inputs={"task": "ABC-123"})`. |
| "GrokBot", other bots and internal agents | No product by that name could be confirmed. Any tool with files or YAML can be added without code. | `customTools` entry in the config (below) | `gen` writes the files; `doctor` validates the entry. |

**Your own tool, no code.** Add an entry to `.niyamsutra/niyamsutra.config.json`. `{name}` is replaced by each skill or role name. Formats: `md` (name + description header), `plain` (no header), `mdc`, `toml`, `yaml`, `json`.

```
"customTools": [
  {
    "id": "mybot", "label": "My Bot",
    "rules":    { "path": ".mybot/rules.md" },
    "skills":   { "path": ".mybot/skills/{name}/SKILL.md", "format": "md" },
    "agents":   { "path": ".mybot/agents/{name}.yaml",    "format": "yaml" },
    "commands": { "path": ".mybot/commands/{name}.toml",  "format": "toml" }
  }
]
# then:  node .niyamsutra/scripts/niyamsutra.mjs gen   and   node .niyamsutra/scripts/niyamsutra.mjs doctor
```

- Safety: paths must stay inside the project and may not point at `.git`, `.githooks`, `.github/workflows`, `.github/CODEOWNERS`, the kit scripts or the config. An invalid entry is skipped by `gen` and shown as BAD by `doctor`.
- An id may not reuse a built-in tool id. At least one of rules, skills, agents, commands is required.

**Level prompts.** `export --target=prompts` writes one prompt for every level item (1A Constitution ... 3C Quality) as Markdown, YAML and JSON, plus `prompt-pack.md` with how to call a skill in each tool. Paste a prompt into any agent; replace `{task}` with the ticket id.

| Item | Skill | Proving command |
|---|---|---|
| 1A Constitution | `niyamsutra-constitution` | `gate` |
| 1B Prompt library and roles | `niyamsutra-steering` | `gen` |
| 1C Work artifacts | `niyamsutra-work-artifact` | `artifact lint` |
| 2A Tests with the code | `niyamsutra-testgen` | `gate` |
| 2B Secure, small, CI-checked change | `niyamsutra-pr-ready` | `gate`, `report` |
| 2C Review, closed ledger | `niyamsutra-review` | `review list` |
| 3A Roles and a named approver | `niyamsutra-workflow` | `approve` (person) |
| 3B Human in the loop, guards | `niyamsutra-hitl` | `doctor` |
| 3C Quality over time | `niyamsutra-debug` | `quality log` |

> Honest status: the file layouts for Kiro Crew (project level), Goose, OpenCode and Gemini commands follow vendor documentation found by web search; they were not opened in the real tools. If a tool ignores a file, ask it to read `.niyamsutra/src/skills/<name>/SKILL.md`, or change the path with `customTools`.

## 20. Safety: careful, freeze, guard

Agents are fast and literal. The guard is a seat belt for the moments when a command cannot be undone. It works on your machine, before the damage; CI and approvals stay the controls that cannot be skipped.

| Part | What it does | Who can change it |
|---|---|---|
| **careful** (on by default) | Never allowed: recursive delete of `/`, `~`, a drive or a parent folder; disk formatting; `DROP DATABASE`; fork bombs. Asks first: other recursive deletes, `git reset --hard`, `git clean`, discarding changes, `git branch -D`, stash drop, remote branch delete, `DROP TABLE`, `TRUNCATE`, `DELETE`/`UPDATE` without WHERE, `kubectl delete`, `terraform destroy`, docker prune, cloud delete, `npm publish`, repo delete. Cleaning `node_modules`, `dist`, `build`, caches is fine. | Anyone turns it on; `guard careful off` is HUMAN-ONLY |
| **freeze** | Edits are allowed only inside one folder (plus `--also` paths). Claude Code blocks Write/Edit and plain-path shell writes outside it; the git pre-commit hook refuses a commit with files outside it, for every AI tool. | Anyone starts a freeze; moving or widening one, and `guard unfreeze`, are HUMAN-ONLY |
| **guard on <folder>** | careful on + freeze, in one command, for risky work. | - |

```
node .niyamsutra/scripts/niyamsutra.mjs guard status
node .niyamsutra/scripts/niyamsutra.mjs guard check "git reset --hard HEAD~3"      # ASK: git reset --hard throws away uncommitted work
node .niyamsutra/scripts/niyamsutra.mjs guard freeze src --also tests          # edits only in src and tests
node .niyamsutra/scripts/niyamsutra.mjs guard unfreeze                          # a person
```

- This is a **seat belt**, not a sandbox. The checks read a command the way a shell does (quotes, newlines, `;` `&&` `|` `&`, subshells, `bash -c`, `powershell -Command`, `cmd /c`, `eval`, `xargs`) but cannot see inside a script file or a computed string. Real protection is the git hooks, CI and the approvals.
- In Claude Code the answer "ask" opens the normal permission question with the reason; the person decides. Other AI tools get the same rules as text (advisory).
- State is per clone (`.git/niyamsutra`), never committed. `guard.careful` is in the committed config, so the team shares it.
- Skills: `niyamsutra-ask-first`, `niyamsutra-edit-scope`, `niyamsutra-guard`.

## 21. Memory: decisions, learnings, context, retro

Chats end; projects do not. Four small tools keep what matters.

| Tool | Keeps | Committed? | Command |
|---|---|---|---|
| **decision** | A choice and WHY (options rejected, constraints). Append-only; a new decision can supersede an old one. | Yes, `.niyamsutra/data/events/decisions` | `decision add --title .. --why ..`, `list`, `show`, `redact` (human) |
| **learn** | Patterns, pitfalls and preferences a stranger cannot see in the code. | Yes | `learn add\|list\|search\|prune\|export` |
| **context** | Where I stopped: branch, uncommitted files, last commits, a note for the next session. | No (per clone) | `context save --note ..`, `restore`, `list`, `clear` |
| **retro** | Weekly facts: commits, authors, AI-assisted share, test lines per code line, fixes per feature, reverts, streak, escapes. | Report file in `.niyamsutra/reports` | `retro --days 7` |

- Secrets are refused on write (the same patterns as the gate). A leaked decision can be redacted by a person: the text is removed from every event file (git history still holds it: rewrite history if it was a real leak).
- Rule for agents (core rule 13): read `decision list` and `learn search` before non-trivial work; write after.
- Skills: `niyamsutra-decision`, `niyamsutra-learn`, `niyamsutra-context`, `niyamsutra-retro`.

## 22. What leaves the machine: egress, redact, second opinion, probes

Nothing leaves the machine unasked. When the kit does send something, a receipt is written first and the send is refused if the receipt cannot be written.

| Action | Goes to | Needs | Receipt |
|---|---|---|---|
| `second-opinion --with codex\|claude\|gemini` | The other agent's service, under YOUR login | `--yes`; a clean scan (no secrets / personal data); a person for `--send-anyway` | `outside-review` |
| `canary` / `benchmark` on a remote URL | That URL | `--yes` (localhost needs nothing) | `http-probe` |
| `upgrade --git <url>` | The git host | `--yes`, https or ssh URL | `git-clone` |
| `artifact push --yes`, `merge --yes` | Jira / Redmine / GitHub | As before | listed by the platform |

```
node .niyamsutra/scripts/niyamsutra.mjs egress list --last 10
node .niyamsutra/scripts/niyamsutra.mjs egress verify          # an edited line or a deletion in the middle breaks the chain; cutting off the newest receipts is NOT detected
node .niyamsutra/scripts/niyamsutra.mjs redact                  # staged files; --base = the branch; --all = every tracked file
```

- `redact` finds email addresses, international phone numbers, payment cards (Luhn), US SSN, Indian Aadhaar and PAN, IBAN (checksum) and every secret pattern of the gate. It shows only the first characters. Skipped on purpose: node_modules, vendor, dist, build, coverage, `tests/fixtures`, lock files, images/svg/pdf/zip, files over 512 KB and the kit's own folders; long lines are scanned in windows. Put fake data under `tests/fixtures` or list a path regex in `redact.ignore`. US phone numbers are found; nine-digit SSNs without dashes are not. Turn it into a push check with `config set redact.enabled true` (warns) and `redact.block true` (fails).
- The kit has no telemetry: it never phones home.

## 23. Release, upgrade, team mode, config

| Need | How |
|---|---|
| Release notes without merge conflicts | Each branch: `release fragment` -> `changelog.d/<branch>.md`. At merge time a person runs `release stamp --yes`: `CHANGELOG.md` gets the section, `VERSION` (or `package.json`) is bumped (patch unless a fragment asks for more), fragments are removed. Then tag. |
| Upgrade the kit in a project | `upgrade --kit <new kit folder> --check`, then `--yes` (or `--git <url> --yes`). It runs the new installer (your edited files are kept; new defaults land as `*.kit-new`), then the migrations newer than your version (`migrations/X.Y.Z.mjs` in the kit), then `gen`. **This RUNS code from the kit folder** (its installer and migrations) with your rights: only use a kit you trust; `--git` has no pin or checksum. |
| Every clone must have the hooks | `team init required [--min-version 0.1.0]` (a person): a Claude Code SessionStart hook tells each session exactly what is missing. Other tools: git hooks and CI still apply. |
| Change a setting | `config set pr.maxChangedLines 300`, `config get`, `config list`. Security-relevant keys are HUMAN-ONLY. |
| Keep skills small | `gen --budget`: a description is at most 260 characters; a skill body and the whole catalog can only shrink against `.niyamsutra/budget.json` (`--update` lowers the ceilings; raising one is a visible edit in a PR). |
| Know the tools | `tools status` shows every tool, its tier and whether its files exist. |

Skills: `niyamsutra-release`, `niyamsutra-ship`, `niyamsutra-merge-deploy` (type it), `niyamsutra-deploy-config`, `niyamsutra-write-skill`.

## 24. Skill catalog (64 skills)

Every skill is a short, tested procedure with the exact commands, the artifact it produces and where it stops for a person. "Starts by itself" means the tool may pick it up from your request; skills that ship, deploy or triage someone else's work only run when you type them (Claude Code, `disable-model-invocation`).

**Foundation**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-constitution` | Work inside the project constitution (1A) - load it before coding, check every change against all 13 topics, and record an adherence checklist. Use at the start of any coding task and before every PR. | Yes, if the tool allows |
| `niyamsutra-steering` | Review how this project already works (documents, conventions, look and feel), then create or refresh the project context so every AI tool starts with the same true facts. | Yes, if the tool allows |
| `niyamsutra-setup` | Ask the human where the code is hosted (GitHub Free/Team/Enterprise, GitLab, Azure, other), where CI is defined, which IDEs/AI tools the team uses and how documents should be written - then save the answers so the maturity scan is accurate. | Yes, if the tool allows |
| `niyamsutra-workflow` | The end-to-end NiyamSutra flow for one ticket - BA, Architect, Developer, QA, Reviewer, Documentation - with a human approval at every gate. Start here. | Yes, if the tool allows |
| `niyamsutra-upgrade` | Upgrade the NiyamSutra kit in a project to a newer version - check first, keep the team's edits, run migrations, verify - on the stable channel (newest release tag) or main. A person runs the real upgrade. | Yes, if the tool allows |

**Plan**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-idea-check` | Pressure-test an idea before any code - who has the problem, what they do today, the narrowest useful version, the riskiest assumption. Produces a design-doc artifact. Use before building anything new. | Yes, if the tool allows |
| `niyamsutra-spec` | Turn a vague request into an executable spec - behaviour, acceptance criteria, edge cases, test plan, rollout. Produces a spec artifact a developer or agent can build from without guessing. | Yes, if the tool allows |
| `niyamsutra-critique-product` | Critique a plan from the product side - right problem, right size? Agree the scope direction first - grow, keep or trim. Writes a plan-review artifact. Does not review code. | Yes, if the tool allows |
| `niyamsutra-critique-engineering` | Review a plan like an engineering manager - architecture, data flow, failure modes, security, tests, rollout. Writes a plan-review artifact. Use before coding any non-trivial change. | Yes, if the tool allows |
| `niyamsutra-critique-design` | Review the design of a plan before it is built - flows, states, empty and error screens, accessibility, consistency. Scores each dimension 0-10 and says what a 10 looks like. Writes a plan-review artifact. | Yes, if the tool allows |
| `niyamsutra-critique-devex` | Review the developer experience of an API, CLI, SDK or library plan - time to first success, error messages, docs, defaults, upgrade path. Writes a plan-review artifact. | Yes, if the tool allows |
| `niyamsutra-plan-all` | Run the planning reviews in order - product, design, developer experience, engineering - and bring back only the decisions a person must make. Use after a spec exists. | Yes, if the tool allows |
| `niyamsutra-estimate` | Estimate and break down work into tasks with ranges, assumptions, risks and confidence, as an estimate artifact. | Yes, if the tool allows |
| `niyamsutra-work-artifact` | Generate epics, stories, acceptance criteria, tasks, sub-tasks, defects, change requests, test cases, worklogs, standups from templates and log them in Jira/Redmine. | Yes, if the tool allows |
| `niyamsutra-design-system` | Write DESIGN.md for a project from what already exists (colours, fonts, spacing, components, logo) and the person's taste, so every later screen and every AI tool follows one visual system. Use before building UI. | Yes, if the tool allows |
| `niyamsutra-design-variants` | Produce three or four genuinely different design directions for one screen as real HTML files, screenshot them at desktop and phone size, and put them side by side so a person can choose. Use before committing to a UI. | Yes, if the tool allows |
| `niyamsutra-question-tuning` | Stop asking the same taste question twice - remember the person's answer (test style, commit language) and always ask again for anything with consequences. Use before asking the person any preference question. | Yes, if the tool allows |

**Build**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-codegen` | Generate code that follows the project architecture and constitution, with its tests in the same change. Use for any feature or integration implementation. | Yes, if the tool allows |
| `niyamsutra-refactor` | Refactor safely - behaviour unchanged, tests first, small steps, in a separate PR from feature work. | Yes, if the tool allows |
| `niyamsutra-debug` | Debugging and root-cause analysis - reproduce, isolate, prove the cause, fix with a regression test. | Yes, if the tool allows |
| `niyamsutra-testgen` | Generate tests - unit, negative/edge, integration, contract, component, regression, e2e, perf, security - plus fixtures, mapped to acceptance criteria. | Yes, if the tool allows |
| `niyamsutra-migration` | Write data/schema migration scripts safely - versioned, reversible or explicitly irreversible, tested, with a rollback note (3B). | Yes, if the tool allows |
| `niyamsutra-iac` | Write configuration and infrastructure-as-code (Terraform, Bicep, CloudFormation, Helm, Docker, CI config) with plan review, least privilege and no secrets (3B). | Yes, if the tool allows |
| `niyamsutra-integration` | Build third-party and API integrations behind a contract - timeouts, retries, idempotency, error mapping, contract tests, no secrets in code (3B). | Yes, if the tool allows |
| `niyamsutra-deslop` | Find duplicated, dead or over-complicated code and recommend at most three safe clean-ups by value. Recommendations only; no edits until a person picks one. | Yes, if the tool allows |
| `niyamsutra-design-to-page` | Turn an approved mockup or variant into production HTML/CSS in the project's own stack and design tokens - semantic, accessible, responsive, with every state - and verify it in a browser at phone and desktop size. | Yes, if the tool allows |
| `niyamsutra-design-motion` | Check and design motion - what moves, why, how long, and whether the page respects reduced-motion and stays cheap to render. Measured with the built-in browser (browse motion), not by eye. | Yes, if the tool allows |

**Check**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-verify` | Run the project's own build, lint, type check and tests, fix what fails, repeat until green. Stops after 3 failed attempts on the same failure. Never weakens a check. | Yes, if the tool allows |
| `niyamsutra-test-audit` | Find tests that cost more than they protect - duplicates, tests of mocks, sleeps, snapshot churn, never-failing tests. Report only; nothing is deleted without a person's yes. | Yes, if the tool allows |
| `niyamsutra-health` | Measure code health 0-10 from the project's own commands (tests, lint, types, build, dependencies) with a trend, then propose the smallest fixes by weight. Use weekly or before a release. | Yes, if the tool allows |
| `niyamsutra-qa-explore` | QA a running app, API or CLI like a tester - explore, reproduce each bug, write a failing regression test, fix, re-check. Uses whatever browser or HTTP tool your agent has. Writes a qa-report artifact. | Yes, if the tool allows |
| `niyamsutra-browse` | Drive a real browser (the Chrome or Edge already installed) to look at a site, click, fill forms, scrape tables, read console errors, take screenshots at phone and desktop size. A person signs in once; you never see a password. | Yes, if the tool allows |
| `niyamsutra-design-review` | Audit a RUNNING screen like a senior designer - hierarchy, spacing, type, colour, states, accessibility, responsive - with screenshots, then fix the mechanical issues in small commits. Writes a design-review artifact. | Yes, if the tool allows |
| `niyamsutra-newcomer-test` | Review a developer product (API, CLI, SDK, library) by actually using it from zero - time to first success, every error you hit, docs that lied. Measures and reports; fixes docs and messages only when asked. | Yes, if the tool allows |
| `niyamsutra-mobile-qa` | Test the mobile experience - responsive web at phone sizes with the browser tool, and native apps on an Android emulator (adb) or iOS simulator (simctl) when those tools exist. Reports what was and was not tested. | Yes, if the tool allows |
| `niyamsutra-security-audit` | Security audit with a person - run the facts report, then a STRIDE and OWASP review of what the project really does, with a threat-model artifact and a ranked fix list. Use before a release and when auth, payments or personal data are touched. | Yes, if the tool allows |
| `niyamsutra-review` | AI code review against the constitution; records every finding in the 2C ledger by category and severity. | Yes, if the tool allows |
| `niyamsutra-review-autofix` | Fix the MECHANICAL findings of a review (formatting, unused code, typos, missing null checks that tests prove, obvious lint) in separate small commits with tests green; leave design and behaviour changes to a person. | Yes, if the tool allows |
| `niyamsutra-review-disposition` | Close every AI review finding as resolved, rejected with reason, or deferred with ticket - never silently dismissed (2C). | Yes, if the tool allows |
| `niyamsutra-second-opinion` | Ask a different coding agent (Claude, Codex or Gemini CLI) to review this branch's diff and import its findings into the review ledger. Needs the person's yes; secrets and personal data stop it. | Yes, if the tool allows |
| `niyamsutra-eval-plan` | Plan a paid or slow evaluation before spending anything - the question, success bar, arms, data, budget and stop rules, a $0 dry run, then a tiny priced pilot. Writes an eval-plan artifact; a person approves the spend. | Yes, if the tool allows |

**Ship and operate**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-pr-ready` | Make a branch ready for pull request - run the full gate, fix failures, and fill the PR template. Use before every push or PR. | Yes, if the tool allows |
| `niyamsutra-ship` | Take a finished branch to an open pull request - sync with the base, run the gate, write the release fragment, fill the PR template - then stop. Never merges. Run only when the person types it. | No: type it |
| `niyamsutra-release` | Write the release note fragment for a branch and explain the version bump. A person stamps the release. Use at the end of every user-visible change. | Yes, if the tool allows |
| `niyamsutra-release-notes` | Release and deployment notes from merged tickets - user-visible changes, fixes, breaking changes, deploy steps, rollback. | Yes, if the tool allows |
| `niyamsutra-release-docs` | Before a release, check that the docs match what the code now does - README, guides, API docs, config reference, examples, changelog fragment - and fix or list every mismatch. Use during ship. | Yes, if the tool allows |
| `niyamsutra-merge-train` | Merge several approved pull requests safely one after another - each brought up to date with the new main and re-checked by the gatekeeper - and stop at the first failure. The person runs the real merge. | Yes, if the tool allows |
| `niyamsutra-merge-deploy` | After a person approved the PR - merge through the gatekeeper, wait for CI, deploy using the deploy plan, verify health and watch with a canary. Run only when the person types it. | No: type it |
| `niyamsutra-deploy-config` | One-time setup of how this project is released - platform, exact deploy command, health URL, rollback, who approves. Writes the deploy-plan artifact and the deploy settings. | Yes, if the tool allows |
| `niyamsutra-canary` | Watch a freshly deployed site for a few minutes - wrong status, errors, slow answers - and write a canary-report. Use right after every deploy. | Yes, if the tool allows |
| `niyamsutra-benchmark` | Measure response time before and after a change and fail on a regression - baseline, compare, report. Use for performance-sensitive pages and endpoints. | Yes, if the tool allows |
| `niyamsutra-modernize` | Triage a stale pull request - MODERNIZE (rebase and continue), REWORK (idea good, approach outdated) or CLOSE - with reasons. Recommends only; a person closes or merges. Run only when asked. | No: type it |

**Safety, people and memory**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-hitl` | Request and record named-human approval of agent-generated artifacts and code (3A, 3B). The agent never approves its own work. | Yes, if the tool allows |
| `niyamsutra-ask-first` | Explain and use the destructive-command guard - what it blocks, what it asks about, how to turn it on, and why. Use when working near production, data, infrastructure or git history. | Yes, if the tool allows |
| `niyamsutra-edit-scope` | Limit edits to one folder while debugging or doing a focused change, so nothing else is touched by accident. Lift it only by a person's decision. | Yes, if the tool allows |
| `niyamsutra-guard` | Start-of-task safety check for risky work - production data, migrations, infrastructure, release. Turns on careful and a freeze, lists what must not be touched. | Yes, if the tool allows |
| `niyamsutra-learn` | Keep what was learned - patterns, pitfalls, preferences - so the next session starts smarter. Search before a task, add after it. Secrets are refused. | Yes, if the tool allows |
| `niyamsutra-context` | Save where you stopped (branch, changes, next step) and restore it in a fresh chat, so a long task survives a context reset. Use before ending a session or when context is nearly full. | Yes, if the tool allows |
| `niyamsutra-decision` | Record a decision and why - architecture, scope, library, trade-off - so nobody re-argues it later. Append-only and committed. Use whenever a choice between real options is made. | Yes, if the tool allows |
| `niyamsutra-retro` | Weekly team retrospective from git facts - commits, who, AI share, test ratio, fixes vs features, reverts, streak. Facilitates the conversation; blames no one. | Yes, if the tool allows |
| `niyamsutra-brain` | Find the right place in a project by meaning - ranked code, docs, decisions and learnings with file:line - before grepping blindly. Builds a private local index; nothing is sent anywhere. | Yes, if the tool allows |

**Documents and skills**

| Skill | What it does / when to use it | Starts by itself? |
|---|---|---|
| `niyamsutra-docgen` | Create or update project documents (Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook, Onboarding) - ASK which document and level first, Markdown by default, HTML only if asked. | Yes, if the tool allows |
| `niyamsutra-diagram` | Turn a plain-English description of a system or flow into a clear Mermaid diagram plus a reading guide. Use for architecture, sequence, state and data diagrams in docs and reviews. | Yes, if the tool allows |
| `niyamsutra-write-skill` | Write or change an NiyamSutra skill the right way - one job, a sharp description, short steps, the commands it uses, a stop point - and check it with the size budget and gen. | Yes, if the tool allows |

## 25. Using NiyamSutra with other tools

NiyamSutra is a rules, gate and evidence layer. It does not replace your AI coding tool, CI system, scanners or tracker.

| You already use | What it does | What NiyamSutra adds |
|---|---|---|
| An AI coding tool | Writes and reviews code. | The same rules, skills and human-approval stops in every tool the team uses. |
| CI and branch protection | Runs checks on the server. | One gate that runs the same way on a laptop and in CI, and a per-branch report. |
| Security scanners | Find known problem patterns. | Runs them as gate steps and keeps the findings ledger. |
| An issue tracker | Holds tickets. | Templates for stories, tasks and test cases, pushed only after a person approves. |

Use them together: each keeps its own job.

## 26. A real browser for QA, scraping and screenshots (`browse`)

`browse` drives the Chrome, Edge, Brave or Chromium that is **already installed**. Nothing is downloaded and nothing is compiled. It speaks the browser's DevTools protocol over a local connection written inside the kit (no packages). One command per action, so an AI tool or a person can use it the same way.

| I want to... | Command |
|---|---|
| Start / stop the browser | `browse start` (headless), `browse stop`, `browse status` |
| Open a page | `browse goto http://localhost:3000`. A site on the internet needs `--yes`; an egress receipt is written first; `browse.allowedHosts` can limit hosts. |
| See what is on the page | `browse text`, `browse snapshot` (headings and numbered clickable things `@e1 ...`), `browse scrape table\|links\|list` |
| Act | `browse click @e3` or `text=Sign in` or a CSS selector; `fill`, `select`, `press Enter`, `wait` |
| Evidence | `browse screenshot --full`, `browse pdf`, `browse console` (errors since start), `browse network` (failed requests) |
| Phone and tablet size | `browse viewport iphone\|pixel\|ipad\|390x844`, then screenshot; `viewport desktop` to return. This is emulation, not a device. |
| Test something logged in | A **person** runs `browse login <url>` (a visible window) and signs in. The session stays in a private profile (`.git/niyamsutra`, never committed). The AI tool never sees a password or a cookie. |
| Check accessibility | `browse a11y <url>`: language, title, alt text, labels, names, heading order, duplicate ids, disabled zoom, text contrast, touch targets. Mechanical WCAG basics, not a screen-reader test. |
| Check colours against DESIGN.md | `design check` lists colours used in the code that are not tokens in DESIGN.md (`--strict` exits 1). |
| Time a new developer | `devex run --yes --steps "npm ci;;npm test"` (or `--from-readme`) runs the setup steps on a fresh clone with a minimal environment, times each, stops at the first failure and compares with `devex.maxSeconds`. |
| Tidy branches | `modernize` lists branches already merged (with the delete command) and stale unmerged ones; open stale PRs too when `gh` is installed. It deletes nothing. |
| Review old learnings | `learn stale` lists learnings that name a deleted file or are older than 180 days, with the `learn prune` command. |
| Fail a slow page | `benchmark --url U --max-total 800 --max-ttfb 300` (or `perf.budget` in the config) exits 1 when the median is over budget. |
| Clean up with evidence | `deslop` lists the top clean-up recommendations (duplicate blocks, unused exports, commented-out code, oversized files); `test-audit` finds tests that cannot fail or hide others (no assertions, empty, `.only` left in, skipped, fixed sleeps); both read git files only and a person decides. |
| Keep skills and diagrams healthy | `skill lint` checks every skill (front matter, size, commands that no longer exist, risky or hidden instructions); `diagram check` validates Mermaid blocks in Markdown (known type, balanced brackets and quotes, declared participants). |
| Watch several pages after a deploy | `canary --url https://site --yes --paths /,/login --contains "Welcome"` asks each page every round and fails when a page answers an error, is slow, or answers 200 without the expected text. |
| See where the team reworks | `retro` names the code files changed most often (hotspots) and compares the commit count with the period before. |
| Stop a falling health score | `health --max-drop 1` (or `health.maxDrop` in the config) fails when the score fell more than 1 since the last run; the report names the slowest check. |
| See what changed since I stopped | `context diff <name>` lists the commits and files that changed since `context save`, with the note written then. |
| Check a deploy plan before approval | `deploy check` reads `deploy.*` in the config and the deploy-plan document and lists what is open: command, secret in the command, https health URL, rollback, approver, unfilled steps, CI file. `--strict` fails on any open item. Nothing is deployed. |
| Find documents that fell behind | `doc drift --base main` fails when code changed and no document did, when the version is missing from the changelog, or when a link between Markdown files points at nothing. |
| Find old remembered answers | `tune stale --days 180` lists remembered taste answers older than 180 days so they are confirmed again or removed. |
| Word file with a contents list | `doc docx file.md --toc` puts a contents list of the headings under the title. |
| Find broken links on a page | `linkcheck --url http://localhost:3000` requests the links of one page that stay on the same site and lists broken ones; links to other sites are not requested. |
| Check text and background contrast | `design contrast` reads the text and background colours named in DESIGN.md and fails when a pair is below 4.5 (WCAG AA body text). |
| Carry knowledge to another machine | `brain pack --out pack.json`, then `brain unpack pack.json` (a dry run) and `brain unpack pack.json --yes`. Decisions and learnings only; a pack with a secret is refused; importing twice adds nothing. |
| Catch a visual change | `browse compare home http://localhost:3000` saves a baseline PNG (commit it) and later fails when more than 0.1% of pixels differ, writing a diff image with changes in red. Accepting a change (`--update`) is human-only. |
| Generate motion that is already safe | `motion new fade-in,slide-up,pulse --out src/motion.css` writes CSS that moves only transform and opacity and ships its reduced-motion rule; `motion list` shows presets. Check any page with `browse motion`. |
| Check motion | `browse motion <url>`: lists animations, switches reduced motion on and checks what still runs, flags layout-property animation, long animations and autoplaying video. |
| Measure speed the way visitors feel it | `browse vitals <url>`: first byte, first contentful paint, largest contentful paint and layout shift, rated good / needs work / poor; one lab run, no INP, no throttling. |
| Repeat a test | `browse flow save signup --last 6`, `browse flow run signup`. Flows are plain files in `.niyamsutra/browser-flows`. |
| Make a PDF of a document | `niyamsutra doc pdf docs/guide.md` uses the same engine; `niyamsutra doc docx docs/guide.md` writes a Word file. |

- Safety by design: page text is shown with a banner and is never an instruction; `fill` refuses password, card and one-time-code fields; `eval` is read-only by an allow-list (no assignments, no `[...]` access, no cookies, storage or requests); a redirect or link that leaves this machine is refused without `--yes`, a receipt and the allowed-hosts list; `login` and `reset` are human-only; only http(s) pages open; credentials inside URLs are refused; the debugging port listens on 127.0.0.1 only; an idle headless browser closes after 30 minutes.
- What it does NOT do on purpose: copy cookies out of your everyday browser, share a logged-in browser with other agents, stealth mode.
- Skills: `niyamsutra-browse`, `niyamsutra-qa-explore`, `niyamsutra-design-review`, `niyamsutra-design-variants`, `niyamsutra-mobile-qa`, `niyamsutra-design-to-page`.

## 27. Brain, security audit, merge train, release channels, many-project reports

| Need | How |
|---|---|
| Find code, docs, decisions by meaning | `brain search retry backoff payment` ranks the right chunks (BM25) with file:line; decisions and learnings are searched too. Private: the index lives in `.git/niyamsutra`, nothing is sent anywhere. Across machines it works through git, because decisions and learnings are committed and the index is rebuilt from the clone. Kit text and dependencies are not indexed; lines that look like secrets are never printed. |
| A security report from facts | `security` collects committed secret files, secret and personal-data scan, your own dependency / SAST / licence commands, SECURITY.md, CODEOWNERS, dependabot, lock file, risky code patterns, and with `--url` the HTTP security headers, cookie flags and technology disclosure of a site. The skill `niyamsutra-security-audit` then runs a STRIDE / OWASP review with a person and writes a `threat-model` artifact. |
| A deeper security report | `security --history 300 --sbom --ledger` also reads CI workflows (fork code with secrets, script injection, unpinned actions, token permissions), Dockerfiles, lock files (insecure sources, missing integrity hashes, install scripts), secrets in the last N commits, writes a CycloneDX bill of materials, maps every row to OWASP Top 10 (2021) and STRIDE, shows what changed since the last run and ends with a table of the OWASP categories no automated check reaches. `--ledger` makes each FAIL / WARN an open review finding. |
| Know what the team decided about a file | `brain related src/payment.js` lists the decisions and learnings that name the file and the closest other places. Across machines the knowledge travels in git. |
| Share what the team knows through git | `brain digest` writes `.niyamsutra/team-knowledge.md` (decisions, learnings, remembered preferences); commit it. `brain digest --check` fails when it is stale, so CI can enforce it. |
| Prove acceptance criteria are tested | `trace docs/spec-14.md` (or the spec id): every `AC-n` is COVERED or MISSING; a test counts when it names the criterion and the spec id. A link check, not a quality check. |
| Stop asking the same question | `tune set test-style "node:test, no mocks"` then `tune get test-style`. Refused for approvals, deploys, deletes, security, money, access. |
| Pre-registered evaluations | `eval new demo`, write cases, a person runs `eval lock demo`, then `eval run demo`: pass rate recorded, a worse run is called out, a changed file after locking is refused. The kit calls no model; your commands (and their cost) are yours. |
| Works on a fresh checkout? | `cleanroom` clones the committed code, installs and runs build, lint and test with a minimal environment; `--docker node:20` runs the same steps in an image. |
| Word files | `doc docx docs/guide.md` writes a .docx without extra software (headings, lists, tables, code, links); `doc pdf` writes a PDF. |
| Merge several PRs safely | `queue add 12`, `queue add 15`, `queue run` (dry run), a person runs `queue run --yes`: merge the first, update the next branch, wait for its checks, merge, stop at the first failure. Each PR passes the same gatekeeper as `merge`. Updating a branch gives it a new head commit, so earlier approvals no longer count: the train stops and asks for a new approval (or run it with `--no-update`). |
| Stable or main releases of the kit | `upgrade --git <url\|folder> --channel stable --check --yes` picks the newest `vX.Y.Z` tag; `--channel main` follows every merge; `--ref` picks an exact tag. A folder on your machine needs no `--yes`. |
| One overview for many projects | `retro --folder <dir>` and `health --folder <dir>` ask every project's own kit and need `--yes` and a person (they run the own scripts of each project) and write `.niyamsutra/reports/niyamsutra-retro-all.md` / `niyamsutra-health-all.md` inside this project; `scan.mjs <dir>` and `install.mjs <dir> --all` do the same for maturity and install. |

## 28. Design, QA and mobile skills (what they use, what they cannot do)

| Skill | What it does | Needs |
|---|---|---|
| `niyamsutra-design-system` | Writes DESIGN.md from the project's real colours, fonts and screens plus the person's taste | project-review brand detection |
| `niyamsutra-design-variants` | 3-4 genuinely different HTML directions for one screen, screenshots at desktop and phone size, a comparison board | `browse` |
| `niyamsutra-design-to-page` | Approved mockup to production HTML/CSS in the project's stack, every state, verified at phone and desktop width | `browse` |
| `niyamsutra-design-review` | Live design audit with scores, screenshots and small mechanical fixes; `design-review` artifact | `browse` |
| `niyamsutra-newcomer-test` | Uses an API, CLI or library from zero and measures time to first success and every error | a scratch folder |
| `niyamsutra-mobile-qa` | Responsive web with `browse`; Android emulator or device with `adb`; iOS simulator with `xcrun simctl` | adb / Xcode only for native apps |
| `niyamsutra-security-audit`, `niyamsutra-review-autofix`, `niyamsutra-release-docs`, `niyamsutra-eval-plan`, `niyamsutra-brain`, `niyamsutra-merge-train`, `niyamsutra-upgrade`, `niyamsutra-browse` | See the catalog in section 24 | - |

> Honest limits: motion is measured and advised on, not generated; there is no real-iPhone testing and no hosted cross-machine knowledge base; paid evaluations have a procedure and an artifact but no harness. The Android and iOS commands follow the platform tools' documentation and were not run on devices by the kit.

## 29. Glossary (for non-developers)

| Term | Plain meaning |
|---|---|
| Gate | The set of automatic checks every change must pass. |
| Hook | A small script git runs on your machine at commit or push. |
| CI | Automatic checks that run on a server for each pull request. |
| Pull request (PR) | A proposal to merge a branch into the main code. |
| Ledger | An append-only record (who decided what, when). |
| Artifact | A written work product: story, task list, test cases, decision record. |
| Agent / AI tool | Software that writes code or text on request. |
| Constitution | The written rules every AI tool must follow. |
| Skill | A reusable instruction file an AI tool can be told to follow. |
| SAST | Automatic scan of source code for security problems. |
| Ruleset / branch protection | Platform settings that stop direct pushes and demand reviews and passing checks. |
| Careful / freeze | The guard: careful asks before a destructive command; freeze limits edits to one folder. |
| Egress receipt | A line written BEFORE the kit sends anything off this machine, chained so edits are noticed. |
| Fragment | A small release-note file per branch (changelog.d) so CHANGELOG.md never has merge conflicts. |
| Migration | A small script that moves a project from one kit version to the next when you upgrade. |
| Tier | How much the kit can vouch for a tool: enforced, generated, experimental, rules-only. |
| Canary | A short watch of a freshly deployed site to see if it still answers. |
| Declared (answer) | A fact you told the kit; shown as "not verified". |
