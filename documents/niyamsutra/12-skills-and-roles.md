# Skills, roles and templates

**In short:** The [skills](16-limits-and-glossary.md#glossary), roles and document templates that come with the kit.

Generated from the source (version 0.4.0): 64 skills, 6 roles, 31 templates.

## Roles

- `niyamsutra-architect`
- `niyamsutra-business-analyst`
- `niyamsutra-developer`
- `niyamsutra-documentation`
- `niyamsutra-qa`
- `niyamsutra-reviewer`

## Skills

### Foundation

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-constitution` | Work inside the project [constitution](16-limits-and-glossary.md#glossary) (1A) - load it before coding, check every change against all 13 topics, and record an adherence checklist. Use at the start of any coding task and before every PR. | Yes, where the tool allows |
| `niyamsutra-steering` | Review how this project already works (documents, conventions, look and feel), then create or refresh the project context so every AI tool starts with the same true facts. | Yes, where the tool allows |
| `niyamsutra-setup` | Ask the human where the code is hosted (GitHub Free/Team/Enterprise, GitLab, Azure, other), where [CI](16-limits-and-glossary.md#glossary) is defined, which IDEs/AI tools the team uses and how documents should be written - then save the answers so the maturity scan is accurate. | Yes, where the tool allows |
| `niyamsutra-workflow` | The end-to-end NiyamSutra flow for one ticket - BA, Architect, Developer, QA, Reviewer, Documentation - with a human approval at every [gate](16-limits-and-glossary.md#glossary). Start here. | Yes, where the tool allows |
| `niyamsutra-upgrade` | Upgrade the NiyamSutra kit in a project to a newer version - check first, keep the team's edits, run migrations, verify - on the stable channel (newest release tag) or main. A person runs the real upgrade. | Yes, where the tool allows |

### Plan

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-idea-check` | Pressure-test an idea before any code - who has the problem, what they do today, the narrowest useful version, the riskiest assumption. Produces a design-doc [artifact](16-limits-and-glossary.md#glossary). Use before building anything new. | Yes, where the tool allows |
| `niyamsutra-spec` | Turn a vague request into an executable spec - behaviour, acceptance criteria, edge cases, test plan, rollout. Produces a spec artifact a developer or [agent](16-limits-and-glossary.md#glossary) can build from without guessing. | Yes, where the tool allows |
| `niyamsutra-critique-product` | Critique a plan from the product side - right problem, right size? Agree the scope direction first - grow, keep or trim. Writes a plan-review artifact. Does not review code. | Yes, where the tool allows |
| `niyamsutra-critique-engineering` | Review a plan like an engineering manager - architecture, data flow, failure modes, security, tests, rollout. Writes a plan-review artifact. Use before coding any non-trivial change. | Yes, where the tool allows |
| `niyamsutra-critique-design` | Review the design of a plan before it is built - flows, states, empty and error screens, accessibility, consistency. Scores each dimension 0-10 and says what a 10 looks like. Writes a plan-review artifact. | Yes, where the tool allows |
| `niyamsutra-critique-devex` | Review the developer experience of an API, CLI, SDK or library plan - time to first success, error messages, docs, defaults, upgrade path. Writes a plan-review artifact. | Yes, where the tool allows |
| `niyamsutra-plan-all` | Run the planning reviews in order - product, design, developer experience, engineering - and bring back only the decisions a person must make. Use after a spec exists. | Yes, where the tool allows |
| `niyamsutra-estimate` | Estimate and break down work into tasks with ranges, assumptions, risks and confidence, as an estimate artifact. | Yes, where the tool allows |
| `niyamsutra-work-artifact` | Generate epics, stories, acceptance criteria, tasks, sub-tasks, defects, change requests, test cases, worklogs, standups from templates and log them in Jira/Redmine. | Yes, where the tool allows |
| `niyamsutra-design-system` | Write DESIGN.md for a project from what already exists (colours, fonts, spacing, components, logo) and the person's taste, so every later screen and every AI tool follows one visual system. Use before building UI. | Yes, where the tool allows |
| `niyamsutra-design-variants` | Produce three or four genuinely different design directions for one screen as real HTML files, screenshot them at desktop and phone size, and put them side by side so a person can choose. Use before committing to a UI. | Yes, where the tool allows |
| `niyamsutra-question-tuning` | Stop asking the same taste question twice - remember the person's answer (test style, commit language) and always ask again for anything with consequences. Use before asking the person any preference question. | Yes, where the tool allows |

### Build

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-codegen` | Generate code that follows the project architecture and constitution, with its tests in the same change. Use for any feature or integration implementation. | Yes, where the tool allows |
| `niyamsutra-refactor` | Refactor safely - behaviour unchanged, tests first, small steps, in a separate PR from feature work. | Yes, where the tool allows |
| `niyamsutra-debug` | Debugging and root-cause analysis - reproduce, isolate, prove the cause, fix with a regression test. | Yes, where the tool allows |
| `niyamsutra-testgen` | Generate tests - unit, negative/edge, integration, contract, component, regression, e2e, perf, security - plus fixtures, mapped to acceptance criteria. | Yes, where the tool allows |
| `niyamsutra-migration` | Write data/schema migration scripts safely - versioned, reversible or explicitly irreversible, tested, with a rollback note (3B). | Yes, where the tool allows |
| `niyamsutra-iac` | Write configuration and infrastructure-as-code (Terraform, Bicep, CloudFormation, Helm, Docker, CI config) with plan review, least privilege and no secrets (3B). | Yes, where the tool allows |
| `niyamsutra-integration` | Build third-party and API integrations behind a contract - timeouts, retries, idempotency, error mapping, contract tests, no secrets in code (3B). | Yes, where the tool allows |
| `niyamsutra-deslop` | Find duplicated, dead or over-complicated code and recommend at most three safe clean-ups by value. Recommendations only; no edits until a person picks one. | Yes, where the tool allows |
| `niyamsutra-design-to-page` | Turn an approved mockup or variant into production HTML/CSS in the project's own stack and design tokens - semantic, accessible, responsive, with every state - and verify it in a browser at phone and desktop size. | Yes, where the tool allows |
| `niyamsutra-design-motion` | Check and design motion - what moves, why, how long, and whether the page respects reduced-motion and stays cheap to render. Measured with the built-in browser (browse motion), not by eye. | Yes, where the tool allows |

### Check

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-verify` | Run the project's own build, lint, type check and tests, fix what fails, repeat until green. Stops after 3 failed attempts on the same failure. Never weakens a check. | Yes, where the tool allows |
| `niyamsutra-test-audit` | Find tests that cost more than they protect - duplicates, tests of mocks, sleeps, snapshot churn, never-failing tests. Report only; nothing is deleted without a person's yes. | Yes, where the tool allows |
| `niyamsutra-health` | Measure code health 0-10 from the project's own commands (tests, lint, types, build, dependencies) with a trend, then propose the smallest fixes by weight. Use weekly or before a release. | Yes, where the tool allows |
| `niyamsutra-qa-explore` | QA a running app, API or CLI like a tester - explore, reproduce each bug, write a failing regression test, fix, re-check. Uses whatever browser or HTTP tool your agent has. Writes a qa-report artifact. | Yes, where the tool allows |
| `niyamsutra-browse` | Drive a real browser (the Chrome or Edge already installed) to look at a site, click, fill forms, scrape tables, read console errors, take screenshots at phone and desktop size. A person signs in once; you never see a password. | Yes, where the tool allows |
| `niyamsutra-design-review` | Audit a RUNNING screen like a senior designer - hierarchy, spacing, type, colour, states, accessibility, responsive - with screenshots, then fix the mechanical issues in small commits. Writes a design-review artifact. | Yes, where the tool allows |
| `niyamsutra-newcomer-test` | Review a developer product (API, CLI, SDK, library) by actually using it from zero - time to first success, every error you hit, docs that lied. Measures and reports; fixes docs and messages only when asked. | Yes, where the tool allows |
| `niyamsutra-mobile-qa` | Test the mobile experience - responsive web at phone sizes with the browser tool, and native apps on an Android emulator (adb) or iOS simulator (simctl) when those tools exist. Reports what was and was not tested. | Yes, where the tool allows |
| `niyamsutra-security-audit` | Security audit with a person - run the facts report, then a STRIDE and OWASP review of what the project really does, with a threat-model artifact and a ranked fix list. Use before a release and when auth, payments or personal data are touched. | Yes, where the tool allows |
| `niyamsutra-review` | AI code review against the constitution; records every finding in the 2C [ledger](16-limits-and-glossary.md#glossary) by category and severity. | Yes, where the tool allows |
| `niyamsutra-review-autofix` | Fix the MECHANICAL findings of a review (formatting, unused code, typos, missing null checks that tests prove, obvious lint) in separate small commits with tests green; leave design and behaviour changes to a person. | Yes, where the tool allows |
| `niyamsutra-review-disposition` | Close every AI review finding as resolved, rejected with reason, or deferred with ticket - never silently dismissed (2C). | Yes, where the tool allows |
| `niyamsutra-second-opinion` | Ask a different coding agent (Claude, Codex or Gemini CLI) to review this branch's diff and import its findings into the review ledger. Needs the person's yes; secrets and personal data stop it. | Yes, where the tool allows |
| `niyamsutra-eval-plan` | Plan a paid or slow evaluation before spending anything - the question, success bar, arms, data, budget and stop rules, a $0 dry run, then a tiny priced pilot. Writes an eval-plan artifact; a person approves the spend. | Yes, where the tool allows |

### Ship and operate

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-pr-ready` | Make a branch ready for pull request - run the full gate, fix failures, and fill the PR template. Use before every push or PR. | Yes, where the tool allows |
| `niyamsutra-ship` | Take a finished branch to an open pull request - sync with the base, run the gate, write the release fragment, fill the PR template - then stop. Never merges. Run only when the person types it. | No, you type it |
| `niyamsutra-release` | Write the release note fragment for a branch and explain the version bump. A person stamps the release. Use at the end of every user-visible change. | Yes, where the tool allows |
| `niyamsutra-release-notes` | Release and deployment notes from merged tickets - user-visible changes, fixes, breaking changes, deploy steps, rollback. | Yes, where the tool allows |
| `niyamsutra-release-docs` | Before a release, check that the docs match what the code now does - README, guides, API docs, config reference, examples, changelog fragment - and fix or list every mismatch. Use during ship. | Yes, where the tool allows |
| `niyamsutra-merge-train` | Merge several approved pull requests safely one after another - each brought up to date with the new main and re-checked by the gatekeeper - and stop at the first failure. The person runs the real merge. | Yes, where the tool allows |
| `niyamsutra-merge-deploy` | After a person approved the PR - merge through the gatekeeper, wait for CI, deploy using the deploy plan, verify health and watch with a canary. Run only when the person types it. | No, you type it |
| `niyamsutra-deploy-config` | One-time setup of how this project is released - platform, exact deploy command, health URL, rollback, who approves. Writes the deploy-plan artifact and the deploy settings. | Yes, where the tool allows |
| `niyamsutra-canary` | Watch a freshly deployed site for a few minutes - wrong status, errors, slow answers - and write a canary-report. Use right after every deploy. | Yes, where the tool allows |
| `niyamsutra-benchmark` | Measure response time before and after a change and fail on a regression - baseline, compare, report. Use for performance-sensitive pages and endpoints. | Yes, where the tool allows |
| `niyamsutra-modernize` | Triage a stale pull request - MODERNIZE (rebase and continue), REWORK (idea good, approach outdated) or CLOSE - with reasons. Recommends only; a person closes or merges. Run only when asked. | No, you type it |

### Safety, people and memory

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-hitl` | Request and record named-human approval of agent-generated artifacts and code (3A, 3B). The agent never approves its own work. | Yes, where the tool allows |
| `niyamsutra-ask-first` | Explain and use the destructive-command [guard](16-limits-and-glossary.md#glossary) - what it blocks, what it asks about, how to turn it on, and why. Use when working near production, data, infrastructure or git history. | Yes, where the tool allows |
| `niyamsutra-edit-scope` | Limit edits to one folder while debugging or doing a focused change, so nothing else is touched by accident. Lift it only by a person's decision. | Yes, where the tool allows |
| `niyamsutra-guard` | Start-of-task safety check for risky work - production data, migrations, infrastructure, release. Turns on careful and a freeze, lists what must not be touched. | Yes, where the tool allows |
| `niyamsutra-learn` | Keep what was learned - patterns, pitfalls, preferences - so the next session starts smarter. Search before a task, add after it. Secrets are refused. | Yes, where the tool allows |
| `niyamsutra-context` | Save where you stopped (branch, changes, next step) and restore it in a fresh chat, so a long task survives a context reset. Use before ending a session or when context is nearly full. | Yes, where the tool allows |
| `niyamsutra-decision` | Record a decision and why - architecture, scope, library, trade-off - so nobody re-argues it later. Append-only and committed. Use whenever a choice between real options is made. | Yes, where the tool allows |
| `niyamsutra-retro` | Weekly team retrospective from git facts - commits, who, AI share, test ratio, fixes vs features, reverts, streak. Facilitates the conversation; blames no one. | Yes, where the tool allows |
| `niyamsutra-brain` | Find the right place in a project by meaning - ranked code, docs, decisions and learnings with file:line - before grepping blindly. Builds a private local index; nothing is sent anywhere. | Yes, where the tool allows |

### Documents and skills

| Skill | What it does | Starts by itself |
|---|---|---|
| `niyamsutra-docgen` | Create or update project documents (Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook, Onboarding) - ASK which document and level first, Markdown by default, HTML only if asked. | Yes, where the tool allows |
| `niyamsutra-diagram` | Turn a plain-English description of a system or flow into a clear Mermaid diagram plus a reading guide. Use for architecture, sequence, state and data diagrams in docs and reviews. | Yes, where the tool allows |
| `niyamsutra-write-skill` | Write or change an NiyamSutra skill the right way - one job, a sharp description, short steps, the commands it uses, a stop point - and check it with the size budget and gen. | Yes, where the tool allows |

## Artifact templates

- acceptance-criteria
- adr
- api-contract
- benchmark-report
- canary-report
- change-request
- constitution-check
- defect
- deploy-plan
- design-doc
- design-review
- epic
- estimate
- eval-plan
- impl-plan
- plan-review
- qa-report
- release-notes
- requirements
- review-notes
- spec
- standup
- story
- subtask
- task
- tech-design
- tech-doc
- test-case
- test-plan
- threat-model
- worklog

## Try it

```bash runnable
npx niyamsutra gen --check
```

You will see:

```text output
NiyamSutra generated files are in sync.
```
