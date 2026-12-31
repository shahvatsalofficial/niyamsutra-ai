# Command reference

**In short:** Every command of the kit, taken from its own help text.

Generated from the command-line help of version 0.4.0. Do not edit by hand.

## From npm, in any folder

| Command | Purpose |
|---|---|
| `npx niyamsutra scan [folder]` | Maturity report, nothing installed |
| `npx niyamsutra init [folder]` | Install the kit |
| `npx niyamsutra one-click [folder]` | Guided setup |
| `npx niyamsutra upgrade [folder]` | Upgrade an installed project |
| `npx niyamsutra commands` | The list below |

## Inside an installed project

Run as `npx niyamsutra <command>` or `node .niyamsutra/scripts/niyamsutra.mjs <command>`.

```text
NiyamSutra - Agentic SDLC kit
  setup [flags]                       tell the kit where the code is hosted (GitHub Free/Enterprise, GitLab...), which IDE/AI tools you use, how you want documents
  project-review                      review how this project documents things + conventions; fills the project context
  doc types|new|html|pdf|docx|lint|list        documents (Technical, Architecture, Functional, Flow...) - asks first, Markdown by default, HTML optional
  gen [--check]                       generate rule/skill/agent/command files ONLY for the tools you selected (23 built in: Claude, Cursor, Kiro, Kiro Crew, Factory Droid, Antigravity, Gemini CLI, Copilot, Windsurf, Cline, Roo, Continue, Amazon Q, Augment, Trae, Junie, Zed, Aider, Grok Build, OpenCode, Goose, CrewAI, AGENTS.md) + any tool you define in config customTools
  guard status|careful|freeze <dir>|unfreeze|check "<cmd>"  stop destructive commands (careful) and limit edits to one folder (freeze); enforced by Claude Code hooks + git pre-commit
  design check [--strict]         colours in the code that are not in DESIGN.md
  devex run --yes [--from-readme] time to first success: the setup steps on a fresh clone, timed, against a budget
  modernize [--days 30]           merged and stale branches (and stale PRs with gh), with the commands; deletes nothing
  deslop [--max 3] [--strict]    top clean-up recommendations: duplicate blocks, unused exports, commented-out code, oversized files
  test-audit [--strict]           tests that cannot fail or hide others: no assertions, empty, .only left in, skipped, sleeps
  skill lint [name]               lint skill files: front matter, size, stale commands, risky or hidden instructions
  diagram check [file.md]         Mermaid blocks: known type, balanced brackets and quotes, declared participants
  motion list|new <preset|all>   generate motion CSS that passes browse motion (transform and opacity only, reduced motion honoured)
  cleanroom [--docker IMG]        run build, lint and tests on a FRESH checkout of the committed code with a minimal environment (finds "works on my machine")
  eval new|lock|run|list          evaluation runner: you write the cases, a person locks the bar first, every run is recorded and a drop shows
  tune set|get|list|forget        remember answers to taste questions so the AI stops asking (never for approvals, deploys, security)
  trace <spec>                    which acceptance criterion has a test and which has none (exit 1 on a gap)
  brain index|search|related|digest|status       private searchable memory of this project: code, docs, decisions, learnings (finds by meaning, shows file:line)
  security [--url U] [--history N] [--sbom] [--ledger]  security report from facts: secrets (also in git history), personal data, your scanners, CI workflow and Dockerfile checks, lock-file supply chain, SBOM, OWASP/STRIDE map, HTTP headers and cookies of a site
  queue add|list|run|remove       merge train: PRs merged one at a time, each rebased and re-checked by the gatekeeper (run --yes is HUMAN-ONLY)
  browse start|goto|snapshot|click|fill|text|screenshot|pdf|console|network|flow|motion|vitals|a11y|compare|login  drive a real browser (Chrome/Edge already installed): QA, scraping, screenshots, mobile viewport; a person logs in, the agent never sees a password
  decision add|list|show|redact       why we chose X (append-only, committed; secrets refused)
  learn add|list|search|prune|stale|export  patterns, pitfalls, preferences the next session should know
  context save|list|restore|clear     where I stopped (per clone) - resume in a new chat
  egress list|verify                  what left this machine (hash-chained receipts)
  redact [--staged|--base|--all]      personal data / secrets before commit or send
  intel [--yes|--offline] | check p@v vulnerable, exploited or malicious packages (OSV, CISA KEV, EPSS); --yes asks the network
  agent-scan [folder|git-url]         poisoned AI agent config: hooks, MCP, rules, skills (read only); --baseline records what you accept
  vet "<install command>" [--yes]     malicious, look-alike or too-new packages before install; --defaults sets a release cooldown
  leak [--depth N] [--verify --yes]   a key got out: where it is, how far it went, how to rotate it
  verify [--release <file>]           do the installed kit files still match the install or the release
  scanners [--write --yes]            propose gate commands from the project's own files; --write is person only
  fix [--apply [id]] [--yes]          mechanical fixes with a preview; --yes lets it look up action commits
  offline [export|import <file>]      network switch and age of the offline data
  mcp                                 MCP server (stdio): any agent asks before it acts; read only
  compliance cra                      EU Cyber Resilience Act readiness pack and gaps (an aid, not legal advice)
  eol [--yes]                         runtimes, frameworks and base images at or near end of life; --yes refreshes the data
  secrets test [value]|rules          which secret rule matches a value (masked); list the rules
  release fragment|plan|stamp         changelog fragments per branch; a person stamps the version
  upgrade --bundle <tgz>|--kit <folder>|--git <url> [--commit sha]  upgrade the kit here; downloads are verified first; --rollback undoes
  config list|get|set                 edit niyamsutra.config.json by key
  team init required|optional         make sure every clone has the hooks on
  tools [status]                      tools, tiers, which files exist
  retro [--days 7] [--folder D]       team retrospective from git facts (or one overview for every project in a folder)
  health [--fast] [--folder D]        code health 0-10 from your gate commands, with trend (or for every project in a folder)
  canary --url U | benchmark --url U  watch a deployed site (status, speed, regression)
  linkcheck --url U                  broken links on one page
  deploy check                       is the deploy plan complete enough to approve
  second-opinion --with claude|codex|gemini   outside review of the diff into the review ledger (consent, redaction, receipt)
  export [--target=..] [--install --yes]  package for agent platforms: cowork (plugin + zip), kirocrew (skills to ~/.kiro/crew), crewai, goose, prompts (level 1A-3C prompt pack)
  gate [--staged|--fast|--ci|--strict] run the CI gate set locally (same checks CI runs); writes the report
  artifact new|lint|list|push         1C/3A work artifacts from templates; push to Jira/Redmine
  review add|import|resolve|reject|defer|list   2C AI review findings ledger (reject/defer = human decisions)
  approve code|artifact               3A/3B named-human approval (HUMAN-ONLY)
  quality scan|log                    3C post-merge quality of agent work
  report [--verify]                   write HTML report to .niyamsutra/reports/ (verify = committed, fresh, no FAIL)
  docs [--changelog]                  auto-update folder map + tool files; draft changelog
  maturity [mark|unmark]              scan the codebase: maturity level, what is done/missing, next steps, GitHub-Free workarounds
  merge <PR> [--yes]                  gatekeeper merge (workaround when branch protection is unavailable)
  feedback add|list|close             log feedback about the kit (bugs, ideas, questions)
  version                             kit version
  explain <id>                        why a block or gate failure happened and how to fix it (works offline)
  doctor                              check setup
  protect [--apply]                   GitHub branch protection (prints command unless --apply)
```

## Try it

```bash runnable
npx niyamsutra config get profile
```

You will see:

```text output
standard
```
