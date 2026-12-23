// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Maturity scan: reads the CURRENT codebase (any stack), scores 1A..3C + platform fit, remembers progress.
// Output: .niyamsutra/reports/niyamsutra-maturity.html + .json ; history in .niyamsutra/reports/maturity-state.json
//   maturity [--no-gh] [--min-level N] | maturity mark <id> done|partial|missing|na --note ".." | maturity unmark <id>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, SRC, ARTIFACTS, config, read, write, readJson, readLedger, writeJson, ledger, walk, git, commits, isAi, parseFM, me, die, isAiName, rel, ciText, humanOnly } from './lib.mjs';
import { drift, ALL as ALL_TOOLS } from './gen.mjs';
import { TOOL_CALLS, TOOL_ORDER, KEY_SKILLS, callFor } from './toolcalls.mjs';
import { probe, PLATFORMS } from './platform.mjs';
import { review } from './projectreview.mjs';
import { verify, TOPICS } from './report.mjs';
import { scan } from './quality.mjs';
import { CODE_EXT, TEST_RE } from './gate.mjs';

const OUT = process.env.NIYAMSUTRA_OUT ? path.resolve(process.env.NIYAMSUTRA_OUT) : path.join(ASD, 'reports');
const STATE_F = path.join(OUT, 'maturity-state.json');
const SKIP_WALK = /(^|\/)(node_modules|\.git|dist|build|out|target|vendor|coverage|__pycache__|bin|obj|\.venv|venv|\.next|\.gradle|Pods)(\/|$)/;
const PTS = { done: 1, partial: 0.5, missing: 0 }; // 'na' and 'unknown' are left out of the score
const ENFORCED = 0.8; // a level counts as reached at 80% of its weighted checks

// ---------- platform (GitHub Free awareness) ----------
function platform(noGh) {
  const raw = git(['remote', 'get-url', 'origin']);
  const url = raw.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/]*@/i, (m, p) => p); // never print embedded credentials
  const hostname = ((url.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^@/]*@)?([^/:]+)/i) || [])[1] || '').toLowerCase();
  const on = (domain) => hostname === domain || hostname.endsWith('.' + domain);
  const host = on('github.com') ? 'github' : hostname.includes('gitlab') ? 'gitlab' : on('dev.azure.com') || on('visualstudio.com') ? 'azure' : on('bitbucket.org') || hostname.includes('bitbucket') ? 'bitbucket' : url ? 'other' : 'none';
  const p = { host, url, private: null, protection: 'unknown', plan: host };
  const m = url.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (host === 'github' && m && !noGh) {
    const gh = (a) => spawnSync('gh', a, { encoding: 'utf8' });
    const v = gh(['api', `repos/${m[1]}/${m[2]}`, '--jq', '.private']);
    if (v.status === 0) {
      p.private = v.stdout.trim() === 'true';
      const br = git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).replace('origin/', '') || 'main';
      const b = gh(['api', `repos/${m[1]}/${m[2]}/branches/${br}/protection`]);
      const txt = (b.stdout || '') + (b.stderr || '');
      p.protection = b.status === 0 ? 'set' : /Upgrade to GitHub|make this repository public/i.test(txt) ? 'unavailable' : /not protected/i.test(txt) ? 'available' : 'unknown';
    }
  }
  p.probe = probe({ noCli: noGh });
  if (p.probe.cli.visibility && p.private === null) p.private = p.probe.cli.visibility === 'private';
  if (host === 'github') p.plan = p.private === false ? 'github-public' : p.protection === 'unavailable' ? 'github-free-private' : p.private === true ? 'github-private' : 'github-unknown';
  return p;
}

