// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Builds payload/docs/scan-guide.html: WHAT the maturity scan and project review look at, HOW, and how to use the results.
// The check list comes from the code (maturity.mjs explain()) so it cannot go stale; the "how" text is below and a test fails if a check has none.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim();
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inl = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

// id -> [how it is detected, where the evidence comes from, depends on platform answers?]
export const HOW = {
  '1A.constitution': ['Reads every file in `.niyamsutra/src/constitution/` and looks for the 13 required topic headings.', 'constitution files', ''],
  '1A.context': ['Counts `<FILL` placeholders left in `00-project-context.md` (stack, commands, glossary).', 'project-context file', ''],
  '1A.project-review': ['Checks that `niyamsutra project-review` was run: the context file has the auto "Project review" block (how this project documents things, theme, commit style).', 'project-context file', ''],
  '1A.sync': ['Regenerates the rule/skill files in memory for the tools YOU selected and compares them with the files on disk (line endings ignored).', 'generated files of the selected tools', ''],
  '1A.linter': ['Looks for committed linter/formatter configuration (eslint, prettier, ruff, golangci, rubocop, checkstyle, editorconfig, ...).', 'file names in the repository', ''],
  '1A.hooks': ['A matrix per capability (commit-message format, secret scan before commit, push guard, branch naming): kit git hooks (files + `core.hooksPath` pointing at the `.githooks` of this project + executable bit on macOS/Linux), other hook tools (husky, lefthook, pre-commit, simple-git-hooks, commitlint) and server-side rules (rulesets, push rules, push protection - read with `gh`/`glab`, or declared by you).', 'hook files, hook-manager configs, platform facts', 'yes'],
  '1A.codeowners': ['Reads `.github/CODEOWNERS` / `CODEOWNERS` and looks for at least one owner line.', 'CODEOWNERS file', ''],
  '1A.docs': ['README length (15+ lines) and a CONTRIBUTING file or docs folder.', 'file names and README', ''],
  '1A.docs-landscape': ['The project review: which kinds of documents exist (README, architecture, ADR, API spec, data model, runbook, onboarding, user guide), the main format (md/rst/html/docx), doc tooling (MkDocs, Docusaurus, Sphinx, TypeDoc, Storybook, ...). Missing kinds are suggestions, never errors.', 'file names and folders', ''],
  '1A.pr-template': ['Looks for a pull-request / merge-request template.', 'file names', ''],
  '1A.gitattributes': ['Looks for the NiyamSutra block in `.gitattributes` (LF endings for generated files and hooks).', '.gitattributes', ''],
  '1A.agent-trailer': ['Looks for the `prepare-commit-msg` hook that adds `AI-Assisted: yes` in agent shells.', 'hook file', ''],
  '1A.platform': ['Whether the scan knows where the project lives (hosting + plan + where CI is defined). If not, platform-dependent checks show UNKNOWN and the report lists the questions to answer with `niyamsutra setup`.', 'config + git remote', 'yes'],
  '1B.skills': ['Required prompt/skill files exist in `.niyamsutra/src/skills/`.', 'skill folders', ''],
  '1B.roles': ['Six agent role files exist in `.niyamsutra/src/agents/`.', 'agent files', ''],
  '1B.tools': ['Compares the AI tools you selected with tools actually present in the repo (their folders/files, `.vscode/extensions.json` recommendations). Only selected tools get rule files; unused ones are not required.', 'repo files + config', ''],
  '1C.templates': ['The 21 artifact templates exist.', 'template files', ''],
  '1C.artifacts': ['Artifacts under `.niyamsutra/artifacts/` exist and have no unfilled placeholders.', 'artifact files', ''],
  '1C.tracker': ['Tracker kind, URL and project key are configured.', 'config', ''],
  '1C.pushed': ['Share of artifacts that carry a `tracker_ref` (logged in Jira/Redmine).', 'artifact front matter', ''],
  '2A.tests': ['Counts test files by folder/file-name patterns (any language).', 'file names', ''],
  '2A.ratio': ['Test files divided by source files (0.3 = done, 0.1 = partial).', 'file names', ''],
  '2A.discipline': ['Of the last 60 commits that changed source, how many also changed a test file.', 'git history', ''],
  '2A.coverage': ['A coverage command and a threshold are configured.', 'config', ''],
  '2B.commands': ['How many of the 9 gate steps (build, test, coverage, lint, format, static, deps, sast, license) have a command.', 'config', ''],
  '2B.ci': ['CI configuration exists and runs the NiyamSutra gate. For GitHub with `gh`, workflows known to GitHub (also centrally required ones) count. If you declared that CI is defined centrally, this is shown as declared, not missing.', 'CI files, GitHub API, declared answers', 'yes'],
  '2B.secrets': ['Secret scanning in any layer: local hook, scan job in CI (gitleaks, trufflehog, GitLab secret detection), or platform secret scanning/push protection (API or declared).', 'hooks, CI text, platform facts', 'yes'],
  '2B.sast': ['SAST in CI (CodeQL, Semgrep, Sonar, GitLab SAST, ...) or platform code scanning (API or declared) or a configured command.', 'CI text, platform facts, config', 'yes'],
  '2B.deps': ['Dependency updates (Dependabot/Renovate file) and a vulnerability scanner (OSV, dependency-review, npm audit, Trivy, ...) or platform dependency alerts (API or declared).', 'files, CI text, platform facts', 'yes'],
  '2B.license': ['A license command or a license tool/deny-list in CI.', 'config, CI text', ''],
  '2B.protection': ['Protected branches / rulesets with required reviews and required checks. Read with `gh`/`glab`; otherwise taken from your declared answer; otherwise UNKNOWN (never guessed as missing).', 'platform API, declared answers', 'yes'],
  '2B.report': ['Runs the same check as `report --verify`: is the current branch report committed, fresh and without FAIL.', 'report files + git', ''],
  '2B.gate': ['When the gate last ran here and whether it had FAIL results.', '.niyamsutra/data/last-gate.json', ''],
  '2B.cost': ['GitHub workflows have `concurrency` and `timeout-minutes` and avoid Windows/macOS runners (matters for private Free repos; informational on Enterprise).', 'workflow text', 'yes'],
  '2B.pr-size': ['The configured pull-request size limit is 500 lines or less.', 'config', ''],
  '2B.base-scripts': ['The GitHub workflow runs the base branch gate scripts for pull requests.', 'workflow text', ''],
  '2C.ledger': ['Review findings have been recorded at least once.', 'ledger events', ''],
  '2C.open': ['No finding is still open.', 'ledger events', ''],
  '2C.reasons': ['Every rejected finding has a reason and every deferred one a ticket.', 'ledger events', ''],
  '2C.ai-review': ['An automated review is in place (findings from an AI/bot source, or a review bot config).', 'ledger, files', ''],
  '3A.roles': ['Artifacts were produced by at least three different agent roles.', 'artifact front matter', ''],
  '3A.approved': ['Share of artifacts approved by a named human.', 'artifact front matter', ''],
  '3A.names': ['No approval was recorded under an AI-looking name.', 'approval events', ''],
  '3B.trailers': ['Agent commits are visible in the last 200 commits (trailers).', 'git history', ''],
  '3B.approved': ['If agent commits exist, at least one code approval exists.', 'approval events', ''],
  '3B.platform-review': ['The CI workflow re-runs on review events and reads GitHub reviews.', 'workflow text', 'yes'],
  '3B.guard': ['The Claude Code hooks (push/--no-verify guard and edit guard) are installed.', '.claude/settings.json', ''],
  '3C.tracking': ['A weekly quality job exists in CI, or quality events were logged.', 'workflow text, events', ''],
  '3C.rates': ['Revert and hotfix rates of agent commits against the configured limit.', 'git history, events', ''],
};

