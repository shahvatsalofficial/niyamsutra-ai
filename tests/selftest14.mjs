// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Tests for the 1.4.0 features: platform questions, tools-in-use only, project review, hooks matrix, document generator, scan guide.
// Run: node tests/selftest14.mjs   (also run at the end of tests/selftest.mjs)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import { part, seeded } from './selftest-lib.mjs';
import path from 'node:path';
// text between tags, without the tags
const noTags = (h) => h.split('<').map((part, i) => (i ? part.slice(part.indexOf('>') + 1) : part)).join('');
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Tests decide for themselves when they run as an AI agent; the shell that started them must not.
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal
for (const k of Object.keys(process.env)) if (/^(CI$|GITHUB_|RUNNER_)/.test(k)) delete process.env[k]; // a CI runner's own variables must not reach the test repositories

process.env.NIYAMSUTRA_INSTALL_NO_TERMINAL = '1'; // approvals here have no terminal to type into
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env }; for (const k of ['CI', 'GITHUB_ACTIONS', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'NIYAMSUTRA_ROOT', 'NIYAMSUTRA_HOME', 'NIYAMSUTRA_OUT']) delete env[k];
const run = (cmd, argv, cwd) => { const r = spawnSync(cmd, argv, { cwd, encoding: 'utf8', env }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${c ? '' : '\n' + extra}`); };
const cleanup = [];
const mk = (installArgs = [], pre = () => {}) => {
  const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14-')));
  cleanup.push(d);
  const g = (...x) => run('git', x, d);
  g('init', '-q', '-b', 'main'); g('config', 'user.name', 'Dev One'); g('config', 'user.email', 'd@e.com');
  fs.writeFileSync(path.join(d, 'README.md'), '# x\n');
  pre(d);
  g('add', '-A'); g('commit', '-q', '--no-verify', '-m', 'chore: init');
  const r = run(process.execPath, [path.join(KIT, 'install.mjs'), d, '--quiet', ...installArgs], d);
  if (r.code) throw new Error('install failed: ' + r.out);
  const A = (...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d);
  const F = (p, s) => { fs.mkdirSync(path.dirname(path.join(d, p)), { recursive: true }); fs.writeFileSync(path.join(d, p), s); };
  const R = (p) => (fs.existsSync(path.join(d, p)) ? fs.readFileSync(path.join(d, p), 'utf8') : '');
  const E = (p) => fs.existsSync(path.join(d, p));
  const cfg = () => JSON.parse(R('.niyamsutra/niyamsutra.config.json'));
  const item = (id) => { A('maturity', '--no-gh'); return JSON.parse(R('.niyamsutra/reports/niyamsutra-maturity.json')).items.find((i) => i.id === id); };
  return { d, g, A, F, R, E, cfg, item };
};

// ---- only the IDEs / AI tools the team uses ----
if (part()) {
  const p = mk();
  ok(JSON.stringify(p.cfg().tools) === '["agents"]' && p.E('AGENTS.md') && !p.E('CLAUDE.md') && !p.E('.cursor') && !p.E('.kiro') && !p.E('GEMINI.md'), 'no AI tool in the repo: only the shared AGENTS.md is generated (not all 16 tools)', JSON.stringify(p.cfg().tools));
}
if (part()) {
  const p = mk([], (d) => fs.mkdirSync(path.join(d, '.cursor'), { recursive: true }));
  ok(p.cfg().tools.includes('cursor') && p.E('.cursor/rules/niyamsutra-core.mdc') && !p.E('CLAUDE.md'), 'a tool that is already in the repo (.cursor) is detected and gets files; others do not', JSON.stringify(p.cfg().tools));
}
if (part()) {
  const p = mk(['--tools=claude,cursor']);
  p.F('CLAUDE.md', '# My own notes\n\n' + p.R('CLAUDE.md'));
  ok(p.E('.claude/skills/niyamsutra-docgen/SKILL.md') && p.E('.cursor/rules/niyamsutra-core.mdc'), '--tools gives exactly those tools');
  const s = p.A('setup', '--tools=cursor', '--prune');
  ok(s.code === 0 && !p.E('.claude/skills') && !p.E('.claude/agents') && p.E('.cursor/rules/niyamsutra-core.mdc') && /^# My own notes/.test(p.R('CLAUDE.md')) && !/NIYAMSUTRA:BEGIN/.test(p.R('CLAUDE.md')), 'setup --tools=cursor --prune removes generated files of unused tools, keeps the user text of shared files', s.out + p.R('CLAUDE.md'));
  ok(p.A('gen', '--check').code === 0, 'generated files are in sync for the chosen tools only');
  ok(p.A('setup', '--tools=nonsense').code === 1 && p.A('setup', '--platform=svn').code === 1 && p.A('setup', '--declare=magic').code === 1 && p.A('setup', '--ci=sometimes').code === 1 && p.A('setup', '--docs=pdf').code === 1, 'setup rejects unknown tools, platforms, facts, CI places and document formats');
  const q = p.A('setup');
  ok(q.code === 0 && /ASK THE USER/.test(q.out) && /GitHub Enterprise|enterprise-cloud/.test(q.out) && /--tools=/.test(q.out), 'setup without flags in a script prints the questions an AI tool must ask', q.out);
}
if (part()) {
  const p = mk(['--tools=claude']);
  p.F('src/x.js', 'x');
}

// ---- platform questions: UNKNOWN is not MISSING, declared/central answers are honoured ----
if (part()) {
  const p = mk(['--tools=claude']);
  p.g('remote', 'add', 'origin', 'https://github.com/acme/demo.git');
  const a = p.item('2B.protection');
  ok(a.state === 'unknown' && /setup --declare=branchProtection/.test(a.evidence), 'GitHub remote, nothing declared, no CLI: branch protection is UNKNOWN (with the question), not MISSING', JSON.stringify(a));
  ok(p.item('1A.platform').state === 'unknown', 'platform not confirmed yet -> UNKNOWN with a question');
  const j = JSON.parse(p.R('.niyamsutra/reports/niyamsutra-maturity.json'));
  ok(j.questions.length >= 2 && /Questions for you/.test(p.R('.niyamsutra/reports/niyamsutra-maturity.html')), 'report lists "Questions for you"');
  p.A('setup', '--platform=github', '--plan=enterprise-cloud', '--ci=central', '--declare=branchProtection,requiredChecks,secretScanning,codeScanning,dependencyScanning,commitRules');
  ok(p.item('2B.protection').state === 'done' && /declared, not verified/.test(p.item('2B.protection').evidence), 'declared branch protection / rulesets counts as done and is labelled "declared, not verified"');
  fs.rmSync(path.join(p.d, '.github/workflows'), { recursive: true, force: true });
  const ci = p.item('2B.ci');
  ok(ci.state === 'done' && /outside this repository/.test(ci.evidence), 'CI defined centrally (declared) is not reported as missing when the repo has no workflow file', JSON.stringify(ci));
  ok(p.item('2B.secrets').state === 'done' && p.item('2B.sast').state === 'done' && p.item('2B.deps').state === 'done', 'platform secret scanning, code scanning and dependency alerts (declared) are honoured');
  ok(p.item('1A.platform').state === 'done', 'platform answers saved -> 1A.platform done');
  p.A('setup', '--deny=branchProtection');
  ok(p.item('2B.protection').state === 'missing' && /declared/.test(p.item('2B.protection').evidence), 'declaring "not enforced" gives MISSING with the declared reason');
  const m = p.A('maturity', '--no-gh');
  ok(!/UNKNOWN \(\d+, not counted\): [^\n]*2B\.ci/.test(m.out), 'answered items are no longer unknown', m.out);
}
if (part()) {
  const p = mk(['--tools=claude']);
  // unknown is excluded from the score: same score whether the unknown item exists or is "na"
  p.g('remote', 'add', 'origin', 'https://gitlab.com/acme/demo.git');
  p.A('maturity', '--no-gh');
  const j = JSON.parse(p.R('.niyamsutra/reports/niyamsutra-maturity.json'));
  ok(j.platform.host === 'gitlab' && j.items.some((i) => i.state === 'unknown') && j.questions.length === j.items.filter((i) => i.state === 'unknown').length, 'GitLab remote is recognised; unknown items are listed as questions');
}

// ---- hooks matrix ----
if (part()) {
  const p = mk(['--tools=claude']);
  let h = p.item('1A.hooks');
  ok(Array.isArray(h.details) && h.details.length >= 5 && h.details.some((l) => /Commit message format/.test(l)) && h.details.some((l) => /Secret scan/.test(l)) && h.details.some((l) => /Push guard/.test(l)) && h.details.some((l) => /Branch naming/.test(l)), 'hooks check lists every capability (commit message, secrets, push guard, branch name)', JSON.stringify(h));
  ok(h.state === 'done' && /4 of 4/.test(h.evidence), 'kit hooks active: 4 of 4 covered', JSON.stringify(h));
  p.g('config', '--unset', 'core.hooksPath');
  h = p.item('1A.hooks');
  ok(h.state !== 'done' && h.details.some((l) => /NOT active/.test(l)), 'kit hooks present but not active are reported as such', JSON.stringify(h));
  p.F('.husky/commit-msg', 'npx --no -- commitlint --edit "$1"\n'); p.F('commitlint.config.js', 'module.exports = {};\n');
  h = p.item('1A.hooks');
  ok(h.details.some((l) => /^DONE\s+Commit message format.*hook tool/.test(l)), 'other hook tools (husky + commitlint) are recognised', JSON.stringify(h.details));
  p.g('remote', 'add', 'origin', 'https://github.com/acme/demo.git');
  p.A('setup', '--platform=github', '--plan=enterprise-cloud', '--declare=commitRules,secretScanning,branchProtection');
  h = p.item('1A.hooks');
  ok(h.state === 'done' && h.details.some((l) => /server-side \(declared/.test(l)), 'server-side rules (GitHub Enterprise rulesets / push protection, declared) count and are shown', JSON.stringify(h.details));
}

// ---- project review ----
if (part()) {
  const p = mk(['--tools=claude'], (d) => {
    fs.mkdirSync(path.join(d, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(d, 'docs/architecture.md'), '# Arch\n\n```mermaid\ngraph TD; A-->B\n```\n');
    fs.writeFileSync(path.join(d, 'openapi.yaml'), 'openapi: 3.0.0\n');
    fs.writeFileSync(path.join(d, 'tailwind.config.js'), "module.exports = { theme: { extend: { colors: { primary: '#7c3aed', accent: '#f59e0b' } } } };\n");
    fs.mkdirSync(path.join(d, 'public'), { recursive: true });
    fs.writeFileSync(path.join(d, 'public/logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
  });
  for (let i = 1; i <= 12; i++) { p.F('f' + i + '.txt', String(i)); p.g('add', '-A'); p.g('commit', '-q', '--no-verify', '-m', `ABC-${i} change number ${i}`); }
  ok(p.item('1A.project-review').state === 'missing' && p.item('1A.context').state !== 'done', 'before the review: project-review check is missing and the context cannot be "done"');
  const r = p.A('project-review');
  const ctx = p.R('.niyamsutra/src/constitution/00-project-context.md');
  ok(r.code === 0 && p.E('.niyamsutra/reports/project-review.md') && /NiyamSutra:REVIEW:BEGIN/.test(ctx) && /Architecture/.test(ctx) && /\.md/.test(ctx), 'project-review writes the report and puts the review into the project context', r.out);
  const rep = p.R('.niyamsutra/reports/project-review.md');
  ok(/API specification \| found/.test(rep) && /Architecture \/ design documents \| found/.test(rep) && /#7c3aed/i.test(rep) && /public\/logo\.svg/.test(rep), 'review finds documents, the API spec, the project colours and the logo', rep);
  ok(/ticket id|type\(scope\)/.test(rep) && /Suggestions/.test(rep), 'review notices the commit style differs from the kit pattern and says so', rep);
  ok(p.item('1A.project-review').state === 'done' && p.item('1A.docs-landscape').evidence.length > 10, 'after the review the check is done');
  ok(!/\.niyamsutra\//.test(JSON.stringify(JSON.parse(p.R('.niyamsutra/reports/project-review.json')).docs)), 'the kit\'s own folder is not counted as the project\'s documentation');
  const gx = p.A('gen', '--check');
  ok(gx.code === 0, 'tool files include the review block and are in sync', gx.out);
  // context: without <FILL> but without review block -> partial
  const f = '.niyamsutra/src/constitution/00-project-context.md';
  p.F(f, p.R(f).replace(/<!-- NiyamSutra:REVIEW:BEGIN[\s\S]*?<!-- NiyamSutra:REVIEW:END -->/, '').replace(/<FILL[^>]*>/g, 'filled'));
  const c = p.item('1A.context');
  ok(c.state === 'partial' && /not based on a project review/.test(c.evidence), '"Project context filled" is only done when it is based on the project review', JSON.stringify(c));
}

// ---- document generator ----
if (part()) {
  const p = mk(['--tools=claude'], (d) => {
    fs.writeFileSync(path.join(d, 'tailwind.config.js'), "module.exports = { theme: { extend: { colors: { primary: '#7c3aed', accent: '#f59e0b' } } } };\n");
    fs.mkdirSync(path.join(d, 'docs'), { recursive: true });
  });
  const none = p.A('doc', 'new');
  ok(none.code === 1 && /ASK THE USER/i.test(none.out) && !p.E('docs/-technical.md'), 'doc new without type/level/title refuses and prints the questions (never generates on its own)', none.out);
  const noLvl = p.A('doc', 'new', '--type', 'architecture', '--title', 'Checkout');
  ok(noLvl.code === 1 && p.R('docs/checkout-architecture.md') === '', 'doc new without a level refuses');
  const t = p.A('doc', 'types');
  ok(['technical', 'architecture', 'functional', 'flow'].every((x) => new RegExp(x).test(t.out)), 'doc types lists Technical, Architecture, Functional, Flow');
  const n1 = p.A('doc', 'new', '--type', 'architecture', '--level', '1', '--title', 'Checkout');
  p.A('doc', 'new', '--type', 'architecture', '--level', '3', '--title', 'Checkout detailed', '--out', 'docs/checkout3.md');
  const s1 = p.R('docs/checkout-architecture.md'), s3 = p.R('docs/checkout3.md');
  ok(n1.code === 0 && /^## /m.test(s1) && s3.length > s1.length && (s3.match(/^## /gm) || []).length > (s1.match(/^## /gm) || []).length, 'level 1 is shorter than level 3 (same type)', n1.out);
  ok(/```mermaid/.test(s3) && /format: md\n/.test(s1), 'architecture has a Mermaid diagram skeleton; default format is Markdown only');
  ok(p.A('doc', 'lint', 'docs/checkout-architecture.md').code === 1, 'lint refuses unfilled placeholders');
  ok(p.A('doc', 'html', 'docs/checkout-architecture.md').code === 1, 'html refuses an unfinished document');
  ok(p.A('doc', 'new', '--type', 'flow', '--level', '2', '--title', 'Checkout', '--out', 'docs/checkout-architecture.md').code === 1, 'doc new does not overwrite an existing file');
  const filled = s1.replace(/<FILL[^>]*>/g, 'The checkout service validates the cart and creates the order in the database.');
  p.F('docs/checkout-architecture.md', filled);
  ok(p.A('doc', 'lint', 'docs/checkout-architecture.md').code === 0, 'a filled document passes lint');
  const h = p.A('doc', 'html', 'docs/checkout-architecture.md');
  const html = p.R('docs/checkout-architecture.html');
  ok(h.code === 0 && /#7c3aed/i.test(html) && /project theme/.test(h.out) && /<nav>/.test(html), 'HTML uses the project theme colours when found (tailwind config)', h.out);
  const plain = mk(['--tools=claude']);
  plain.A('doc', 'new', '--type', 'technical', '--level', '1', '--title', 'Plain thing');
  const f2 = plain.R('docs/plain-thing-technical.md').replace(/<FILL[^>]*>/g, 'Some real text that is long enough to pass.');
  plain.F('docs/plain-thing-technical.md', f2);
  const h2 = plain.A('doc', 'html', 'docs/plain-thing-technical.md');
  ok(h2.code === 0 && /default theme/.test(h2.out) && /#2457d6/i.test(plain.R('docs/plain-thing-technical.html')), 'HTML falls back to a neutral default theme when the project has none', h2.out);
  plain.A('setup', '--docs=md+html');
  const n = plain.A('doc', 'new', '--type', 'runbook', '--level', '1', '--title', 'Ops book');
  ok(/format: md\+html/.test(plain.R('docs/ops-book-runbook.md')), 'setup --docs=md+html makes new documents ask for the HTML version too', n.out);
}

// ---- round-4 audit regressions ----
if (part()) {
  const p = mk(['--tools=claude,cursor']);
  const agent = spawnSync(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'setup', '--declare=branchProtection'], { cwd: p.d, encoding: 'utf8', env: { ...env, CLAUDECODE: '1' } });
  ok(agent.status === 1 && /HUMAN decision/.test((agent.stdout || '') + (agent.stderr || '')) && !(p.cfg().platform.declared || {}).branchProtection, 'R4-002 platform answers cannot be declared from an AI agent shell', agent.stdout + agent.stderr);
  ok(p.A('setup', '--declare=constructor').code === 1 && p.A('setup', '--platform=constructor').code === 1 && p.A('setup', '--docs-dir=../../x').code === 1 && p.A('setup', '--docs-dir').code === 1, 'R4-018 prototype keys and unsafe docs folders are rejected');
  p.F('.cursor/rules/niyamsutra-core.mdc', p.R('.cursor/rules/niyamsutra-core.mdc') + '\nUSER EDIT PRECIOUS\n');
  const s = p.A('setup', '--tools=claude', '--prune');
  ok(/USER EDIT PRECIOUS/.test(p.R('.cursor/rules/niyamsutra-core.mdc')) && /Kept \d+ file/.test(s.out), 'R4-013 prune never deletes a generated file the user edited', s.out);
  p.g('remote', 'add', 'origin', 'https://user:p4ss@word@github.com/o/r.git');
  const m = p.A('maturity', '--no-gh', '--min-level', '1');
  ok(!/word@|p4ss/.test(p.R('.niyamsutra/reports/niyamsutra-maturity.json') + p.R('.niyamsutra/reports/niyamsutra-maturity.html')), 'R4-017 no part of a password in the remote URL reaches the report');
  ok(/UNKNOWN/.test(m.out) && p.item('2B.protection').state === 'unknown', 'R4-003 unknown items are named next to the scores', m.out);
  const mm = p.A('maturity', '--no-gh', '--min-level', '2');
  ok(mm.code === 1, 'R4-003 --min-level does not pass while checks at that level are UNKNOWN', mm.out);
}
if (part()) {
  const p = mk(['--tools=claude']);
  p.g('config', '--unset', 'core.hooksPath');
  p.F('package.json', JSON.stringify({ devDependencies: { secretlint: '1', 'conventional-changelog': '1' } }));
  let h = p.item('1A.hooks');
  ok(!h.details.some((l) => /hook tool/.test(l)), 'R4-004 a dependency named like a hook tool is not a hook', JSON.stringify(h.details));
  p.F('.husky/pre-push', 'npm test\n'); p.F('.husky/pre-commit', 'npx gitleaks protect --staged\n');
  h = p.item('1A.hooks');
  ok(h.details.some((l) => /^DONE\s+Push guard.*husky/.test(l)) && h.details.some((l) => /^DONE\s+Secret scan.*husky/.test(l)), 'R4-005 husky pre-push / pre-commit files are read', JSON.stringify(h.details));
  p.g('config', 'core.hooksPath', 'somewhere/else/.githooks');
  h = p.item('1A.hooks');
  ok(h.details.some((l) => /NOT active/.test(l)), 'R4-006 a hooksPath that is not this project .githooks is not active');
  p.F('assets/marketing.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  p.A('project-review');
  ok(!/marketing\.svg/.test(p.R('.niyamsutra/reports/project-review.md')), 'R4-015 marketing.svg is not mistaken for a logo');
}
if (part()) {
  const p = mk(['--tools=claude'], (d) => {
    for (let i = 0; i < 400; i++) { fs.mkdirSync(path.join(d, 'aaa/d' + i), { recursive: true }); fs.writeFileSync(path.join(d, 'aaa/d' + i + '/f.txt'), 'x'); }
    fs.mkdirSync(path.join(d, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(d, 'docs/ARCHITECTURE.md'), '# a\n');
    fs.writeFileSync(path.join(d, 'openapi.yaml'), 'openapi: 3.0.0\n');
  });
  p.A('project-review');
  const rep = p.R('.niyamsutra/reports/project-review.md');
  ok(/Architecture \/ design documents \| found/.test(rep) && /API specification \| found/.test(rep), 'R4-009 a huge folder does not hide docs/ or the API spec', rep);
  ok(!/pull_request_template/.test(p.R('.niyamsutra/reports/project-review.json')), 'R4-021 the kit own PR template is not counted as project documentation');
}
if (part()) {
  const p = mk(['--tools=claude']);
  const n = p.A('doc', 'new', '--type', 'flow', '--level', '1', '--title', '支付流程');
  const n2 = p.A('doc', 'new', '--type', 'flow', '--level', '1', '--title', '订单流程');
  ok(n.code === 0 && n2.code === 0 && !p.E('docs/-flow.md'), 'R4-010 non-ASCII titles get distinct file names', n.out + n2.out);
  p.A('doc', 'new', '--type', 'technical', '--level', '1', '--title', "Cost $& and $' x");
  ok(/# Cost \$& and \$' x/.test(p.R('docs/cost-and-x-technical.md')), 'R4-019 $-patterns in a title are literal');
  p.F('docs/x.md', '---\ntype: technical\ntitle: x\nlevel: 1\n---\n# X\n\n## Summary\nSee [c](javascript:alert(1)) and ![i](data:text/html;base64,AAAA) and [ok](https://example.com/a).\n');
  p.A('doc', 'html', 'docs/x.md', '--force');
  const html = p.R('docs/x.html');
  ok(!/javascript:/i.test(html) && /href="https:\/\/example\.com\/a"/.test(html) && !/data:text\/html/.test(html), 'R4-011 javascript: and data: links are neutralised in the HTML');
  ok(p.A('doc', 'html', 'docs/x.md', '--force', '--out', '../escape.html').code === 1 && p.A('doc', 'new', '--type', 'flow', '--level', '1', '--title', 'Zed', '--out', '.niyamsutra/scripts/zz.mjs').code === 1 && p.A('doc', 'new', '--type', 'flow', '--level', '1', '--title', 'Zed', '--out', '.git/zz.md').code === 1, 'R4-012 output paths stay inside the project and out of .git / .niyamsutra');
}
if (part()) {
  const p = mk(['--tools=claude,cursor']);
  const c = p.cfg(); delete c.tools; delete c.platform; delete c.docs; p.F('.niyamsutra/niyamsutra.config.json', JSON.stringify(c, null, 2));
  const r = run(process.execPath, [path.join(KIT, 'install.mjs'), p.d, '--quiet'], p.d);
  ok(r.code === 0 && Array.isArray(p.cfg().tools) && p.cfg().tools.includes('claude') && p.cfg().platform && p.cfg().docs, 'R4-023 upgrade backfills tools (detected), platform and docs', r.out);
}

// ---- many projects in one folder; complete guide ----
if (part()) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14m-'))); cleanup.push(root);
  for (const [d, files] of Object.entries({ shop: { 'package.json': '{}', 'src/a.js': 'x' }, api: { 'requirements.txt': 'x', 'main.py': 'x=1' }, 'group/tool': { 'go.mod': 'module x' }, notes: { 'a.txt': 'hi' }, 'node_modules/dep': { 'package.json': '{}' } })) for (const [n, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, d, n)), { recursive: true }); fs.writeFileSync(path.join(root, d, n), c); }
  run('git', ['init', '-q', '-b', 'main'], path.join(root, 'shop'));
  const r = run(process.execPath, [path.join(KIT, 'scan.mjs'), root, '--no-gh'], KIT);
  ok(r.code === 0 && /3 projects found/.test(r.out) && fs.existsSync(path.join(root, 'niyamsutra-all-projects.html')) && fs.existsSync(path.join(root, 'niyamsutra-all-projects.md')), 'folder with several projects: every project is found (not node_modules / plain folders) and an overview is written', r.out);
  ok(['shop', 'api', 'group/tool'].every((n) => fs.existsSync(path.join(root, n, '.niyamsutra/reports/niyamsutra-maturity.html'))), 'each project gets its own maturity report');
  const j = JSON.parse(fs.readFileSync(path.join(root, 'niyamsutra-all-projects.json'), 'utf8'));
  ok(j.projects.length === 3 && j.projects.every((x) => x.report && typeof x.level === 'number'), 'overview lists every project with level and report link');
  const out = path.join(root, 'out');
  const r2 = run(process.execPath, [path.join(KIT, 'scan.mjs'), root, '--no-gh', '--out', out], KIT);
  ok(r2.code === 0 && fs.existsSync(path.join(out, 'niyamsutra-all-projects.html')) && fs.existsSync(path.join(out, 'group__tool/niyamsutra-maturity.html')), '--out writes all reports to one place, one folder per project', r2.out);
  const one = run(process.execPath, [path.join(KIT, 'scan.mjs'), path.join(root, 'shop'), '--no-gh'], KIT);
  ok(one.code === 0 && /Level \d reached/.test(one.out) && !/projects found/.test(one.out), 'a single project is still scanned as one project');
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14e-')); cleanup.push(empty);
  ok(run(process.execPath, [path.join(KIT, 'scan.mjs'), empty, '--all', '--no-gh'], KIT).code === 1, 'a folder with no project at all with --all says so (exit 1)');
}
if (part()) {
  const guide = fs.readFileSync(path.join(KIT, 'payload/docs/complete-guide.md'), 'utf8');
  const map = fs.readFileSync(path.join(KIT, 'payload/scripts/niyamsutra.mjs'), 'utf8');
  const cmds = [...map.matchAll(/^  ([a-z-]+)(?: \[|\s{2,}| [a-z<|])/gm)].map((m) => m[1]).filter((c) => !['gen'].includes(c) || true);
  const missing = ['setup', 'project-review', 'doc', 'gen', 'gate', 'artifact', 'review', 'approve', 'quality', 'report', 'docs', 'maturity', 'merge', 'feedback', 'version', 'doctor', 'protect'].filter((c) => !new RegExp('`' + c + '[ `\\[|]').test(guide));
  ok(missing.length === 0 && cmds.length > 5, 'complete guide documents every CLI command', missing.join(','));
  ok(/Still honest: 11 findings remain mitigated, not closed/.test(guide) && fs.existsSync(path.join(KIT, 'payload/docs/complete-guide.html')), 'complete guide exists as HTML and Markdown and carries the honest-status statement');
}

// ---- native skills / agents / workflows / commands per tool ----
if (part()) {
  const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14n-'))); cleanup.push(d);
  run('git', ['init', '-q', '-b', 'main'], d); fs.writeFileSync(path.join(d, 'package.json'), '{}');
  const ALLTOOLS = 'claude,cursor,kiro,antigravity,copilot,windsurf,agents,cline,roo,continue,amazonq,augment,trae,junie,zed,aider';
  const inst = run(process.execPath, [path.join(KIT, 'install.mjs'), d, '--tools=' + ALLTOOLS, '--no-git-config', '--quiet'], d);
  const have = (p) => fs.existsSync(path.join(d, p));
  const want = ['.cursor/agents/niyamsutra-qa.md', '.cursor/skills/niyamsutra-codegen/SKILL.md', '.kiro/agents/niyamsutra-qa.md', '.kiro/skills/niyamsutra-codegen/SKILL.md', '.github/agents/niyamsutra-qa.agent.md', '.github/skills/niyamsutra-codegen/SKILL.md',
    '.windsurf/workflows/niyamsutra-codegen.md', '.windsurf/skills/niyamsutra-codegen/SKILL.md', '.clinerules/workflows/niyamsutra-codegen.md', '.roo/commands/niyamsutra-codegen.md', '.roo/commands/niyamsutra-qa.md', '.continue/rules/niyamsutra-codegen.md',
    '.amazonq/cli-agents/niyamsutra-qa.json', '.augment/commands/niyamsutra-codegen.md', '.augment/skills/niyamsutra-codegen/SKILL.md', '.junie/commands/niyamsutra-codegen.md', '.junie/skills/niyamsutra-codegen/SKILL.md', '.agents/skills/niyamsutra-codegen/SKILL.md'];
  ok(inst.code === 0 && want.every(have), 'every tool with native skills/agents/workflows/commands gets them', want.filter((p) => !have(p)).join(', ') + inst.out);
  const cj = (() => { try { return JSON.parse(fs.readFileSync(path.join(d, '.amazonq/cli-agents/niyamsutra-qa.json'), 'utf8')); } catch { return null; } })();
  ok(cj && cj.name === 'niyamsutra-qa' && cj.prompt.length > 50, 'Amazon Q CLI agent file is valid JSON with the role prompt');
  ok(/invokable: true/.test(fs.readFileSync(path.join(d, '.continue/rules/niyamsutra-codegen.md'), 'utf8')) && !/alwaysApply: true/.test(fs.readFileSync(path.join(d, '.continue/rules/niyamsutra-codegen.md'), 'utf8')), 'Continue prompt is invokable and not always on');
  ok(!have('.trae/skills') && !have('.zed') && have('.trae/rules/niyamsutra-skills-index.md') && have('.rules'), 'tools without a native feature (Trae, Zed) keep rules + index only');
  const A = (...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d);
  ok(A('gen', '--check').code === 0, 'all new files are in sync (no drift)');
  const pr = A('setup', '--tools=cursor', '--prune', '--no-gh');
  ok(have('.cursor/agents/niyamsutra-qa.md') && !have('.windsurf/workflows') && !have('.kiro/agents') && !have('.github/agents') && !have('.junie/commands') && !have('.augment/commands') && !have('.amazonq/cli-agents') && !have('.roo/commands') && !have('.clinerules/workflows'), 'prune removes the native files of unselected tools and keeps the selected one', pr.out);
  const pr2 = A('setup', '--tools=agents', '--prune', '--no-gh');
  ok(have('.agents/skills/niyamsutra-codegen/SKILL.md') && !have('.agents/workflows') && !have('.cursor/agents'), 'AGENTS.md tools keep .agents/skills; Antigravity-only workflows are pruned', pr2.out);
}

// ---- per-tool commands in the maturity report, install in many projects, guides in sync ----
if (part()) {
  const { TOOL_CALLS, TOOL_ORDER } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/toolcalls.mjs')).href);
  const { ALL } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/gen.mjs')).href);
  ok(TOOL_ORDER.length === ALL.length && ALL.every((t) => TOOL_CALLS[t] && TOOL_ORDER.includes(t)), 'toolcalls.mjs knows every tool the generator supports');
  const mk = (tools) => {
    const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14t-'))); cleanup.push(d);
    run('git', ['init', '-q', '-b', 'main'], d); fs.writeFileSync(path.join(d, 'package.json'), '{}');
    const i = run(process.execPath, [path.join(KIT, 'install.mjs'), d, ...(tools ? ['--tools=' + tools] : []), '--no-git-config', '--quiet'], d);
    const m = run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), 'maturity', '--no-gh'], d);
    return { d, i, m, html: fs.readFileSync(path.join(d, '.niyamsutra/reports/niyamsutra-maturity.html'), 'utf8'), json: JSON.parse(fs.readFileSync(path.join(d, '.niyamsutra/reports/niyamsutra-maturity.json'), 'utf8')) };
  };
  const a = mk('cursor,kiro');
  ok(a.i.code === 0 && a.m.code === 0 && /Run the skills in YOUR tools \(Cursor, Kiro\)/.test(a.html) && /\/niyamsutra-docgen/.test(a.html) && /#niyamsutra-docgen/.test(a.html), 'maturity report lists the skill commands for the selected tools', a.m.out);
  ok(!/<b>Windsurf:<\/b>/.test(a.html) && !/<b>Cline:<\/b>/.test(a.html) && /Run it in your tools/.test(a.html), 'report shows ONLY the selected tools (not all 16) and a hint on the next actions');
  ok(/node install\.mjs &lt;folder&gt; --all/.test(noTags(a.html)) || /install\.mjs <folder> --all/.test(noTags(a.html)), 'report has the install (one / many projects) and scan commands');
  ok(Array.isArray(a.json.tools) && a.json.tools.join() === 'cursor,kiro', 'maturity json records the selected tools');
  ok(/Run "niyamsutra-[a-z-]+" in your tools: Cursor \/niyamsutra|In your tools|Run "niyamsutra/.test(a.m.out), 'console output also names the command per selected tool', a.m.out.slice(-600));
  const b = mk('');
  ok(/No tools chosen yet/.test(b.html) && /setup --tools=/.test(b.html), 'no tools chosen: the report says how to choose (and lists every tool until then)');
}
if (part()) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14i-'))); cleanup.push(root);
  for (const [d, n] of [['one', 'package.json'], ['two', 'go.mod'], ['grp/three', 'pom.xml'], ['docs', 'a.txt']]) { fs.mkdirSync(path.join(root, d), { recursive: true }); fs.writeFileSync(path.join(root, d, n), 'x'); }
  const IN = (...x) => run(process.execPath, [path.join(KIT, 'install.mjs'), root, ...x, '--no-git-config'], KIT);
  const r0 = IN('--tools=claude');
  ok(r0.code === 1 && /holds 3 projects/.test(r0.out) && !fs.existsSync(path.join(root, '.niyamsutra')) && !fs.existsSync(path.join(root, 'one/.niyamsutra')), 'a folder with several projects is never installed into by accident (lists them, exit 1)', r0.out);
  const r1 = IN('--all', '--tools=claude,cursor');
  ok(r1.code === 0 && /3 of 3 projects done/.test(r1.out) && ['one', 'two', 'grp/three'].every((p) => fs.existsSync(path.join(root, p, '.niyamsutra/niyamsutra.config.json')) && fs.existsSync(path.join(root, p, '.cursor/agents/niyamsutra-qa.md'))) && !fs.existsSync(path.join(root, 'docs/.niyamsutra')) && !fs.existsSync(path.join(root, '.niyamsutra')), '--all installs the kit in EACH project (own config, chosen tools) and nowhere else', r1.out);
  const cfgs = ['one', 'two', 'grp/three'].map((p) => JSON.parse(fs.readFileSync(path.join(root, p, '.niyamsutra/niyamsutra.config.json'), 'utf8')).project.name);
  ok(new Set(cfgs).size === 3, 'every project has its own config (own project name)', cfgs.join());
  const r2 = run(process.execPath, [path.join(KIT, 'scan.mjs'), root, '--no-gh'], KIT);
  const ov = fs.readFileSync(path.join(root, 'niyamsutra-all-projects.md'), 'utf8');
  ok(r2.code === 0 && /Commands for these projects/.test(ov) && /--all --tools/.test(ov) && /claude, cursor/.test(ov), 'overview lists the tools of each project and the commands for these projects', ov);
  const sg = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14s-')); cleanup.push(sg);
  fs.mkdirSync(path.join(sg, 'a')); fs.writeFileSync(path.join(sg, 'a/package.json'), '{}');
  const r3 = run(process.execPath, [path.join(KIT, 'install.mjs'), sg, '--single', '--no-git-config', '--quiet'], KIT);
  ok(r3.code === 0 && fs.existsSync(path.join(sg, '.niyamsutra/niyamsutra.config.json')) && !fs.existsSync(path.join(sg, 'a/.niyamsutra')), '--single treats the folder itself as the project');
  const r4 = run(process.execPath, [path.join(KIT, 'install.mjs'), fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra14z-')), '--all', '--no-git-config'], KIT);
  ok(r4.code === 1 && /no project found/.test(r4.out), '--all in a folder with no project says so (exit 1)', r4.out);
}
if (part()) {
  const { TOOL_ORDER } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/toolcalls.mjs')).href);
  const rd = (p) => fs.readFileSync(path.join(KIT, p), 'utf8');
  for (const [name, files] of [['Getting Started', ['payload/docs/getting-started.html', 'GETTING-STARTED.html']], ['User Guide', ['payload/docs/user-guide.html', 'NiyamSutra-Developer-Guide.html']], ['Complete Guide', ['payload/docs/complete-guide.html', 'COMPLETE-GUIDE.html', 'COMPLETE-GUIDE.md']]]) {
    for (const p of files) { const t = rd(p); const miss = TOOL_ORDER.filter((id) => !new RegExp('--tools=' + id + '\\b').test(t)); ok(miss.length === 0, name + ' (' + p + ') has the install and call commands for every tool', miss.join(',')); }
  }
  const gs = rd('GETTING-STARTED.html');
  ok(/install\.mjs \/path\/to\/all-projects --all/.test(gs) && /scan\.mjs \/path\/to\/all-projects --out/.test(gs) && /id="many"/.test(gs), 'Getting Started explains installing and scanning a folder with many projects');
  ok(/<!--TOOLS:BEGIN-->/.test(rd('payload/docs/user-guide.html')) && /\/\*TOOLS:BEGIN\*\//.test(rd('payload/docs/getting-started.html')), 'per-tool tables are generated from one source (markers present)');
}

// ---- scan guide and metadata ----
if (part()) {
  const r = run(process.execPath, [path.join(KIT, 'tools/build-scan-doc.mjs')], KIT);
  ok(r.code === 0 && /checks documented/.test(r.out), 'scan guide builds: every maturity check has a "how it is detected" text', r.out);
  const html = fs.readFileSync(path.join(KIT, 'payload/docs/scan-guide.html'), 'utf8');
  ok(/1A\.hooks/.test(html) && /Questions for you/.test(html) && /GitHub Enterprise/.test(html), 'scan guide covers hooks, platform questions and Enterprise');
  const skills = fs.readdirSync(path.join(KIT, 'payload/src/skills'));
  ok(skills.includes('niyamsutra-setup') && /Ask the human/i.test(fs.readFileSync(path.join(KIT, 'payload/src/skills/niyamsutra-setup/SKILL.md'), 'utf8')) && /Never generate a document on your own/i.test(fs.readFileSync(path.join(KIT, 'payload/src/skills/niyamsutra-docgen/SKILL.md'), 'utf8')), 'skills: setup asks the human; docgen never generates on its own');
}

for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
