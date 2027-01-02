# Architecture

**In short:** Plain files and small scripts inside your repository, with no server.
Local checks help; [CI](16-limits-and-glossary.md#glossary) with required reviews is what really holds.

NiyamSutra is a set of plain files and small Node scripts that live inside your repository. There is no server and no account. It writes your team's rules into the files your AI tools read, checks each change on your machine and again in CI, and records who approved it. The checks on your machine are helpful but can be skipped. CI with branch protection and required reviews is what really holds.

## Summary

- Your AI tool reads the rules. Where the tool supports [hooks](16-limits-and-glossary.md#glossary), a hook can refuse some commands before they run.
- git hooks check commits and pushes. A person can skip them.
- CI runs the [gate](16-limits-and-glossary.md#glossary) again, with the scripts and settings of the branch you merge into.
- Only your git platform can stop a merge. The kit cannot do that by itself on every plan.
- Nothing is sent off your machine by the kit unless a command or a setting asks for it.

## Design goals

| Goal | Consequence |
|---|---|
| Works with any AI tool | Rules live in one source and are generated per tool |
| Nothing to host | Files and git only |
| No supply-chain surface of its own | Zero dependencies |
| Hard to weaken quietly | CI runs the base branch's gate scripts; changes to control files are reported for review |
| Honest | Unknown is reported as unknown |

## System context

![A developer asks an AI tool for a change. The tool works inside the repository, where the kit keeps rules, hooks, gate and records. The repository is pushed to a git host that runs CI. Other services are reached only when asked.](../../img/arch-context.svg)

![The journey of one change from request to merge](../../img/journey.svg)

## Install and generate

![Install copies the kit into the project, writes git hooks and CI files, then generates the rule files for the chosen AI tools from one source.](../../img/arch-install.svg)

![One source of rules becomes files for every tool](../../img/one-source.svg)

- The installer keeps files you edited. A newer default is written beside yours as `<file>.kit-new`.
- git hooks are switched on only if `core.hooksPath` is not already set to something else.
- In a sub-folder of a bigger repository the CI files are not installed. The installer says what to copy.

## Hooks and gate

![An agent command meets the tool hook, which allows, asks or refuses. A commit runs quick checks. A push runs the full gate and needs a fresh report. CI runs the gate again, then a person approves and merges.](../../img/arch-gate.svg)

![Five layers of protection](../../img/layers.svg)

Each layer catches some of what the one above missed. Layers 1 to 3 can be skipped by a determined person. Layers 4 and 5 are the real controls.

A tool hook only sees the command or file path the tool hands to it. Not every AI tool has hooks, and some tools carry on when a hook crashes. See [AI tools](11-ai-tools.md).

## CI flow

![For a pull request CI checks that rule files are in sync, swaps in the base branch's gate scripts and settings, verifies the report and runs the gate. Secret, code and dependency scans run as separate jobs.](../../img/arch-ci.svg)

This is the GitHub workflow the kit installs.

- The gate scripts and the configuration come from the base branch. The first install pull request has none there, so it uses its own.
- The workflow file itself comes from the pull request. A pull request can edit it. Protect `.github/` with code owner review.
- The committed report is not required for dependency-update bots.
- The GitHub review check applies by default to pull requests marked as AI-assisted or that change control files.

## Data flow

![Code, records, reports and send receipts stay on your machine. The kit sends data only when asked, to your tracker, your git host, public vulnerability and package registries, a URL you give or a second AI tool. Your own AI tool and your own build commands send data the kit does not control.](../../img/arch-data.svg)

| What can leave | Where it goes | When |
|---|---|---|
| Story or comment text | Your tracker | `artifact push --yes` |
| Review lookup | Your repository on GitHub | The gate in CI |
| Repository settings lookup | Your repository on GitHub | `maturity --online` or `net.online`, when the GitHub command line tool is logged in |
| The branch diff | A second AI tool you name | `second-opinion --yes` |
| Package names and versions | Public vulnerability databases and package registries | `intel --yes`, `vet --yes`, or `installGuard.online` |
| Product names | A public end-of-life list | `eol --yes` |
| A leaked key | The provider that issued it | `leak --verify --yes`, person only |
| Requests to a site | The URL you give | `canary`, `benchmark`, `security --url`, `linkcheck`, `browse` |
| A download | The git server you give | `upgrade --git`, `agent-scan <url>` |

The kit writes a receipt before it sends (`egress list`), and `NIYAMSUTRA_OFFLINE=1` or `net.offline` stops its sends.

One gap: for a self-hosted GitHub server, the repository settings lookup writes no receipt. Your AI tool and your own build and test commands are not covered by receipts or the offline switch.

## Threat model

| Threat | Control | What it cannot stop |
|---|---|---|
| A secret is committed | Pattern scan at commit and in the gate; a separate secret scan job in CI | Formats no rule knows; a key already pushed stays in history and must be rotated |
| A destructive command | `guard` refuses some and asks about others, in tools with hooks | Tools without hooks; commands hidden inside a script; a person at a terminal |
| An [agent](16-limits-and-glossary.md#glossary) skips the git hooks | The tool hook refuses `--no-verify` and changes to the hooks path | A person, or a tool without hooks. CI is what catches the change |
| An agent approves its own work | Approval commands refuse in a shell that looks like an agent | It is detection, not identity: an agent that hides its markers in an unhooked tool can pass |
| An agent edits the kit or the records | The tool hook refuses writes to protected paths | A program the agent writes and then runs can change files |
| A pull request weakens its own gate | CI uses base branch scripts and settings, and reports changed control files | Edits to the workflow file, tests or build scripts. Code owner approval is checked only when the GitHub review check applies, and fails only in `strict` mode |
| A setting is quietly loosened | The gate fails in CI unless a person approved the change | A platform admin who merges anyway |
| Records are edited or deleted | The gate checks that [ledgers](16-limits-and-glossary.md#glossary) only grow | Someone who can rewrite history on the main branch |
| A merge without review | Gate review check, `merge` command, watch workflow | Without branch protection the watch workflow only reports afterwards |
| A bad package is added | `vet` in the tool hook; `intel` snapshot read by the gate | Threats nobody has published yet; installs run outside a hooked tool |
| Unsafe hooks or servers in AI tool settings | `agent-scan` and the gate compare with what a person accepted | With no baseline recorded the gate row is skipped |
| Data leaves unnoticed | Explicit yes, receipts, offline switch | Your AI tool, your own build and test commands, the self-hosted lookup noted above; receipts stay in one clone |
| A tampered kit | Checksum on release bundles; `verify` compares installed files | `upgrade --kit` runs code from the folder you give it; `verify` cannot judge a kit that was bad from the start |

## Module map

Generated from `payload/scripts` by `tools/build-module-map.mjs`. Do not edit the table by hand.

<!-- module-map:start -->
| Module | What its own header says |
|---|---|
| `adapters.mjs` | Pre-tool hooks for other agents: read that tool's payload, ask the one rule engine, answer in that tool's words. |
| `agentscan.mjs` | agent-scan: AI agent config can run commands the moment a folder is opened. |
| `artifact.mjs` | 1C / 3A: work artifacts from templates, lint, and push to Jira / Redmine. |
| `audits.mjs` | Four read-only audits that turn skills into measured reports (all use git ls-files, no network). |
| `brain.mjs` | brain: a private, local, searchable memory of THIS project - code, docs, decisions, learnings - ranked by relevance (BM25), no service, no embeddings sent anywhere. |
| `brand.mjs` | Detects the project's own look (logo, colours, name) so generated documents use it. |
| `browse.mjs` | browse: drive a REAL browser (the Chrome / Edge / Chromium already on the machine) with no dependencies and no download. |
| `checks.mjs` | Two questions the gate asks: is this a real test, and does this new line look unsafe? |
| `cleanroom.mjs` | cleanroom [--docker IMAGE] [--keep-env] [--only build,test] [--keep]: "does it work on a fresh checkout?" Clones the COMMITTED state of this repository into a temporary folder, installs, then runs your configured build / lint / test commands there with a minimal environment (no tokens, no local config), so "works on my machine" is found before CI finds it. |
| `compliance.mjs` | compliance cra [--now &lt;ISO time&gt;]: EU Cyber Resilience Act readiness pack in .niyamsutra/reports/cra/. |
| `config.mjs` | config list / get &lt;key&gt; / set &lt;key&gt; &lt;value&gt; Edit .niyamsutra/niyamsutra.config.json without opening it. |
| `doc.mjs` | Project documents (Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook, Onboarding). |
| `docs.mjs` | Documentation auto-update: regenerate tool files, refresh the folder map in the project context, and (with --changelog) draft a changelog from Conventional Commits. |
| `doctor.mjs` | Setup health check. |
| `docx.mjs` | Markdown -&gt; Word (.docx) with no dependency: a hand-written ZIP (stored + deflate, CRC32) around the minimal WordprocessingML parts. |
| `egress.mjs` | Egress receipts: every time the kit sends something off this machine (tracker push, merge, outside review, canary, kit download), a hash-chained line is written FIRST. |
| `eol.mjs` | eol: runtimes, frameworks, databases and base images that are at or near end of life, from a dated copy of endoflife.date. |
| `evalrun.mjs` | eval new/lock/run/list: a small, honest evaluation runner. |
| `export.mjs` | Packages the kit's skills / roles / level prompts for agent PLATFORMS that do not read files from the project folder. |
| `external.mjs` | Ask ANOTHER coding agent to review this branch's diff and put its findings into the review ledger (source "external:&lt;name&gt;"). |
| `extras.mjs` | Small, measured commands that make single skills stronger than advice. |
| `fakegreen.mjs` | Did this change make the build green by looking away? Read the diff for skipped tests, fewer checks and silenced errors. |
| `feedback.mjs` | Feedback log for the kit in THIS project: bugs, ideas, questions, praise. |
| `fix.mjs` | fix: mechanical fixes only. |
| `gate.mjs` | The local CI gate (2A, 2B plus the 1A/1C/2C/3A/3B checks). |
| `gen.mjs` | Generates every tool's rule/skill/agent files from .niyamsutra/src (single source of truth). |
| `guard.mjs` | careful / freeze / guard: stop an agent (or a tired person) from doing the irreversible thing. |
| `health.mjs` | health [--fast]: one number (0-10) for the code health of THIS project, from the commands you already configured (config.commands). |
| `hitl.mjs` | 3A / 3B: human-in-the-loop approvals by a named person (recorded in git; GitHub PR review is the stronger record in CI). |
| `intel.mjs` | intel: are the exact versions this project locks known to be vulnerable, actively exploited or malicious? |
| `inventory.mjs` | What the project depends on, from its lock files. |
| `leak.mjs` | leak: a key got out. |
| `levels.mjs` | The prompt for every level item (1A..3C): what to tell ANY agent. |
| `levelup.mjs` | Small, measured commands (1.9.0) that make single skills stronger than advice. |
| `lib.mjs` | Shared helpers. |
| `many.mjs` | retro --folder &lt;dir&gt; / health --folder &lt;dir&gt;: the same report for every project in a folder that has the kit installed (one overview). |
| `maturity.mjs` | Maturity scan: reads the CURRENT codebase (any stack), scores 1A..3C + platform fit, remembers progress. |
| `mcp.mjs` | mcp: a stdio MCP server so any agent can ask before it acts. |
| `memory.mjs` | Memory that survives the chat: decisions (why we chose X), learnings (patterns, pitfalls, preferences) and context (where I stopped). |
| `merge.mjs` | GitHub-Free workaround for missing required reviews/status checks: a gatekeeper merge. `merge &lt;PR&gt;` prints what it would check; `--yes` merges (squash) only if every rule holds. |
| `messages.mjs` | Stable ids and help for block and failure messages. tag() is the one place that adds the id; `explain` reads the same text offline. |
| `motiongen.mjs` | motion list / new &lt;preset/all&gt; [--out file.css] [--format css/json] [--duration 250]: generates motion that passes `browse motion` by construction. |
| `net.mjs` | The only module that opens a connection from Node (gh, glab and git child processes record through allow()). |
| `niyamsutra.mjs` | NiyamSutra CLI dispatcher: node .niyamsutra/scripts/niyamsutra.mjs &lt;command&gt; [...] |
| `ops.mjs` | canary / benchmark: look at a RUNNING site after a deploy. |
| `platform.mjs` | Where does the code live and what does that platform already enforce? Facts come from (1) what you declared (`niyamsutra setup`), (2) what the GitHub / GitLab CLI can read, (3) CI files in the repo. |
| `png.mjs` | Minimal PNG reader / writer (no dependency) for visual comparison. |
| `projectreview.mjs` | niyamsutra project-review: how does THIS project do documents, conventions and branding? Reads the repository (read-only except the report + one auto-updated block in the project-context file) and writes .niyamsutra/reports/project-review.md / .json. |
| `protect.mjs` | Branch protection + required reviewers (GitHub). |
| `quality.mjs` | 3C: did agent-authored work hold up after merge? Auto-detected from git + manual events. |
| `queue.mjs` | queue: a merge train for pull requests. |
| `redact.mjs` | redact: find personal data and secrets BEFORE they are committed or sent to an outside service. |
| `release.mjs` | Release notes without merge conflicts: every branch writes ONE small fragment file; a person stamps the release at merge time. |
| `report-page.mjs` | The one page shell of the HTML reports: verdict, counts, filters, phone cards, dark/light, print. |
| `report.mjs` | Builds .niyamsutra/reports/niyamsutra-report.html (+ .json): status of 1A..3C with evidence. |
| `retro.mjs` | A team retrospective from facts only: commits, who, how much AI helped, tests next to code, fixes vs features, reverts, streak, escapes. |
| `review.mjs` | 2C: ledger of AI review findings. |
| `rules/access.mjs` | Access control, authentication, logging and server-side request checks (OWASP Top 10 2021: A01, A07, A09, A10). |
| `rules/ai.mjs` | Checks for application code that calls AI models, mapped to the OWASP Top 10 for LLM applications (2025). |
| `rules/bridge.mjs` | Native bridge checks: Android, iOS and hybrid, Electron, React Native, Flutter, postMessage, JNI, P/Invoke. |
| `rules/cloud.mjs` | Cloud, container and infrastructure-as-code checks. |
| `rules/db.mjs` | Database safety: statements and settings that lose data, lock tables or expose it. |
| `rules/external.mjs` | Optional adapter: security.iacScanner = "trivy" / "checkov". |
| `rules/pack.mjs` | The rule pack format every pack shares: { id, engine, severity: 'high'/'medium', files, re, when?, fix, link }. |
| `sarif.mjs` | One result model for --json and --sarif. |
| `scanners.mjs` | scanners: read the project's own files and propose the gate commands. |
| `secret-rules.mjs` | Secret rules used by the gate, redact and memory. |
| `secrets.mjs` | secrets test &lt;value&gt; / secrets test (reads stdin) / secrets rules |
| `security.mjs` | security [--url &lt;https://site&gt;] [--yes] [--history N] [--sbom] [--ledger] [--out file.md]: a security audit report from facts, not opinions. |
| `securityplus.mjs` | Extra security checks for `security` (1.8.0): CI workflow hardening, Dockerfiles, lock-file supply chain, secrets in git HISTORY, a CycloneDX software bill of materials (SBOM), a map of every finding to OWASP Top 10 (2021) and STRIDE, and a trend against the last run. |
| `setup.mjs` | niyamsutra setup: tell the kit WHERE the project lives, WHICH IDE/AI tools you use and HOW you want documents. |
| `team.mjs` | team init required/optional / team status Make sure every teammate (and every agent session) has the hooks on, without anyone reading a manual. |
| `toolcalls.mjs` | ONE source for "how do I call an NiyamSutra skill / role in tool X". |
| `tools.mjs` | tools [status/list]: which AI tools does this project support, which are selected, which have their files, how far the kit can vouch for each. |
| `trace.mjs` | trace &lt;spec.md / spec-id&gt; [--tests &lt;glob-ish folder&gt;] [--json]: which acceptance criterion has a test, and which has none. |
| `tune.mjs` | tune set/get/list/forget: remember the answer to a TASTE question so the AI tool stops asking it ("tabs or spaces?", "which test style?"). |
| `uninstall.mjs` | Takes the kit out again. install.mjs records what it created and changed; only that is undone, and a file edited since then is kept. |
| `upgrade.mjs` | upgrade: bring this project to a newer kit version, keep your edits, run migrations. |
| `verify.mjs` | verify: do the installed kit files still match what was installed or released? Works offline. |
| `vet.mjs` | vet: look at a package before it is installed. |
<!-- module-map:end -->

## Key decisions

| Decision | Why | Cost |
|---|---|---|
| Plain files instead of a service | Works offline, reviewable in pull requests | No central dashboard |
| One file per ledger event | Few merge conflicts | Many small files |
| Generate tool files | No drift between tools | Tool makers change formats; layouts need updating |
| Human-only commands detected by environment | Simple and tool-independent | A [guard](16-limits-and-glossary.md#glossary) rail, not a security boundary |

## Try it

Check that the tool files still match their one source:

```bash runnable
npx niyamsutra gen --check
```

You will see:

```text output
NiyamSutra generated files are in sync.
```