const mod = await import(pathToFileURL(path.join(KIT, 'payload/scripts/maturity.mjs')).href);
const checks = mod.explain();
const missing = checks.filter((c) => !HOW[c.id]).map((c) => c.id);
if (missing.length) { console.error('scan-guide: no "how" text for: ' + missing.join(', ')); process.exit(1); }
const stale = Object.keys(HOW).filter((k) => !checks.some((c) => c.id === k));
if (stale.length) { console.error('scan-guide: "how" text for unknown checks: ' + stale.join(', ')); process.exit(1); }

const areas = ['1A', '1B', '1C', '2A', '2B', '2C', '3A', '3B', '3C'];
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiyamSutra Scan Guide</title><style>
:root{--bg:#f6f7f9;--fg:#15171a;--card:#fff;--mut:#5b6470;--line:#e3e6ea;--acc:#2457d6;--code:#eef1f5;--ok:#0a7d3b;--warn:#a15c00}
@media(prefers-color-scheme:dark){:root{--bg:#0f1115;--fg:#e8eaed;--card:#171a20;--mut:#9aa3af;--line:#262b33;--acc:#7da2ff;--code:#1f242c;--ok:#3ddc84;--warn:#f5b041}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,Segoe UI,sans-serif}main{max-width:1100px;margin:0 auto;padding:24px 16px 80px}
h1{margin:0}h2{margin-top:40px;padding-bottom:6px;border-bottom:2px solid var(--line)}h3{margin:20px 0 4px}code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.9em}.mut{color:var(--mut)}
pre{background:var(--code);padding:12px;border-radius:8px;overflow:auto;font-size:13.5px}pre code{background:none;padding:0}
table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px;display:block;overflow-x:auto}th,td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}th{background:var(--code)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:14px 0}.card.warn{border-left:5px solid var(--warn)}.card.ok{border-left:5px solid var(--ok)}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 20px}nav a{color:var(--acc);text-decoration:none;border:1px solid var(--line);background:var(--card);padding:3px 10px;border-radius:99px;font-size:13.5px}.t{font:700 11px/1 ui-monospace,monospace;padding:3px 6px;border-radius:5px;color:#fff;background:var(--mut)}
</style></head><body><main>
<h1>NiyamSutra Scan Guide</h1>
<p class="mut">Kit version ${VERSION} · what the <b>maturity scan</b>, the <b>project review</b> and the <b>document generator</b> look at, how, and how to use the results. The check list below is generated from the code (${checks.length} checks).</p>
<nav><a href="#what">1. What it is</a><a href="#run">2. How to run</a><a href="#platform">3. Platform questions</a><a href="#checks">4. Every check</a><a href="#score">5. Scoring</a><a href="#review">6. Project review</a><a href="#docs">7. Document generator</a><a href="#limits">8. Limits</a><a href="#privacy">9. Privacy</a></nav>

<h2 id="what">1. What it is</h2>
<p>Three read-only helpers that look at <i>your</i> repository and tell you the truth about it:</p>
<ul><li><b>Maturity scan</b> (<code>niyamsutra maturity</code>, or <code>scan.cmd/sh</code> without installing): ${checks.length} checks in nine areas (1A-3C) with DONE / PARTIAL / MISSING / UNKNOWN / N/A, evidence, and the next step. UNKNOWN means "I cannot know this from the repository - tell me", it is never counted as missing.</li>
<li><b>Project review</b> (<code>niyamsutra project-review</code>): how <i>this</i> project documents things, which conventions its git history really follows, and its logo/colours. It writes a short block into the project-context file so every AI tool follows the project's own way.</li>
<li><b>Document generator</b> (<code>niyamsutra doc ...</code>): Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook and Onboarding documents - only when you ask, at the level you choose, in Markdown (HTML optional, in your project's theme).</li></ul>
<div class="card ok"><b>Nothing is changed in your code.</b> The scan and review only read files and git history (and, if you allow it, the GitHub/GitLab CLI). They write reports under <code>.niyamsutra/reports/</code> and one auto block in the project-context file.</div>

<h2 id="run">2. How to run</h2>
<pre><code>node .niyamsutra/scripts/niyamsutra.mjs setup                 # answer the questions once (platform, CI location, IDE tools, documents)
node .niyamsutra/scripts/niyamsutra.mjs maturity              # scan  -> .niyamsutra/reports/niyamsutra-maturity.html
node .niyamsutra/scripts/niyamsutra.mjs project-review        # review -> .niyamsutra/reports/project-review.md
node .niyamsutra/scripts/niyamsutra.mjs doc new --type architecture --level 2 --title "Checkout" --html   # asks if anything is missing
# no install yet:  scan.cmd C:\\path\\to\\project   (or ./scan.sh, node scan.mjs)</code></pre>
<p>Ask your AI tool instead: <i>"Use niyamsutra-setup"</i> (it asks you the questions), <i>"Use niyamsutra-steering"</i> (runs the project review and fills the context), <i>"Use niyamsutra-docgen"</i> (asks which document, level and format before writing anything).</p>

<h2 id="platform">3. Platform questions - why the scan asks</h2>
<p>Many controls live on the hosting platform, not in the repository: branch protection and rulesets, required reviews, secret scanning and push protection, code scanning, dependency alerts, required (central) CI workflows. A GitHub Enterprise or GitLab Ultimate project can have all of them with <i>no</i> workflow file in the repo, so a repository-only scan would wrongly say "missing". The scan therefore combines three sources, in this order:</p>
<ol><li><b>Detected</b> - read with the GitHub CLI (<code>gh</code>, also GitHub Enterprise Server) or GitLab CLI (<code>glab</code>, best effort) when you are logged in: repository settings, effective branch rules including organisation/enterprise rulesets, workflows, code-scanning setup, Dependabot alerts.</li>
<li><b>Repository files</b> - CI files and hook tools (husky, lefthook, pre-commit, commitlint).</li>
<li><b>Declared by you</b> - answers saved by <code>niyamsutra setup</code> for what cannot be read (shown as "declared, not verified"). Detected facts always win over declared ones, and a conflict is shown.</li></ol>
<p>Facts the scan asks about: ${'`branchProtection`, `requiredChecks`, `commitRules`, `secretScanning`, `codeScanning`, `dependencyScanning`, `ci`'}. Anything still unknown is listed at the top of the report under <b>Questions for you</b>.</p>
<pre><code>node .niyamsutra/scripts/niyamsutra.mjs setup --platform=github --plan=enterprise-cloud --ci=central \\
  --declare=branchProtection,requiredChecks,secretScanning,codeScanning --deny=commitRules</code></pre>
<p>Platforms: GitHub (free, team, enterprise-cloud, enterprise-server), GitLab (free, premium, ultimate, self-managed), Azure DevOps, Bitbucket, other, none.</p>

<h2 id="checks">4. Every check: what it looks at and how</h2>
${areas.map((a) => `<h3>${a}</h3><table><tr><th>ID</th><th>Check</th><th>How it is detected</th><th>Evidence source</th><th>Uses platform answers</th><th>If not done</th></tr>${checks.filter((c) => c.area === a).map((c) => `<tr><td><code>${c.id}</code></td><td>${inl(c.title)}</td><td>${inl(HOW[c.id][0])}</td><td>${inl(HOW[c.id][1])}</td><td>${HOW[c.id][2] ? 'yes' : ''}</td><td>${inl(c.fix)}</td></tr>`).join('')}</table>`).join('\n')}

<h2 id="score">5. Scoring and tracking</h2>
<ul><li>DONE = 1, PARTIAL = 0.5, MISSING = 0. UNKNOWN and N/A are left out of the score (a question you have not answered cannot lower it, so scores can look better than they are: the console says how many UNKNOWN are excluded, and <code>--min-level N</code> fails while any check at that level is UNKNOWN). A fact that was known and cannot be read now (for example no <code>gh</code> on this machine) keeps its last known state, marked "cannot be checked now".</li>
<li>A level counts as reached at 80% of its weighted checks; each level needs the one below it. Level 1 = Standardise (1A-1C), 2 = Enforce (2A-2C), 3 = Agent-led with human approval (3A-3C).</li>
<li>Every scan is compared with the last one (<code>.niyamsutra/reports/maturity-state.json</code>): <b>COMPLETED</b> (first time done, date kept), <b>UPDATED</b>, <b>REGRESSED</b>, <b>NEW</b>. Unchanged items write nothing.</li>
<li>Things only you know: <code>niyamsutra maturity mark &lt;id&gt; done --note "evidence"</code> (human-only; the note is mandatory and shown next to the automatic result).</li></ul>

<h2 id="review">6. Project review - what it scans</h2>
<table><tr><th>Part</th><th>What is read</th></tr>
<tr><td>Documents</td><td>README (length, links to wiki/Confluence/Notion), CONTRIBUTING, SECURITY, CHANGELOG, LICENSE, docs folders, ADR folders, architecture/design files and diagrams (<code>.puml</code>, <code>.drawio</code>, <code>workspace.dsl</code>), OpenAPI/Swagger/proto/GraphQL, schema/ERD/migrations, runbooks, onboarding, user guides, issue/PR templates</td></tr>
<tr><td>Document format and tooling</td><td>Counts <code>.md .mdx .rst .adoc .html .docx .pdf</code> in docs; detects MkDocs, Docusaurus, Sphinx, TypeDoc, Storybook, Antora, VuePress/VitePress, Read the Docs, Doxygen/Javadoc; counts Mermaid diagrams</td></tr>
<tr><td>Conventions in history</td><td>Last 200 commits: share that follow <code>type(scope): summary</code>, mention a ticket id or <code>#number</code>; branch prefixes and ticket ids in branch names. Compared with the kit patterns; suggestions are printed, nothing is changed</td></tr>
<tr><td>Look and feel</td><td>Logo (<code>logo/brand/mark</code> in svg/png/webp), colours from <code>tailwind.config.*</code>, CSS/SCSS variables (<code>--primary</code>, <code>$accent</code>...), Android <code>colors.xml</code>, <code>manifest.json</code> <code>theme_color</code>, <code>&lt;meta name="theme-color"&gt;</code>; override with <code>docs.theme</code> in the config</td></tr></table>

<h2 id="docs">7. Document generator - how it works</h2>
<ol><li><b>It asks first.</b> <code>doc new</code> refuses to create anything until type, level and title are given. An AI tool must ask you these questions (the skill <code>niyamsutra-docgen</code> says so) and never choose for you.</li>
<li><b>Types:</b> technical, architecture, functional, flow, api, data-model, user-guide, runbook, onboarding.</li>
<li><b>Levels:</b> 1 Overview (1-2 pages), 2 Standard, 3 Detailed. A higher level only adds sections.</li>
<li><b>Format:</b> Markdown is the standard and is always produced, with Mermaid diagrams where they help (architecture, flow, data model). HTML is optional: <code>doc html &lt;file&gt;</code> builds a single HTML file (<code>--html</code> on <code>doc new</code> only records the wish and prints the next command) with a table of contents, in the project's logo and colours if found, otherwise a neutral default theme; it follows dark mode and prints cleanly.</li>
<li><b>Place:</b> your existing docs folder (<code>docs/</code>, <code>doc/</code>, <code>documentation/</code>) or <code>docs.dir</code> from the config.</li>
<li><b>Honesty:</b> the AI fills sections from the code and says "unknown" where it cannot tell; <code>doc lint</code> rejects leftover placeholders and empty sections; <code>doc html</code> refuses unfinished documents unless forced.</li></ol>

<h2 id="limits">8. Limits</h2>
<ul><li>File-name and folder heuristics can miss documents kept elsewhere (a wiki, Confluence, SharePoint). Declare or <code>maturity mark</code> them; the review only notes links it finds in the README.</li>
<li>The scan cannot judge the <i>quality</i> of tests, documents or reviews, nor see organisation settings it has no access to - that is what UNKNOWN and your declared answers are for.</li>
<li>GitLab, Azure DevOps and Bitbucket detection is weaker than GitHub (best effort or declared answers only). Nothing in this kit has been run against a live GitHub Enterprise or GitLab instance yet - see the audit report.</li>
<li>Colours/logo detection reads common places; unusual theming needs <code>docs.theme</code> in the config or the options <code>--primary --accent --no-logo</code>.</li></ul>

<h2 id="privacy">9. Privacy</h2>
<p>Everything runs on your machine. Files and git history are read locally. The only network access is through the <code>gh</code> / <code>glab</code> you already have installed and logged in (read-only API calls to your own repository), and only if you do not pass <code>--no-gh</code>. HTML documents load the Mermaid library from a pinned CDN version to draw diagrams; offline, the diagram source stays visible. Nothing is sent to any other service.</p>
</main></body></html>`;
fs.writeFileSync(path.join(KIT, 'payload/docs/scan-guide.html'), html);
console.log(`scan guide written: ${checks.length} checks documented`);