// ---------- repo facts ----------
function facts() {
  let tracked = git(['ls-files', '-co', '--exclude-standard']).split('\n').filter(Boolean).filter((f) => !/^ready\//.test(f) && !/(^|\/)node_modules\//.test(f));
  if (!tracked.length) tracked = walk(ROOT).map(rel).filter((f) => !SKIP_WALK.test(f)).slice(0, 30000); // not a git repo: walk the folder
  const has = (re) => tracked.some((f) => re.test(f));
  const { files: ciFiles, text: ci } = ciText();
  const codeRe = new RegExp(config().tests?.codeExt || CODE_EXT, 'i');
  const testRe = new RegExp(config().tests?.testPattern || TEST_RE, 'i');
  const exempt = (config().tests?.exempt || []).map((s) => new RegExp(s));
  const impl = tracked.filter((f) => codeRe.test(f) && !testRe.test(f) && !exempt.some((r) => r.test(f)));
  const tests = tracked.filter((f) => testRe.test(f) && !/^\.niyamsutra\//.test(f));
  const arts = walk(ARTIFACTS).filter((f) => f.endsWith('.md')).map((f) => ({ f, ...parseFM(read(f)) }));
  return { tracked, has, ciFiles, ci, impl, tests, arts };
}

// ---------- checks ----------
const W = 2; // weight for the checks that matter most
function checks(F, P, cfg) {
  const out = [];
  const installed = fs.existsSync(SRC);
  // kit:true checks only mean something once the kit is installed
  const add = (id, area, title, run, fix, extra = {}) => out.push({ id, area, level: +area[0], title, run: extra.kit ? () => (installed ? run() : ['missing', 'kit not installed in this project (run the installer or copy ready/)']) : run, fix, w: 1, ...extra });
  const done = (e) => ['done', e], part = (e) => ['partial', e], miss = (e) => ['missing', e], na = (e) => ['na', e];
  const lvl = (n, d, a = 0.9, b = 0.5) => (d <= 0 ? 'na' : n / d >= a ? 'done' : n / d >= b ? 'partial' : 'missing');
  const cmds = cfg.commands || {};
  const steps = Object.entries(cmds).filter(([, v]) => [].concat(v || []).filter(Boolean).length);
  const github = P.host === 'github';
  const X = P.probe || { kind: P.host, facts: Object.fromEntries(['branchProtection', 'requiredChecks', 'commitRules', 'secretScanning', 'codeScanning', 'dependencyScanning', 'ci'].map((k) => [k, { value: null, source: 'unknown', note: '' }])), configured: false, cli: {}, unknown: [] };
  const ghFree = github && (P.plan === 'github-free-private' || (X.plan === 'free' && X.facts.branchProtection.value !== true));
  const unknown = (e) => ['unknown', e];
  const askable = ['github', 'gitlab', 'azure', 'bitbucket', 'other'].includes(X.kind); // a remote exists, so the platform may enforce things we cannot see from files
  const ask = (k) => `cannot be seen from the repository. Is it on for your platform? Answer once: node .niyamsutra/scripts/niyamsutra.mjs setup --declare=${k}  (or --deny=${k}). With the ${github ? 'GitHub' : 'platform'} CLI logged in the scan reads it itself`;
  // repo evidence first; else what the platform enforces (detected or declared); else UNKNOWN (never guessed as missing)
  const viaPlatform = (k, own, label) => {
    if (own[0] === 'done') return own;
    const f = X.facts[k];
    if (f.value === true) return ['done', `${label} is enforced by the platform (${f.source}${f.source === 'declared' ? ', not verified' : ''}): ${f.note}${own[0] === 'partial' ? ' | repository: ' + own[1] : ''}`];
    if (f.value === null && askable) return unknown(`${label}: ${own[1]} | ${ask(k)}`);
    return f.value === false && f.source === 'declared' ? [own[0], `${own[1]} | you declared that the platform does not enforce ${label}`] : own;
  };
  const FREE_PROT = 'GitHub Free + private repo has NO branch protection/required reviewers. Workarounds: (1) make the repo public, or (2) install .github/workflows/niyamsutra-main-watch.yml (detects pushes that bypassed an approved PR and opens an issue), keep only 1-2 people with Write access and merge with `node .niyamsutra/scripts/niyamsutra.mjs merge <PR> --yes`, or (3) host on GitLab Free / Azure DevOps (free branch policies up to 5 users).';

  // 1A
  add('1A.constitution', '1A', 'Constitution covers all 13 topics', () => {
    const t = walk(path.join(SRC, 'constitution')).map((f) => read(f)).join('\n');
    const gone = TOPICS.filter(([, r]) => !r.test(t)).map(([n]) => n);
    return !gone.length ? done('13 / 13 topics') : gone.length <= 3 ? part('missing: ' + gone.join(', ')) : miss(`${13 - gone.length} / 13 topics`);
  }, 'Install the kit (ready/ or install.mjs) and keep all 13 topics.', { w: W, kit: true });
  add('1A.context', '1A', 'Project context filled in (stack, commands, glossary)', () => {
    const n = (read(path.join(SRC, 'constitution', '00-project-context.md')).match(/<FILL/g) || []).length;
    const reviewed = /NiyamSutra:REVIEW:BEGIN/.test(read(path.join(SRC, 'constitution', '00-project-context.md')));
    if (n > 3) return miss(`${n} <FILL> left`);
    if (n) return part(`${n} <FILL> left${reviewed ? '' : '; no project review yet'}`);
    return reviewed ? done('filled in, and based on the project review') : part('filled in, but not based on a project review of how THIS project documents things');
  }, 'Run: node .niyamsutra/scripts/niyamsutra.mjs project-review, then the skill niyamsutra-steering (confirm the result with a person).', { kit: true });
  add('1A.project-review', '1A', 'Project review done (how this project documents things, conventions, look and feel)', () => {
    const t = read(path.join(SRC, 'constitution', '00-project-context.md'));
    const rj = readJson(path.join(ASD, 'reports', 'project-review.json'), null);
    return /NiyamSutra:REVIEW:BEGIN/.test(t) ? done(`review block in the project context${rj ? '; ' + rj.at : ''}`) : miss('project context has no review block');
  }, 'Run: node .niyamsutra/scripts/niyamsutra.mjs project-review (read-only; writes .niyamsutra/reports/project-review.md and one auto block).', { kit: true });
  add('1A.docs-landscape', '1A', 'Documentation landscape (what kinds of documents exist in this project)', () => {
    const r = review();
    const found = r.docs.filter((d) => d.found);
    const miss = r.docs.filter((d) => !d.found).map((d) => d.label);
    const e = `${found.length}/${r.docs.length} kinds found (${r.docFormat}${r.docTools.length ? '; ' + r.docTools.map((t) => t.label).join(', ') : ''}). Not found: ${miss.join(', ') || 'none'}`;
    return miss.length ? (found.length >= 8 ? done(e) : part(e)) : done(e); // suggestions, never an error
  }, 'Generate the missing kinds only when you need them: ask the skill niyamsutra-docgen (Technical, Architecture, Functional, Flow, API...). Documents kept in a wiki/Confluence: declare with maturity mark.');
  add('1A.sync', '1A', `Rule/skill files in sync for the tools you use (${((cfg.tools || []).length ? cfg.tools : ['agents']).join(', ')})`, () => { const d = drift(cfg); return d.length ? part(`${d.length} files out of date`) : done('in sync'); }, 'Run: node .niyamsutra/scripts/niyamsutra.mjs gen', { kit: true });
  add('1A.platform', '1A', 'Hosting platform, plan and CI location known (so platform-side controls are not reported as missing)', () => {
    const c = cfg.platform || {};
    const label = (PLATFORMS[X.kind]?.label || X.kind) + (X.planLabel && X.planLabel !== 'unknown' ? ' / ' + X.planLabel : '');
    if (c.kind && c.ciLocation && Object.keys(PLATFORMS[c.kind]?.plans || {}).length && !c.plan) return unknown(`${label}: which plan? (${Object.keys(PLATFORMS[c.kind].plans).join(' / ')}) - it decides which controls exist`);
    if (c.kind && c.ciLocation) return done(`${label}; CI: ${c.ciLocation}; ${Object.keys(c.declared || {}).length} fact(s) declared; CLI: ${X.cli?.used || 'not used'}`);
    if (X.kind === 'none') return na('no git remote yet');
    return unknown(`detected from the remote: ${label}. ${X.cli?.note || ''} Please confirm hosting, plan and where CI is defined`);
  }, 'Run: node .niyamsutra/scripts/niyamsutra.mjs setup  (interactive) or setup --platform=github --plan=enterprise-cloud --ci=central', { w: W });
  add('1A.linter', '1A', 'Linter/formatter config committed (machine-enforced style)', () => {
    const re = /(^|\/)(\.eslintrc.*|eslint\.config\.[cm]?[jt]s|\.prettierrc.*|prettier\.config\..*|biome\.jsonc?|ruff\.toml|\.ruff\.toml|\.flake8|\.pylintrc|\.editorconfig|\.golangci\.ya?ml|rustfmt\.toml|clippy\.toml|\.rubocop\.yml|phpcs\.xml.*|phpstan\.neon.*|\.swiftlint\.yml|analysis_options\.yaml|checkstyle.*\.xml|detekt.*\.ya?ml|\.stylelintrc.*)$/;
    const hits = F.tracked.filter((f) => re.test(f));
    return hits.length >= 2 ? done(hits.slice(0, 3).join(', ')) : hits.length ? part(hits[0]) : miss('none found');
  }, 'Add the standard linter + formatter of your stack and put their commands in config.commands.lint/format. Rules that a tool enforces are the only ones that are really followed.');
  add('1A.hooks', '1A', 'Git hooks / server-side rules active (commit message, secrets, push guard, branch name)', () => {
    const hp = git(['config', 'core.hooksPath']);
    const top = git(['rev-parse', '--show-toplevel']) || ROOT;
    const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
    const active = !!hp && real(path.resolve(top, hp)) === real(path.join(ROOT, '.githooks'));
    const execOk = (h) => { try { return process.platform === 'win32' || (fs.statSync(path.join(ROOT, '.githooks', h)).mode & 0o111) !== 0; } catch { return false; } };
    const huskyFiles = F.tracked.filter((f) => /^\.husky\/[^_]/.test(f));
    const mgrText = [...huskyFiles, '.pre-commit-config.yaml', 'lefthook.yml', 'lefthook.yaml', '.lefthook.yml', '.lefthook.yaml'].map((p) => read(path.join(ROOT, p))).join('\n');
    let sgh = ''; try { const pj = JSON.parse(read(path.join(ROOT, 'package.json')) || '{}'); sgh = JSON.stringify(pj['simple-git-hooks'] || '') + JSON.stringify(pj.husky || ''); } catch { /* not JSON */ }
    const mtext = mgrText + '\n' + sgh;
    const mgr = { husky: huskyFiles.length > 0, lefthook: F.has(/(^|\/)\.?lefthook(-local)?\.ya?ml$/), precommit: F.has(/(^|\/)\.pre-commit-config\.ya?ml$/), simple: sgh.length > 6, commitlint: F.has(/(^|\/)(\.commitlintrc.*|commitlint\.config\..*)$/) };
    const other = Object.keys(mgr).filter((k) => mgr[k]).map((k) => ({ husky: 'husky', lefthook: 'lefthook', precommit: 'pre-commit', simple: 'simple-git-hooks', commitlint: 'commitlint' }[k]));
    const hookTool = other.some((o) => o !== 'commitlint');
    const caps = [
      ['Commit message format', 'commit-msg', mgr.commitlint || (hookTool && /commit-?msg|commitlint/i.test(mtext)), 'commitRules'],
      ['Secret scan before commit', 'pre-commit', hookTool && /gitleaks|detect-secrets|trufflehog|secretlint|git-secrets/i.test(mtext), 'secretScanning'],
      ['Push guard (gate + report before push)', 'pre-push', F.has(/^\.husky\/pre-push$/) || (hookTool && /pre-push|stages:\s*\[?[^\n]*push/i.test(mtext)), 'branchProtection'],
      ['Branch naming', 'pre-push', false, 'commitRules'],
    ];
    const details = []; let covered = 0, askN = 0;
    for (const [name, hook, otherHit, fact] of caps) {
      const fileHere = F.has(new RegExp('^\\.githooks/' + hook + '$'));
      const where = [];
      if (fileHere && active && execOk(hook)) where.push('local kit hook \'' + hook + '\'');
      else if (fileHere && active) where.push('kit hook \'' + hook + '\' present but NOT executable (run: chmod +x .githooks/*)');
      else if (fileHere) where.push('kit hook \'' + hook + '\' present but NOT active (run: git config core.hooksPath .githooks)');
      if (otherHit) where.push('hook tool (' + (other.join('/') || 'other') + ')');
      const pf = X.facts[fact];
      const server = pf.value === true && (fact !== 'branchProtection' || X.facts.requiredChecks.value !== false);
      if (server) where.push('server-side (' + pf.source + (pf.source === 'declared' ? ', not verified' : '') + ': ' + (pf.note || fact) + ')');
      const ok = (fileHere && active && execOk(hook)) || otherHit || server;
      if (ok) covered++; else if (pf.value === null && askable) askN++;
      details.push((ok ? 'DONE    ' : pf.value === null && askable && !fileHere ? 'UNKNOWN ' : 'MISSING ') + name + ' -> ' + (where.join('; ') || (pf.value === null && askable ? 'not seen locally; ' + ask(fact) : 'nothing found')));
    }
    details.push('Hook tools found in the repository: ' + (other.join(', ') || 'none') + '. Hooks protect one machine; the server-side layer protects the project (a clone without hooks can still push).');
    const ev = covered + ' of 4 covered';
    return covered === 4 ? { state: 'done', evidence: ev, details } : covered ? { state: 'partial', evidence: ev, details } : askN ? { state: 'unknown', evidence: ev + '; platform rules not known', details } : { state: 'missing', evidence: 'none of the 4 covered', details };
  }, 'Run: git config core.hooksPath .githooks (every clone needs this once) - or enforce the same rules on the server (rulesets / push rules) and tell the scan: niyamsutra setup --declare=commitRules,secretScanning.');
  add('1A.codeowners', '1A', 'CODEOWNERS with real owners', () => {
    const t = read(path.join(ROOT, '.github/CODEOWNERS')) || read(path.join(ROOT, 'CODEOWNERS'));
    return /^[^#\n].*@\S+/m.test(t) ? done('owners set') : t ? part('file has no owner lines') : miss('no CODEOWNERS');
  }, 'Create .github/CODEOWNERS: `* @your-lead @your-team`.', { free: github && ghFree ? 'On GitHub Free private repos CODEOWNERS is not enforced; it still auto-requests reviewers and documents ownership.' : '' });
  add('1A.docs', '1A', 'README + contributor docs', () => {
    const r = read(path.join(ROOT, 'README.md'));
    const lines = r.split('\n').length;
    return r && lines >= 15 && F.has(/(^|\/)(CONTRIBUTING\.md|docs\/)/) ? done(`README ${lines} lines + docs`) : r && lines >= 15 ? part('README ok, no CONTRIBUTING/docs') : miss(r ? 'README too short' : 'no README');
  }, 'Write README (what, setup, run, test) and CONTRIBUTING.md (use niyamsutra-docgen).');
  add('1A.pr-template', '1A', 'PR template with AI disclosure and approver', () => (F.has(/(^|\/)(pull_request_template\.md|merge_request_templates\/)/i) ? done('present') : miss('none')), 'Copy .niyamsutra/ci/pull_request_template.md to .github/.');

  // 1B
  const req = cfg.required?.skills || [];
  add('1B.skills', '1B', `Required prompt/skill library (${req.length})`, () => {
    const have = fs.existsSync(path.join(SRC, 'skills')) ? fs.readdirSync(path.join(SRC, 'skills')) : [];
    const gone = req.filter((s) => !have.includes(s));
    return !gone.length ? done(`${have.length} skills`) : part('missing: ' + gone.join(', '));
  }, 'Re-run the installer to restore skills.', { w: W, kit: true });
  add('1B.roles', '1B', 'Six agent roles defined', () => { const n = walk(path.join(SRC, 'agents')).filter((f) => f.endsWith('.md')).length; return n >= 6 ? done(n + ' roles') : n ? part(n + ' roles') : miss('none'); }, 'Restore .niyamsutra/src/agents/.', { kit: true });
  add('1B.tools', '1B', 'AI tools: rule files only for the tools you use', () => {
    const marks = { claude: /^(\.claude\/|CLAUDE\.md)/, cursor: /^\.cursor\//, kiro: /^\.kiro\//, antigravity: /^(\.agents\/|GEMINI\.md)/, copilot: /^\.github\/copilot-instructions\.md/, windsurf: /^\.windsurf\//, cline: /^\.clinerules/, roo: /^\.roo\//, continue: /^\.continue\//, amazonq: /^\.amazonq\//, augment: /^\.augment\//, trae: /^\.trae\//, junie: /^\.junie\//, zed: /^\.rules$/, aider: /^(CONVENTIONS\.md|\.aider)/, grok: /^\.grok\//, opencode: /^(\.opencode\/|opencode\.jsonc?$)/, gemini: /^\.gemini\//, goose: /^(\.goose\/|\.goosehints$)/, crewai: /^niyamsutra-crew\//, factory: /^\.factory\// };
    const sel = (cfg.tools || []).length ? cfg.tools : [];
    if (!sel.length) return part('no tools chosen: only AGENTS.md is generated. Say which IDEs/AI tools the team uses: niyamsutra setup --tools=...');
    const used = Object.keys(marks).filter((t) => F.has(marks[t]) && !sel.includes(t) && !(t === 'claude' && sel.includes('claude')));
    const unmarked = used.filter((t) => !F.tracked.some((f) => marks[t].test(f) && !/niyamsutra/i.test(f) && f !== 'CONVENTIONS.md'));
    const extra = used.filter((t) => !unmarked.includes(t));
    return extra.length ? part('selected: ' + sel.join(', ') + ' | files of other tools in the repo (not managed): ' + extra.join(', ')) : done('selected: ' + sel.join(', ') + ' (' + sel.length + ' of ' + ALL_TOOLS.length + ' supported)');
  }, 'Say which IDEs/AI tools the team uses: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor [--prune]. Only those get rule files.', { kit: true });

  // 1C
  add('1C.templates', '1C', 'Artifact templates available (31)', () => { const n = walk(path.join(SRC, 'templates')).filter((f) => f.endsWith('.md')).length; return n >= 31 ? done(n + ' templates') : n ? part(n + ' templates') : miss('none'); }, 'Re-run the installer.', { kit: true });
  add('1C.artifacts', '1C', 'Work artifacts created from templates and valid', () => {
    if (!F.arts.length) return miss('no artifacts yet');
    const bad = F.arts.filter((a) => /<FILL|\{\{/.test(read(a.f))).length;
    return bad ? part(`${bad} of ${F.arts.length} still have <FILL>`) : done(`${F.arts.length} artifacts`);
  }, 'For the next ticket: "Use niyamsutra-work-artifact" (story, tasks, test cases). For old work, back-fill only the open tickets.', { w: W });
  add('1C.tracker', '1C', 'Project tracker configured (Jira/Redmine)', () => {
    const t = cfg.tracker || {};
    return t.kind !== 'none' && t.baseUrl && t.projectKey ? done(`${t.kind} ${t.projectKey}`) : t.kind !== 'none' ? part('kind set, baseUrl/projectKey missing') : miss('tracker.kind = none');
  }, 'Set tracker.kind/baseUrl/projectKey in config. Token via env NIYAMSUTRA_TRACKER_TOKEN (never in git).');
  add('1C.pushed', '1C', 'Artifacts logged in the tracker', () => {
    if (!F.arts.length || (cfg.tracker?.kind || 'none') === 'none') return na('needs artifacts and a tracker');
    const n = F.arts.filter((a) => a.fm.tracker_ref).length;
    return n / F.arts.length >= 0.5 ? done(`${n}/${F.arts.length} have tracker_ref`) : n ? part(`${n}/${F.arts.length}`) : miss('none pushed');
  }, 'node .niyamsutra/scripts/niyamsutra.mjs artifact push <file> (dry run), then --yes.');

  // 2A
  add('2A.tests', '2A', 'Automated tests exist', () => (F.tests.length >= 5 ? done(F.tests.length + ' test files') : F.tests.length ? part(F.tests.length + ' test files') : miss('no test files')),
    'Use niyamsutra-testgen to add tests for the riskiest modules first (money, auth, data writes). Pin current behaviour with characterisation tests before refactoring.', { w: W });
  add('2A.ratio', '2A', 'Test-to-code file ratio (>= 0.3)', () => {
    if (!F.impl.length) return na('no source files');
    const r = F.tests.length / F.impl.length;
    return r >= 0.3 ? done(r.toFixed(2)) : r >= 0.1 ? part(r.toFixed(2)) : miss(r.toFixed(2));
  }, 'Add tests with every change (gate 2A forces this for new work); back-fill hot spots only.');
  add('2A.discipline', '2A', 'Recent code commits carry tests (last 60)', () => {
    const rc = commits(['-n', '60']).filter((c) => c.files.length);
    const code = (f) => new RegExp(CODE_EXT, 'i').test(f) && !/^\./.test(f);
    const tst = (f) => new RegExp(TEST_RE, 'i').test(f);
    const ic = rc.filter((c) => c.files.some((f) => code(f) && !tst(f)));
    const w = ic.filter((c) => c.files.some(tst));
    return ic.length ? [lvl(w.length, ic.length, 0.8, 0.5), `${w.length}/${ic.length} code commits touch tests`] : na('no code commits');
  }, 'Turn on the gate (2A) so new work cannot skip tests.');
  add('2A.coverage', '2A', 'Coverage measured with a threshold', () => ([].concat(cmds.coverage || []).filter(Boolean).length ? done(`>= ${cfg.coverage?.threshold ?? 80}%`) : [].concat(cmds.test || []).filter(Boolean).length ? part('tests run, no coverage command') : miss('no test/coverage command')),
    'Set commands.coverage (e.g. vitest --coverage, pytest --cov-fail-under=80, dotnet test --collect). Start the threshold at today\'s number and ratchet it up.');

  // 2B
  add('2B.commands', '2B', 'Gate commands configured (build/test/lint/format/static/deps/sast/license/coverage)', () => [lvl(steps.length, 9, 0.75, 0.33), `${steps.length}/9: ${steps.map(([k]) => k).join(', ') || 'none'}`],
    'Fill the empty keys under "commands" in .niyamsutra/niyamsutra.config.json, then set "strict": true.', { w: W });
  add('2B.ci', '2B', 'CI pipeline runs the NiyamSutra gate', () => {
    if (/niyamsutra\.mjs/.test(F.ci)) return done(F.ciFiles.join(', '));
    if (F.ci) return part('CI exists but does not run the gate: ' + F.ciFiles[0]);
    const f = X.facts.ci;
    if (f.value === true) return ['done', `CI is defined outside this repository (${f.source}${f.source === 'declared' ? ', not verified' : ''}): ${f.note}. Make sure that pipeline runs: node .niyamsutra/scripts/niyamsutra.mjs gate --ci`];
    if (f.value === null && askable) return unknown('no CI file in the repository; central/required workflows cannot be seen from here. ' + ask('ci') + ' (or --ci=central)');
    return miss('no CI config' + (f.source === 'declared' ? ' (you declared none)' : ''));
  }, 'Copy .niyamsutra/ci/github-niyamsutra.yml to .github/workflows/niyamsutra.yml (GitLab/Azure templates are in .niyamsutra/ci/), or have the central pipeline run the gate.', { w: W, free: github ? 'GitHub Free private repos: 2,000 Actions minutes/month (public repos: unlimited). See the "CI cost controls" check.' : '' });
  add('2B.secrets', '2B', 'Secret scanning (local hook, CI job or platform push protection)', () => {
    const ciHit = /gitleaks|trufflehog|detect-secrets|secret.?scan|secret-detection/i.test(F.ci);
    const hook = F.has(/^\.githooks\/pre-commit$/);
    return viaPlatform('secretScanning', ciHit && hook ? done('hook + CI') : ciHit || hook ? part(ciHit ? 'CI only' : 'hook only') : miss('none in the repository'), 'secret scanning / push protection');
  }, 'Keep the pre-commit hook and the gitleaks job from the workflow template, or enable platform secret scanning and push protection.', { free: github && ghFree ? 'GitHub secret scanning/push protection on private repos needs paid GHAS (Team/Enterprise). The pre-commit regex scan + gitleaks job in CI are the free replacement.' : '' });
  add('2B.sast', '2B', 'SAST security scan (CI job or platform code scanning)', () => viaPlatform('codeScanning', /semgrep|codeql|sonar|snyk|bandit|brakeman|Security\/SAST/i.test(F.ci + [].concat(cmds.sast || []).join(' ')) ? done('configured in CI/commands') : miss('none in the repository'), 'code scanning'),
    'Use the Semgrep job from the template (free, any language), or enable CodeQL / platform code scanning.', { free: github && ghFree ? 'CodeQL code scanning on private repos needs paid GHAS; Semgrep OSS (in the template) is free everywhere.' : '' });
  add('2B.deps', '2B', 'Dependency & vulnerability scanning', () => {
    const dep = F.has(/(^|\/)dependabot\.ya?ml$/) || F.has(/(^|\/)renovate\.json5?$/);
    const scanner = /osv-scanner|dependency-review|npm audit|pnpm audit|pip-audit|trivy|snyk|govulncheck|cargo audit|composer audit|bundle-audit|Security\/Dependency-Scanning/i.test(F.ci + [].concat(cmds.deps || []).join(' '));
    return viaPlatform('dependencyScanning', dep && scanner ? done('updates + scanner') : dep || scanner ? part(dep ? 'updates only (Dependabot/Renovate)' : 'scanner only') : miss('none in the repository'), 'dependency alerts / scanning');
  }, 'Add .github/dependabot.yml (installer writes it) and the OSV scanner job or commands.deps, or enable platform dependency alerts.', { free: github && ghFree ? 'Dependabot alerts/updates are free on private repos. The dependency-review ACTION needs GHAS on private repos: use the OSV-Scanner job (in the template) instead.' : '' });
  add('2B.license', '2B', 'License compliance', () => ([].concat(cmds.license || []).filter(Boolean).length || /deny-licenses|license-checker|licensee|pip-licenses|go-licenses|cargo (deny|license)|trivy.*license/i.test(F.ci) ? done('configured') : miss('none')),
    'Set commands.license (e.g. npx license-checker --production --failOn "GPL-3.0;AGPL-3.0", pip-licenses, cargo deny check licenses).', { free: github && ghFree ? 'dependency-review deny-licenses is GHAS-only on private repos; use a license CLI as commands.license.' : '' });
  add('2B.protection', '2B', 'Branch protection / rulesets + required reviewers + required checks', () => {
    const bp = X.facts.branchProtection, rc = X.facts.requiredChecks;
    const tag = (f) => `${f.source}${f.source === 'declared' ? ', not verified' : ''}`;
    if (P.protection === 'set' || bp.value === true) return rc.value === false ? part(`pull requests required (${tag(bp)}), but no required status checks`) : done(`${bp.note || 'protected'} (${tag(bp)})${rc.value === true ? '; required checks on' : ''}`);
    const watch = F.has(/workflows\/niyamsutra-main-watch\.ya?ml$/);
    if (P.protection === 'unavailable') return watch ? part('not available on this plan; detective workflow installed') : miss('not available on GitHub Free private repo');
    if (bp.value === false) return bp.source === 'declared' ? miss('you declared: no branch protection / rulesets') : miss(bp.note || 'available but not set');
    if (P.protection === 'available') return miss('available but not set');
    if (askable) return unknown('branch protection, rulesets and required reviews live on the platform. ' + ask('branchProtection'));
    return miss('no remote to protect yet');
  }, 'Enterprise/Team/GitLab: set a ruleset or branch protection (PR + review + required checks). Free private: node .niyamsutra/scripts/niyamsutra.mjs protect --apply (needs gh + admin) or the workarounds.', { w: W, free: FREE_PROT });
  add('2B.report', '2B', 'Fresh NiyamSutra report committed (required before push)', () => {
    const errs = verify();
    return !errs.length ? done('committed, fresh') : fs.existsSync(path.join(ASD, 'reports', 'niyamsutra-report.json')) ? part(errs[0]) : miss('no report: run the gate');
  }, 'node .niyamsutra/scripts/niyamsutra.mjs gate, then commit .niyamsutra/reports.');
  add('2B.gate', '2B', 'Gate ran recently without FAIL', () => {
    const g = readJson(ledger('last-gate'), null);
    if (!g) return miss('never run here');
    const age = (Date.now() - new Date(g.at)) / 864e5;
    const fails = g.results.filter((r) => r.status === 'fail').length;
    return fails ? part(`${fails} FAIL in last run`) : age > 7 ? part(`last run ${Math.round(age)} days ago`) : done('passed ' + g.at.slice(0, 10));
  }, 'Run the gate.');
  add('2B.cost', '2B', 'CI cost controls (concurrency + timeouts, Linux runners)', () => {
    if (!/github\/workflows/.test(F.ciFiles.join(' '))) return na('no GitHub workflows in this repository' + (X.facts.ci.value === true ? ' (CI is defined centrally)' : ''));
    const c = /^\s*concurrency:/m.test(F.ci), t = /timeout-minutes:/.test(F.ci), win = /runs-on:\s*(windows|macos)/i.test(F.ci);
    return c && t && !win ? done('ok') : c || t ? part(`concurrency ${c ? 'yes' : 'no'}, timeout ${t ? 'yes' : 'no'}${win ? ', uses windows/mac runners (2x/10x minutes)' : ''}`) : miss('none');
  }, 'Add `concurrency` (cancel-in-progress) and `timeout-minutes` to every workflow; prefer ubuntu runners.', { free: 'Private repos on GitHub Free get 2,000 min/month (Linux 1x, Windows 2x, macOS 10x). Cancel superseded runs, cap timeouts, run heavy jobs only on PRs, schedule weekly jobs (not daily), cache dependencies. Public repos: unlimited.' });
  add('2B.pr-size', '2B', 'PR size limit set (<= 500 lines)', () => (cfg.pr?.maxChangedLines <= 500 ? done(`${cfg.pr.maxChangedLines} lines / ${cfg.pr.maxFiles} files`) : part('limit above 500')), 'Lower pr.maxChangedLines.', { kit: true });

  add('1A.gitattributes', '1A', 'Line endings pinned (.gitattributes) so Windows clones do not drift', () => (/\.niyamsutra\/\*\*\s+text\s+eol=lf/.test(read(path.join(ROOT, '.gitattributes'))) ? done('present') : miss('missing')), 'Re-run the installer (adds the block) or add: .niyamsutra/** text eol=lf and .githooks/* text eol=lf', { kit: true });
  add('1A.agent-trailer', '1A', 'Agent authorship is disclosed automatically (prepare-commit-msg hook)', () => (F.has(/^\.githooks\/prepare-commit-msg$/) ? done('hook present') : miss('no prepare-commit-msg hook')), 'Re-run the installer; set NIYAMSUTRA_AI=1 in the terminal profile of AI tools that do not add a Co-Authored-By trailer.', { kit: true });
  add('2B.base-scripts', '2B', 'CI runs the BASE branch gate scripts on pull requests (a PR cannot weaken its own gate)', () => (/checkout origin\/\$\{\{ github\.base_ref/.test(F.ci) || /niyamsutra-base-scripts/.test(F.ci) ? done('configured') : F.ci ? miss('PR can edit the gate that judges it') : na('no CI in this repository' + (X.facts.ci.value === true ? ' (central CI: it must run the base-branch scripts too)' : ''))), 'Use the workflow template from .niyamsutra/ci/github-niyamsutra.yml (step "Use the base branch gate scripts").');
  // 2C
  const fnd = readLedger('review-findings');
  add('2C.ledger', '2C', 'AI review findings are recorded', () => (fnd.length ? done(`${fnd.length} findings tracked`) : part('ledger empty: no AI review recorded yet')), 'Run niyamsutra-review on the next PR; `review import` bot findings.');
  add('2C.open', '2C', 'No open findings', () => { const o = fnd.filter((f) => f.status === 'open').length; return o ? miss(o + ' open') : done('0 open'); }, 'Close each with review resolve | reject --reason | defer --ticket.', { w: W });
  add('2C.reasons', '2C', 'Every closed finding has its reason / ticket', () => {
    const closed = fnd.filter((f) => f.status !== 'open');
    if (!closed.length) return na('nothing closed yet');
    const bad = closed.filter((f) => (f.status === 'rejected' && !(f.reason || '').trim()) || (f.status === 'deferred' && !f.ticket));
    return bad.length ? miss(`${bad.length} closed without reason/ticket`) : done(`${closed.length} closed with evidence`);
  }, 'Fix the ledger entries (reason for rejected, ticket for deferred).');
  add('2C.ai-review', '2C', 'AI/automated PR review in place', () => (fnd.some((f) => /ai|bot|review/i.test(f.source)) || F.has(/(^|\/)(\.coderabbit\.ya?ml|\.github\/workflows\/.*review.*\.ya?ml)$/i) ? done('present') : miss('none')),
    'Run the niyamsutra-review skill (any tool) on every PR and record findings; optionally add a review bot.', { free: 'Copilot code review and most bots are paid for private repos. Free workaround: niyamsutra-review in your own AI tool, then `review import`.' });

  // 3A
  add('3A.roles', '3A', 'Artifacts produced by several agent roles', () => {
    const roles = new Set(F.arts.map((a) => a.fm.role).filter(Boolean));
    return roles.size >= 3 ? done([...roles].join(', ')) : roles.size ? part([...roles].join(', ')) : miss('none yet');
  }, 'Use niyamsutra-workflow on the next ticket: BA, Architect, Developer, QA each produce artifacts.');
  add('3A.approved', '3A', 'Artifacts approved by a named human', () => {
    if (!F.arts.length) return na('no artifacts');
    const n = F.arts.filter((a) => a.fm.status === 'approved' && a.fm.approved_by).length;
    return [lvl(n, F.arts.length, 0.9, 0.5), `${n}/${F.arts.length} approved`];
  }, 'approve artifact --file <f> --reviewer "Name" after reading it.', { w: W });
  add('3A.names', '3A', 'Approvers are real people (no AI names)', () => {
    const ap = readLedger('approvals');
    if (!ap.length) return na('no approvals yet');
    const bad = ap.filter((a) => isAiName(a.reviewer));
    return bad.length ? miss(bad.length + ' AI-like names') : done(`${ap.length} approvals`);
  }, 'Re-approve with real names.');

  // 3B
  const ai = commits(['-n', '200']).filter(isAi);
  add('3B.trailers', '3B', 'Agent-authored commits are disclosed (Co-Authored-By / AI-Assisted)', () => (ai.length ? done(`${ai.length} flagged in last 200`) : na('no agent commits seen (or tool adds no trailer: add AI-Assisted: yes)')), 'Make your AI tool add a Co-Authored-By trailer, or add `AI-Assisted: yes` yourself.');
  add('3B.approved', '3B', 'Agent code approved by a named human', () => {
    if (!ai.length) return na('no agent commits');
    const n = readLedger('approvals').filter((a) => a.kind === 'code' && a.status === 'approved').length;
    return n ? done(n + ' code approvals') : miss('agent commits but no code approval');
  }, 'approve code --reviewer "Name" on each branch.', { w: W });
  add('3B.platform-review', '3B', 'GitHub PR review is checked by CI (approval not only a file)', () => (/pull_request_review/.test(F.ci) && /GITHUB_TOKEN/.test(F.ci) ? done('CI re-runs on review and reads reviews') : X.facts.branchProtection.value === true ? done('the platform requires reviewed pull requests (' + X.facts.branchProtection.source + (X.facts.branchProtection.source === 'declared' ? ', not verified' : '') + ')') : F.ci ? part('workflow lacks pull_request_review trigger or GITHUB_TOKEN env') : askable ? unknown('no CI in this repository. ' + ask('branchProtection')) : miss('no CI')), 'Use the workflow template (.niyamsutra/ci/github-niyamsutra.yml).', { free: github && ghFree ? 'Free private repos cannot REQUIRE reviews, but this check turns red until an approving review exists.' : '' });
  add('3B.guard', '3B', 'Claude Code push/--no-verify guard installed', () => (/niyamsutra\.mjs/.test(read(path.join(ROOT, '.claude/settings.json'))) ? done('hook present') : (cfg.tools || []).includes('claude') ? miss('missing in .claude/settings.json') : na('claude not managed')), 'Re-run the installer (merges the hook into .claude/settings.json).');

  // 3C
  add('3C.tracking', '3C', 'Post-merge quality tracked (weekly job or logged events)', () => {
    const weekly = /quality scan/.test(F.ci);
    const ev = readLedger('quality-events').length;
    return weekly ? done('weekly job' + (ev ? ` + ${ev} events` : '')) : ev ? part('events logged, no weekly job') : miss('none');
  }, 'Keep the "3C quality report" job in the workflow; log escapes with `quality log`.');
  add('3C.rates', '3C', 'Agent change failure rates within limits', () => {
    const s = scan(180);
    if (!s.agentCommits) return na('no agent commits in 180 days');
    const bad = s.rows.filter((r) => r.status === 'warn');
    return bad.length ? part(bad.map((r) => `${r.label} ${r.per100}/100`).join('; ')) : done(`${s.agentCommits} agent commits, within limits`);
  }, 'Fix root causes of reverts/hotfixes; tighten review for agent code in the worst areas.');
  return out;
}

// metadata of every check (used by tools/build-scan-doc.mjs so the scan guide cannot go stale)
export function explain() {
  const F = { tracked: [], has: () => false, ciFiles: [], ci: '', impl: [], tests: [], arts: [] };
  const P = { host: 'none', plan: 'none', private: null, protection: 'unknown' };
  return checks(F, P, config()).map(({ id, area, title, fix, w }) => ({ id, area, title, fix, w }));
}

// ---------- tracking ----------
function track(items, prev, manual, now) {
  const next = {};
  for (const it of items) {
    const old = prev.items?.[it.id];
    const was = old?.state; // old is mutated below, keep the previous state
    const man = manual[it.id];
    let state = it.state, evidence = it.evidence;
    if (state === 'unknown' && was && was !== 'unknown') { state = was; evidence = `${evidence} | last known: ${was} (cannot be checked on this machine now)`; }
    if (man) { state = man.state; evidence = `manual (${man.by}, ${man.at.slice(0, 10)}): ${man.note || 'no note'} | auto: ${it.state}`; }
    const rec = old || { firstSeen: now, history: [] };
    const changed = !old || was !== state;
    if (changed) {
      rec.history = [...(rec.history || []), { at: now, from: was || null, to: state, evidence }].slice(-20);
      rec.updatedAt = now;
      if (state === 'done') { rec.completedAt = now; delete rec.regressedAt; }
      if (was === 'done' && state !== 'done') rec.regressedAt = now;
    } else if (evidence !== old.evidence) rec.evidenceChangedAt = now;
    Object.assign(rec, { state, evidence, lastChecked: now, manual: !!man });
    next[it.id] = rec;
    it.state = state; it.evidence = evidence;
    it.completedAt = rec.completedAt || ''; it.updatedAt = rec.updatedAt || ''; it.regressedAt = rec.regressedAt || '';
    it.badge = !was ? 'NEW' : changed ? (state === 'done' ? 'COMPLETED' : was === 'done' ? 'REGRESSED' : 'UPDATED') : state === 'done' ? 'DONE' : '';
    it.from = was || '';
  }
  return next;
}

// ---------- report ----------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function levelOf(items) {
  const pct = (l) => { const xs = items.filter((i) => i.level === l && i.state !== 'na' && i.state !== 'unknown'); const w = xs.reduce((s, i) => s + i.w, 0); return w ? xs.reduce((s, i) => s + i.w * PTS[i.state], 0) / w : 1; };
  const sc = { 1: pct(1), 2: pct(2), 3: pct(3) };
  let reached = 0;
  for (const l of [1, 2, 3]) { if (sc[l] >= ENFORCED) reached = l; else break; }
  return { sc, reached };
}


// ---------- per-tool commands (only the tools this team selected) ----------
const SH = 'node .niyamsutra/scripts/niyamsutra.mjs';
const toolHint = (d, text) => {
  const m = /niyamsutra-[a-z-]+/.exec(text || '');
  if (!m || !d.tools.length) return '';
  const sk = m[0];
  return '<br><span class="d">Run it in your tools: ' + d.tools.filter((t) => TOOL_CALLS[t]).map((t) => '<b>' + esc(TOOL_CALLS[t].label) + '</b> <code>' + esc(callFor(t, sk)) + '</code>').join(' &middot; ') + '</span>';
};
function toolCards(d) {
  const sel = d.tools.filter((t) => TOOL_CALLS[t]);
  const only = sel.length === 1 && sel[0] === 'agents'; // the default when no tool was chosen
  const pick = sel.length && !only ? sel : null;
  const list = pick || TOOL_ORDER;
  const skillRows = KEY_SKILLS.map(([sk, why]) => '<tr><td><code>' + sk + '</code><br><span class="d">' + esc(why) + '</span></td><td>' + list.map((t) => '<b>' + esc(TOOL_CALLS[t].label) + ':</b> <code>' + esc(callFor(t, sk)) + '</code>').join('<br>') + '</td></tr>').join('');
  const where = list.map((t) => '<tr><td><b>' + esc(TOOL_CALLS[t].label) + '</b></td><td><code>' + esc(TOOL_CALLS[t].files) + '</code></td><td>' + esc(TOOL_CALLS[t].tip) + '</td></tr>').join('');
  const tl = sel.length ? sel.join(',') : 'claude,cursor';
  const c = (x) => '<code>' + esc(x) + '</code>';
  return '<div class="card"><h2>Run the skills in ' + (pick ? 'YOUR tools (' + pick.map((t) => TOOL_CALLS[t].label).join(', ') + ')' : 'your tool') + '</h2>'
    + (pick ? '' : '<p class="d"><b>No tools chosen yet.</b> ' + (only ? 'Only the shared AGENTS.md is generated (enough if you use only Codex/Jules/Devin). ' : '') + 'Choose the IDEs/AI tools the team uses so only their files are made: ' + c(SH + ' setup --tools=' + tl + ' --prune') + '. Until then every tool is listed.</p>')
    + '<table>' + skillRows + '</table><h3 style="font-size:15px;margin:14px 0 4px">Where the files are</h3><table>' + where + '</table>'
    + '<p class="d">Every tool reads the same skill text (one source: <code>.niyamsutra/src</code>). If a command does not appear in your tool version, ask it to read <code>.niyamsutra/src/skills/&lt;name&gt;/SKILL.md</code> and follow it.</p></div>'
    + '<div class="card"><h2>Commands: install, scan, daily</h2><table>'
    + '<tr><td><b>Install in ONE project</b><br><span class="d">run from the kit folder</span></td><td>' + c('node install.mjs <project> --tools=' + tl) + '<br><span class="d">Windows: <code>install.cmd &lt;project&gt; --tools=' + tl + '</code> &middot; macOS/Linux: <code>./install.sh &lt;project&gt; --tools=' + tl + '</code></span></td></tr>'
    + '<tr><td><b>Install in MANY projects</b><br><span class="d">one folder that holds several projects</span></td><td>' + c('node install.mjs <folder> --all --tools=' + tl) + '<br><span class="d">finds each project (.git or package.json, pom.xml, go.mod ...), installs in each, prints one summary. Without <code>--tools</code> each project keeps the tools it already uses.</span></td></tr>'
    + '<tr><td><b>Scan ONE project</b><br><span class="d">no install needed</span></td><td>' + c('node scan.mjs <project>') + '<br><span class="d">or, after install: ' + c(SH + ' maturity') + ' (add <code>--no-gh</code> to skip GitHub calls)</span></td></tr>'
    + '<tr><td><b>Scan MANY projects</b></td><td>' + c('node scan.mjs <folder>') + '<br><span class="d">one report per project + <code>niyamsutra-all-projects.html</code>. Options: <code>--out &lt;dir&gt;</code> <code>--depth N</code> <code>--min-level N</code></span></td></tr>'
    + '<tr><td><b>First day</b></td><td>' + c(SH + ' setup') + ' &rarr; ' + c(SH + ' project-review') + ' &rarr; ' + c(SH + ' gen') + ' &rarr; ' + c(SH + ' doctor') + '</td></tr>'
    + '<tr><td><b>Every change</b></td><td>' + c(SH + ' gate') + ' before each push; ' + c(SH + ' report') + ' for the HTML report; ' + c('git config core.hooksPath .githooks') + ' once per clone</td></tr>'
    + '<tr><td><b>Change the tools later</b></td><td>' + c(SH + ' setup --tools=cursor,claude --prune') + ' (removes the files of the others, never files you edited)</td></tr>'
    + '</table><p class="d">Full list with when and who: <code>.niyamsutra/docs/complete-guide.html</code> (section 5).</p></div>';
}

function html(d) {
  const BC = { done: 'ok', partial: 'warn', missing: 'bad', na: 'na', unknown: 'unk' };
  const area = (a) => { const xs = d.items.filter((i) => i.area === a); return `<section class="card"><h2>${a} <small>${xs.filter((i) => i.state === 'done').length}/${xs.filter((i) => i.state !== 'na').length} done</small></h2><table>${xs.map((i) => `<tr class="${BC[i.state]}"><td class="s"><b class="b ${BC[i.state]}">${i.state.toUpperCase()}</b>${i.badge && i.badge !== 'DONE' ? `<br><b class="b ev ${i.badge}">${i.badge}</b>` : ''}</td><td><b>${esc(i.title)}</b><div class="d">${esc(i.evidence)}${i.details ? `<ul class="det">${i.details.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${i.completedAt ? ` · completed ${i.completedAt.slice(0, 10)}` : ''}${i.updatedAt && i.badge !== 'DONE' ? ` · updated ${i.updatedAt.slice(0, 10)} (${i.from || 'new'} → ${i.state})` : ''}</div>${i.state !== 'done' && i.state !== 'na' ? `<div class="fix"><b>Next:</b> ${esc(i.fix)}</div>` : ''}${i.free && i.state !== 'done' ? `<div class="free"><b>GitHub Free / workaround:</b> ${esc(i.free)}</div>` : ''}</td></tr>`).join('')}</table></section>`; };
  const top = d.next.map((i, n) => `<li><b>${n + 1}. [${i.area}] ${esc(i.title)}</b> <span class="d">(${i.state})</span><br>${esc(i.fix)}${toolHint(d, i.fix)}${i.free ? `<br><i>${esc(i.free)}</i>` : ''}</li>`).join('');
  const ch = (k, t) => (d.changes[k].length ? `<p><b>${t}:</b> ${d.changes[k].map((i) => `${i.id}`).join(', ')}</p>` : '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiyamSutra Maturity - ${esc(d.project)}</title><style>
:root{--bg:#f6f7f9;--fg:#15171a;--card:#fff;--mut:#5b6470;--line:#e3e6ea;--ok:#0a7d3b;--warn:#a15c00;--bad:#c4261d;--na:#6b7280;--acc:#2457d6;--code:#eef1f5}
@media(prefers-color-scheme:dark){:root{--bg:#0f1115;--fg:#e8eaed;--card:#171a20;--mut:#9aa3af;--line:#262b33;--ok:#3ddc84;--warn:#f5b041;--bad:#ff6b61;--na:#9aa3af;--acc:#7da2ff;--code:#1f242c}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,Segoe UI,sans-serif}main{max-width:1050px;margin:0 auto;padding:24px 16px 60px}h1{margin:0}.sub,.d{color:var(--mut);font-size:13.5px}
.big{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0}.kpi{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 18px;min-width:150px}.kpi b{font-size:26px;display:block}
.bar{height:8px;background:var(--line);border-radius:6px;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:var(--acc)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:14px 0}.card h2{font-size:17px;margin:0 0 8px}small{color:var(--mut);font-weight:400}
table{width:100%;border-collapse:collapse}td{padding:8px;border-top:1px solid var(--line);vertical-align:top}td.s{width:96px}
.b{display:inline-block;font:700 11px/1 ui-monospace,monospace;padding:4px 6px;border-radius:5px;color:#fff;background:var(--na)}.b.ok{background:var(--ok)}.b.warn{background:var(--warn)}.b.bad{background:var(--bad)}
.b.ev{background:var(--acc)}.b.COMPLETED{background:var(--ok)}.b.REGRESSED{background:var(--bad)}@media(prefers-color-scheme:dark){.b{color:#0f1115}}
.b.unk{background:#6d4fc2}tr.unk td{background:rgba(109,79,194,.06)}.det{margin:4px 0 4px 16px;padding:0;font:12.5px/1.45 ui-monospace,monospace;color:var(--mut)}.fix{margin-top:4px}.free{margin-top:4px;background:var(--code);border-left:4px solid var(--warn);padding:6px 10px;border-radius:6px;font-size:13.5px}
ol li{margin:8px 0}.plat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 16px}</style></head><body><main>
<h1>NiyamSutra maturity report - ${esc(d.project)}</h1><p class="sub">Scanned ${esc(d.at)} · branch ${esc(d.branch)} · re-scan: <code>node .niyamsutra/scripts/niyamsutra.mjs maturity</code></p>
<div class="big"><div class="kpi"><b>Level ${d.reached}</b>of 3 reached (needs ${Math.round(ENFORCED * 100)}% per level)</div>${[1, 2, 3].map((l) => `<div class="kpi"><b>${Math.round(d.sc[l] * 100)}%</b>Level ${l} ${['Standardise', 'Enforce', 'Agent-led + HITL'][l - 1]}<div class="bar"><i style="width:${Math.round(d.sc[l] * 100)}%"></i></div></div>`).join('')}</div>
${d.installed ? '' : '<div class="plat" style="border-left:5px solid var(--bad);margin-bottom:10px"><b>Kit not installed in this project.</b> This is a read-only scan of the code. The red items under 1A-1C will turn green after install: <code>install.cmd &lt;project&gt;</code> or <code>./install.sh &lt;project&gt;</code> from the kit folder, or copy <code>ready/all-in-one/</code>.</div>'}<div class="plat"><b>Platform:</b> ${esc(d.platform.kind)} / ${esc(d.platform.planLabel || d.platform.plan)} · CI: ${esc(d.platform.ci || 'not stated')} · read with CLI: ${esc(d.platform.cli.used || 'no')}${d.platform.cli.note ? ' (' + esc(d.platform.cli.note) + ')' : ''} · ${d.platform.declared ? 'answers saved' : '<b>answers NOT saved</b> - run <code>node .niyamsutra/scripts/niyamsutra.mjs setup</code>'}${d.platform.plan === 'github-free-private' ? ' - <b>GitHub Free private repo detected:</b> branch protection, required reviewers, CodeQL, secret scanning and dependency-review are not available. Workarounds are shown on each item.' : d.platform.plan === 'github-unknown' || d.platform.plan === 'github' ? ' - plan unknown: install and log in to the GitHub CLI (<code>gh auth login</code>) so the scan can detect it; Free-plan workarounds are listed per item anyway.' : ''}</div>
${d.questions.length ? `<div class="card" style="border-left:5px solid #6d4fc2"><h2>Questions for you (${d.questions.length}) <small>UNKNOWN is not MISSING: the repository alone cannot answer these</small></h2><ol>${d.questions.map((i) => `<li><b>[${i.area}] ${esc(i.title)}</b><br><span class="d">${esc(i.evidence)}</span></li>`).join('')}</ol></div>` : ''}
<div class="card"><h2>What changed since the last scan</h2>${ch('completed', 'Completed')}${ch('regressed', 'Regressed')}${ch('updated', 'Updated')}${ch('added', 'New checks')}${Object.values(d.changes).every((x) => !x.length) ? '<p class="d">Nothing changed.</p>' : ''}</div>
<div class="card"><h2>Do next (highest value first)</h2><ol>${top || '<li>Nothing left. Keep the gate green.</li>'}</ol></div>
${toolCards(d)}
${['1A', '1B', '1C', '2A', '2B', '2C', '3A', '3B', '3C'].map(area).join('')}
<p class="d">DONE = proven by the scan (or enforced by the platform: detected, or declared by you and marked not verified). PARTIAL = started. MISSING = not found. UNKNOWN = cannot be seen from the repository: answer with setup (not counted in the score). N/A = not applicable yet. What each check looks at: .niyamsutra/docs/scan-guide.html. Mark things the scan cannot see: <code>maturity mark &lt;id&gt; done --note "why"</code>. Completed dates are kept in .niyamsutra/reports/maturity-state.json.</p></main></body></html>`;
}

export async function run(a) {
  const cfg = config();
  const now = new Date().toISOString();
  const prev = readJson(STATE_F, { items: {}, manual: {} });
  if (a._[0] === 'mark' || a._[0] === 'unmark') humanOnly('maturity ' + a._[0]);
  if (a._[0] === 'mark') {
    const [, id, state] = a._;
    if (!id || (!PTS.hasOwnProperty(state) && state !== 'na')) die('usage: maturity mark <id> done|partial|missing|na --note "why" (HUMAN-ONLY)');
    if (String(a.note || '').trim().length < 10) die('a manual mark needs --note with the evidence (at least 10 characters), for example the setting name or a link');
    prev.manual = { ...prev.manual, [id]: { state, note: a.note || '', by: me(), at: now } };
    writeJson(STATE_F, prev);
    console.log(`marked ${id} = ${state} (manual). Re-run: maturity`);
    return;
  }
  if (a._[0] === 'unmark') { delete prev.manual[a._[1]]; writeJson(STATE_F, prev); console.log('unmarked ' + a._[1]); return; }

  const F = facts();
  const P = platform(!!a['no-gh']);
  if (cfg.platform?.kind) P.host = cfg.platform.kind;
  const items = checks(F, P, cfg).map((c) => { let r; try { r = c.run(); } catch (e) { r = ['missing', 'check failed: ' + e.message]; } return Array.isArray(r) ? { ...c, state: r[0], evidence: r[1] } : { ...c, state: r.state, evidence: r.evidence, details: r.details }; });
  const stateItems = track(items, prev, prev.manual || {}, now);
  const { sc, reached } = levelOf(items);
  const changes = {
    completed: items.filter((i) => i.badge === 'COMPLETED'), regressed: items.filter((i) => i.badge === 'REGRESSED'),
    updated: items.filter((i) => i.badge === 'UPDATED'), added: items.filter((i) => i.badge === 'NEW' && Object.keys(prev.items).length),
  };
  const questions = items.filter((i) => i.state === 'unknown');
  const next = items.filter((i) => i.state === 'missing' || i.state === 'partial').sort((x, y) => x.level - y.level || y.w - x.w || (x.state === 'missing' ? -1 : 1)).slice(0, 10);
  const d = { tools: (cfg.tools || []).filter((t) => ALL_TOOLS.includes(t)), at: now.slice(0, 16).replace('T', ' ') + 'Z', project: cfg.project?.name || path.basename(ROOT), branch: git(['rev-parse', '--abbrev-ref', 'HEAD']), platform: { host: P.host, url: P.url, private: P.private, protection: P.protection, plan: P.plan, kind: P.probe?.kindLabel || P.host, planLabel: P.probe?.planLabel || '', ci: cfg.platform?.ciLocation || '', cli: P.probe?.cli || {}, declared: !!P.probe?.configured, facts: P.probe?.facts || {} }, questions: questions.map(({ run, ...x }) => x), installed: fs.existsSync(SRC), sc, reached, items: items.map(({ run, ...x }) => x), next: next.map(({ run, ...x }) => x), changes: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.map(({ run, ...x }) => x)])) };
  write(path.join(OUT, 'niyamsutra-maturity.html'), html(d));
  writeJson(path.join(OUT, 'niyamsutra-maturity.json'), d);
  writeJson(STATE_F, { items: stateItems, manual: prev.manual || {}, lastScan: now });

  console.log(`NiyamSutra maturity: Level ${reached} reached | L1 ${Math.round(sc[1] * 100)}%  L2 ${Math.round(sc[2] * 100)}%  L3 ${Math.round(sc[3] * 100)}%${questions.length ? ` (scores exclude ${questions.length} UNKNOWN)` : ''} | platform ${P.probe?.kindLabel || P.plan} ${P.probe?.planLabel || ''}`);
  for (const k of ['completed', 'regressed', 'updated']) if (changes[k].length) console.log(`  ${k.toUpperCase()}: ${changes[k].map((i) => i.id).join(', ')}`);
  if (!d.installed) console.log('NOTE: kit not installed in this project. Install it (install.cmd / install.sh / ready/) to fix the 1A-1C items.');
  if (questions.length) console.log(`UNKNOWN (${questions.length}, not counted): ` + questions.map((i) => i.id).join(', ') + '\n  -> answer with: node .niyamsutra/scripts/niyamsutra.mjs setup');
  console.log('Do next:\n' + next.slice(0, 8).map((i, n) => `  ${n + 1}. [${i.area}] ${i.title} (${i.state}) -> ${i.fix}`).join('\n'));
  { const m = next.map((i) => /niyamsutra-[a-z-]+/.exec(i.fix || '')).find(Boolean); if (m && d.tools.length) console.log(`Run "${m[0]}" in your tools: ` + d.tools.filter((t) => TOOL_CALLS[t]).map((t) => `${TOOL_CALLS[t].label} ${callFor(t, m[0])}`).join(' | ')); else if (!d.tools.length || (d.tools.length === 1 && d.tools[0] === 'agents')) console.log('Tools not chosen: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor --prune (then the report shows the exact commands for your tools)'); }
  console.log('Report: ' + path.join(OUT, 'niyamsutra-maturity.html'));
  if (a['min-level']) {
    const unk = items.filter((i) => i.state === 'unknown' && i.level <= +a['min-level']);
    if (reached < +a['min-level']) { console.log(`Below required level ${a['min-level']}`); process.exitCode = 1; }
    else if (unk.length) { console.log(`Level ${reached} reached, but ${unk.length} check(s) at level <= ${a['min-level']} are UNKNOWN (${unk.map((i) => i.id).join(', ')}): answer them with setup, they are not counted in the score`); process.exitCode = 1; }
  }
}
