// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The local CI gate (2A, 2B plus the 1A/1C/2C/3A/3B checks). CI runs the exact same file.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, config, effective, git, gitOk, commits, isAi, AI_RE, AGENT_ENV, readJson, writeJson, readLedger, ledger, currentBranch, ticketOf, read, die, ciText } from './lib.mjs';
import { RULES } from './secret-rules.mjs';
import { testProblem, hasOnly, TOOL_CONFIG, unsafeIn, ALLOW_RISK } from './checks.mjs';
import { lintArtifacts } from './artifact.mjs';
import { openFindings, openElsewhere } from './review.mjs';
import { drift, generate } from './gen.mjs';
import { writeReport, verify } from './report.mjs';
import { run as docsRun } from './docs.mjs';
import { netFetch } from './net.mjs';
import { tag, gateEntry, helpLine } from './messages.mjs';

export const CODE_EXT = '\\.(js|jsx|ts|tsx|mjs|cjs|py|java|kt|kts|cs|go|rb|php|rs|swift|scala|vue|svelte|dart|c|cc|cpp|h|hpp|sql|ex|exs|lua|r|pl|groovy|m|mm|zig|clj|erl|hs|ml|fs|vb)$';
export const TEST_RE = '(^|/)(tests?|__tests__|spec|specs|e2e|cypress|playwright|androidTest|UITests?)/|\\.(test|spec)\\.[a-z]+$|_(test|spec)\\.[a-z]+$|(^|/)test_[^/]+\\.[a-z]+$|(Tests?|Spec)\\.(java|kt|cs|swift|php|scala|groovy)$';
const DOC_RE = /\.(md|mdx|rst|adoc)$|(^|\/)(docs?|documentation)\/|openapi|swagger|changelog/i;
const GEN_DOC = /^(\.|CLAUDE\.md|AGENTS\.md|GEMINI\.md|CONVENTIONS\.md)/;
// the kit's own files contain pattern examples: exempt exactly the files the installer wrote (not the whole folders)
const kitFiles = (sc) => {
  let m = null;
  if (sc && sc.range && sc.base) { try { m = JSON.parse(git(['show', `${sc.base}:./.niyamsutra/.kit-manifest.json`])); } catch { /* the base has none (first install) */ } }
  if (!m) m = readJson(path.join(ASD, '.kit-manifest.json'), { files: {} });
  return new Set(Object.keys(m.files || {}).filter((k) => /^(scripts|docs|ci|githooks)\//.test(k)).map((k) => '.niyamsutra/' + k));
};
const revertOk = (body) => { const m = String(body).match(/This reverts commit ([0-9a-f]{7,40})/); return !!m && gitOk(['cat-file', '-e', m[1] + '^{commit}']); };
const stripMap = (s) => String(s).replace(/<!-- NiyamSutra:MAP:BEGIN[\s\S]*?<!-- NiyamSutra:MAP:END -->/g, '').replace(/\r\n/g, '\n').trim();
const CONTROL_FILES = /^\.niyamsutra\/(scripts\/|niyamsutra\.config\.json|\.kit-manifest\.json)|^\.github\/(workflows\/|CODEOWNERS$)|^\.githooks\//;
const ENV_FILE = /(^|\/)\.env(\.[\w.-]+)?$/;
const ENV_OK = /\.(example|sample|template|dist)$/;
// [name, regex, validator, rule]: rules live in secret-rules.mjs
export const SECRETS = RULES.map((r) => [r.name, r.regex, r.ok, r]);
// your own rules: config secrets.rules [{ "id", "name", "regex", "rotate" }]. They only add detection.
let ownRules = [];
try { ownRules = config().secrets?.rules || []; } catch { /* a broken config is reported by the command that reads it */ }
for (const c of ownRules) { try { const r = { id: String(c.id), name: String(c.name || c.id), provider: 'Custom', severity: 'high', regex: new RegExp(c.regex), rotate: c.rotate || '' }; SECRETS.push([r.name, r.regex, undefined, r]); } catch { console.error(`NiyamSutra: config secrets.rules "${c.id}" is not a valid rule`); } }
// what a change to the config turned off or loosened
export function weakened(was, now) {
  const get = (o, k) => k.split('.').reduce((v, p) => v?.[p], o);
  const out = [];
  for (const k of ['guard.careful', 'hitl.blockOnUnapprovedArtifacts', 'hitl.requireTerminal', 'hitl.independentReviewer', 'strict', 'artifacts.required', 'docs.enforce', 'redact.enabled', 'redact.block']) if (get(was, k) === true && get(now, k) !== true) out.push(`${k} turned off`);
  for (const k of ['allowNoTests', 'ledgers.allowRewrite', 'coverage.trustCommand']) if (get(was, k) !== true && get(now, k) === true) out.push(`${k} turned on`);
  if ((get(now, 'coverage.threshold') ?? 0) < (get(was, 'coverage.threshold') ?? 0)) out.push('coverage.threshold lowered');
  for (const [k, v] of Object.entries(was.commands || {})) if (v && now.commands?.[k] !== v) out.push(`commands.${k} changed`);
  for (const k of ['hitl.approvalScope', 'hitl.requirePlatformReview', 'hitl.reviewers', 'hitl.controlApprovers', 'guard.rules', 'branches.protected']) if (get(was, k) !== undefined && JSON.stringify(get(was, k)) !== JSON.stringify(get(now, k))) out.push(`${k} changed`);
  for (const k of ['tests.exempt', 'redact.ignore']) if ((get(now, k) || []).some((x) => !(get(was, k) || []).includes(x))) out.push(`${k} widened`);
  return out;
}
export function headConfig() {
  try { return JSON.parse(git(['show', 'HEAD:./.niyamsutra/niyamsutra.config.json'])); } catch { return readJson(path.join(ASD, 'niyamsutra.config.json'), {}); }
}
export const configHash = (c) => createHash('sha256').update(JSON.stringify(c)).digest('hex').slice(0, 16);

const KEYS = [
  ['build', 'Build / compile'], ['test', 'Automated tests'], ['coverage', 'Coverage threshold'], ['lint', 'Lint'],
  ['format', 'Formatting'], ['static', 'Static analysis'], ['deps', 'Dependency & vulnerability scan'],
  ['sast', 'SAST security scan'], ['license', 'License compliance'],
];
const rx = (a) => (a || []).map((s) => new RegExp(s));

function baseRef(cfg) {
  const e = process.env;
  const ci = e.GITHUB_BASE_REF ? 'origin/' + e.GITHUB_BASE_REF
    : e.CI_MERGE_REQUEST_TARGET_BRANCH_NAME ? 'origin/' + e.CI_MERGE_REQUEST_TARGET_BRANCH_NAME
    : e.SYSTEM_PULLREQUEST_TARGETBRANCH ? 'origin/' + e.SYSTEM_PULLREQUEST_TARGETBRANCH.replace('refs/heads/', '') : '';
  for (const r of [e.NIYAMSUTRA_BASE, ci, cfg.pr?.base, 'origin/main', 'origin/master', 'origin/develop', 'main', 'master', 'develop']) {
    if (r && gitOk(['rev-parse', '--verify', '--quiet', r])) return r;
  }
  return '';
}
function pushScope(head) { // CI push event: the commits that arrived with it
  const e = process.env;
  let before = e.CI_COMMIT_BEFORE_SHA || '';
  try { before = JSON.parse(read(e.GITHUB_EVENT_PATH || '')).before || before; } catch { /* not GitHub */ }
  if (before && !/^0+$/.test(before) && before !== head && gitOk(['cat-file', '-e', before + '^{commit}'])) return { spec: [`${before}..HEAD`], range: `${before}..HEAD`, label: `push ${before.slice(0, 7)}..HEAD`, base: before, push: true };
  const parent = git(['rev-parse', '--verify', '--quiet', 'HEAD~1']);
  if (parent) return { spec: [`${parent}..HEAD`], range: `${parent}..HEAD`, label: 'last commit (push to the base branch)', base: parent, push: true };
  return { spec: ['HEAD'], range: null, label: 'root commit', base: '', root: true, push: true };
}
function scope(staged, cfg) {
  if (staged) return { spec: ['--cached'], range: null, label: 'staged changes', base: '' };
  const head = git(['rev-parse', 'HEAD']);
  const isPush = process.env.GITHUB_EVENT_NAME === 'push' || process.env.CI_PIPELINE_SOURCE === 'push';
  if (isPush) return pushScope(head); // develop / release branches too: only what was pushed, not the whole delta to main
  const base = baseRef(cfg);
  const mb = base && git(['merge-base', base, 'HEAD']);
  if (mb && mb !== head) return { spec: [`${mb}..HEAD`], range: `${mb}..HEAD`, label: `${base}...HEAD`, base };
  if (mb && mb === head && (process.env.CI || process.env.NIYAMSUTRA_PUSH_SCOPE)) return pushScope(head); // CI build of the base branch itself
  return { spec: ['HEAD'], range: null, label: 'working tree vs HEAD', base };
}
const numstat = (spec) => git(['diff', '--numstat', '--no-renames', '--relative', ...spec]).split('\n').filter(Boolean).map((l) => {
  const [a, d, ...f] = l.split('\t');
  const bin = a === '-';
  return { file: f.join('\t'), add: bin ? 10 : +a || 0, del: bin ? 10 : +d || 0 }; // a binary file counts as 20 lines
});
const nameStatus = (spec) => git(['diff', '--name-status', '--no-renames', '--relative', ...spec]).split('\n').filter(Boolean).map((l) => { const [s, ...f] = l.split('\t'); return { status: s[0], file: f.join('\t') }; });
function parseAdded(text) {
  let f = '', n = 0;
  const res = [];
  for (const l of text.split('\n')) {
    if (l.startsWith('+++ ')) f = l.slice(6).replace(/\t.*$/, '');
    else if (l.startsWith('@@')) n = +(l.match(/\+(\d+)/) || [0, 0])[1];
    else if (l.startsWith('+') && !l.startsWith('+++')) res.push({ file: f, line: n++, text: l.slice(1) });
  }
  return res;
}
const addedLines = (spec) => parseAdded(git(['diff', '-U0', '--no-renames', '--relative', ...spec]));
// every commit separately: a secret added and removed again inside the PR still leaked
const addedLinesPerCommit = (range) => git(['log', '-p', '-U0', '--no-renames', '--relative', '--no-merges', '--format=%x1e%H', range]).split('\x1e').slice(1).flatMap((c) => parseAdded(c.slice(c.indexOf('\n') + 1)));

// CODEOWNERS entries that cover the controls (`*`, .niyamsutra, .github): users we can resolve, and whether team owners exist
function codeOwners() {
  const txt = read(path.join(ROOT, '.github', 'CODEOWNERS')) || read(path.join(ROOT, 'CODEOWNERS'));
  const users = new Set();
  let team = false;
  for (const l of txt.split('\n')) {
    const s = l.trim();
    if (!s || s.startsWith('#')) continue;
    const [pat, ...own] = s.split(/\s+/);
    if (!(pat === '*' || /^\/?\.niyamsutra/.test(pat) || /^\/?\.github/.test(pat))) continue;
    for (const o of own) { if (!o.startsWith('@')) continue; if (o.includes('/')) team = true; else users.add(o.slice(1).toLowerCase()); }
  }
  return { users, team };
}

const onPath = (t) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [t], { stdio: 'ignore' }).status === 0;
function missingTool(cmd, text, status) {
  if (status === 127 || status === 9009) return true;
  // other shells print "'x' is not recognized" / "x: command not found" with exit 1: only trust it when it names a token of OUR command
  const toks = cmd.split(/&&|;|\|\|/).map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
  return toks.some((t) => new RegExp(`'?${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'? is not recognized as an internal or external command|${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: (command )?not found`, 'i').test(text) && !onPath(t));
}
function runCmd(cmd, thr) {
  const c = process.platform === 'win32' ? cmd.replace(/(^|&& |; )\.\//g, '$1.\\') : cmd; // ./gradlew works everywhere
  const start = Date.now();
  const r = spawnSync(c, { cwd: ROOT, shell: true, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, NIYAMSUTRA_COVERAGE_THRESHOLD: String(thr) } });
  const text = (r.stdout || '') + (r.stderr || '');
  return { ok: r.status === 0 && !r.error, missing: !!r.error || (r.status !== 0 && missingTool(cmd, text, r.status)), tail: text.trim().split('\n').slice(-6).join('\n') || String(r.error || ''), start };
}

// coverage % from reports written AFTER the command started (a stale file from an old run is never trusted).
// The whole tree is searched (monorepos: web/coverage/lcov.info ...); with several fresh reports the LOWEST value counts.
const COV_NAMES = /^(coverage-summary\.json|lcov\.info|cobertura-coverage\.xml|coverage\.xml|coverage\.cobertura\.xml|jacoco\.xml|jacocoTestReport\.xml|c\.out|coverage\.out)$/;
const COV_SKIP = /^(node_modules|\.git|\.venv|venv|vendor|Pods)$/;
function findCoverageFiles(dir = ROOT, depth = 7, out = []) {
  if (depth < 0) return out;
  let es;
  try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of es) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!COV_SKIP.test(e.name)) findCoverageFiles(p, depth - 1, out); } else if (COV_NAMES.test(e.name)) out.push(p);
  }
  return out;
}
function coveragePct(since) {
  const vals = [];
  for (const f of findCoverageFiles()) {
    let fresh = false;
    try { fresh = fs.statSync(f).mtimeMs >= since - 2000; } catch { /* gone */ }
    if (!fresh) continue;
    const name = path.basename(f), txt = read(f);
    let pct = null;
    if (name === 'coverage-summary.json') { const j = readJson(f, null); if (j?.total?.lines?.pct != null) pct = +j.total.lines.pct; }
    else if (name === 'lcov.info') { let lf = 0, lh = 0; for (const l of txt.split(/\r?\n/)) { if (l.startsWith('LF:')) lf += +l.slice(3); else if (l.startsWith('LH:')) lh += +l.slice(3); } if (lf) pct = (lh / lf) * 100; }
    else if (/\.xml$/.test(name) && /line-rate=/.test(txt)) { const m = txt.match(/line-rate="([0-9.]+)"/); if (m) pct = +m[1] * 100; }
    else if (/jacoco/i.test(name)) { const all = [...txt.matchAll(/<counter type="LINE" missed="(\d+)" covered="(\d+)"\/>/g)]; if (all.length) { const [, m, c] = all[all.length - 1]; if (+m + +c) pct = (+c / (+m + +c)) * 100; } }
    else if (/\.out$/.test(name)) { let tot = 0, hit = 0; for (const l of txt.split(/\r?\n/).slice(1)) { const m = l.match(/ (\d+) (\d+)$/); if (m) { tot += +m[1]; if (+m[2] > 0) hit += +m[1]; } } if (tot) pct = (hit / tot) * 100; }
    if (pct != null) vals.push(pct);
  }
  return vals.length ? Math.min(...vals) : null;
}

// GitHub PR review = the system of record for "a named human approved" (runs only inside GitHub Actions on a PR)
async function prReview() {
  const e = process.env;
  if (e.GITHUB_EVENT_NAME !== 'pull_request' && e.GITHUB_EVENT_NAME !== 'pull_request_review') return null;
  if (!e.GITHUB_EVENT_PATH || !e.GITHUB_TOKEN || !e.GITHUB_REPOSITORY) return null;
  let ev;
  try { ev = JSON.parse(fs.readFileSync(e.GITHUB_EVENT_PATH, 'utf8')); } catch { return null; }
  const pr = ev.pull_request;
  if (!pr) return null;
  const r = await netFetch(`${e.GITHUB_API_URL || 'https://api.github.com'}/repos/${e.GITHUB_REPOSITORY}/pulls/${pr.number}/reviews?per_page=100`, { headers: { Authorization: `Bearer ${e.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } }, { kind: 'gate-review', why: 'who approved this pull request' });
  if (!r.ok) return { error: 'GitHub API ' + r.status };
  const latest = {};
  for (const v of await r.json()) if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(v.state)) latest[v.user?.login] = v;
  const approvers = Object.values(latest).filter((v) => v.state === 'APPROVED' && v.user?.login !== pr.user?.login && v.commit_id === pr.head.sha).map((v) => v.user.login);
  const blockers = Object.values(latest).filter((v) => v.state === 'CHANGES_REQUESTED').map((v) => v.user.login);
  return { approvers, blockers };
}

export async function run(a) {
  const cfg = config();
  const fast = !!(a.fast || a.staged);
  const ci = !!(a.ci || process.env.CI);
  for (const [p, v] of [['branches.pattern', cfg.branches?.pattern], ['commits.pattern', cfg.commits?.pattern], ['pr.maxChangedLines', cfg.pr?.maxChangedLines], ['pr.maxFiles', cfg.pr?.maxFiles]]) if (v === undefined) die(`.niyamsutra/niyamsutra.config.json is missing "${p}" - restore it from git or re-run the installer`);
  const strict = !!(a.strict || cfg.strict);
  const E = effective({ ...cfg, strict }); // strict turns EVERY control on
  const sc = scope(!!a.staged, cfg);
  const files = numstat(sc.spec);
  const branch = currentBranch();
  const res = [];
  let ctlFiles = [];
  const add = (id, area, name, status, detail = '') => res.push({ id, area, name, status, detail });
  console.log(`NiyamSutra gate | branch: ${branch || '(none)'} | scope: ${sc.label} | files: ${files.length}${fast ? ' | fast' : ''}`);

  // evidence files must parse: a corrupt ledger must STOP the gate, never read as "empty"
  let ledgersOk = true;
  for (const n of ['review-findings', 'approvals', 'quality-events']) {
    try { readLedger(n); } catch (e) { ledgersOk = false; add('ledger:' + n, '2C', `Ledger ${n}.json readable`, 'fail', e.message); }
  }

  // scope must be real in CI: a missing base or a shallow clone means nothing would be checked
  const shallow = git(['rev-parse', '--is-shallow-repository']) === 'true';
  if (!a.staged && !sc.range && !sc.root) add('scope', '2B', 'Diff against a base branch', ci ? 'fail' : 'warn', `no base branch found (looked for origin/main, origin/master, origin/develop, main, master, develop; NIYAMSUTRA_BASE overrides) - size, commit, secret, test and approval checks only saw the working tree${ci ? '. In CI fetch the base (fetch-depth: 0).' : ''}`);
  else if (!a.staged && shallow) add('scope', '2B', 'Full git history available', ci ? 'fail' : 'warn', 'shallow clone: history checks are incomplete (use fetch-depth: 0)');

  // 1A conventions: branch + commit naming + generated files in sync
  const prot = cfg.branches?.protected || [];
  const isBot = rx(cfg.branches?.exempt).some((r) => r.test(branch));
  const okBranch = new RegExp(cfg.branches.pattern).test(branch);
  if (!branch || branch === 'HEAD' || prot.includes(branch)) add('branch', '1A', 'Branch naming', 'skip', 'protected or detached');
  else if (isBot) add('branch', '1A', 'Branch naming', 'skip', 'bot branch (branches.exempt)');
  else add('branch', '1A', 'Branch naming', okBranch ? 'pass' : 'fail', okBranch ? 'ok' : `"${branch}" must match ${cfg.branches.pattern}`);

  const cl = sc.range ? commits([sc.range]) : [];
  if (sc.range) {
    const re = new RegExp(cfg.commits.pattern);
    const exempt = (c) => (c.parents.length > 1 && /^Merge /.test(c.subject)) || (/^Revert "/.test(c.subject) && revertOk(c.body)); // real merges / git reverts only
    const bad = cl.filter((c) => !exempt(c) && !re.test(c.subject));
    add('commits', '1A', 'Commit message convention', bad.length ? 'fail' : 'pass', bad.length ? bad.map((c) => `${c.sha.slice(0, 7)} "${c.subject}"`).join('; ') + ` must match ${cfg.commits.pattern}` : `${cl.length} commit(s) ok`);
  }
  const GEN = new Set(generate(cfg, true));
  if (!a.staged) {
    const d = process.env.NIYAMSUTRA_BASE_SCRIPTS ? null : drift(cfg);
    if (d === null) add('gen-drift', '1A', 'Rule/skill files in sync for the tools you use', 'skip', 'checked by the earlier `gen --check` step with the PR\'s own generator (the base scripts cannot judge a kit upgrade)');
    else add('gen-drift', '1A', 'Rule/skill files in sync for the tools you use', d.length ? 'fail' : 'pass', d.length ? `${d.length} out of date (e.g. ${d[0]}). Run: node .niyamsutra/scripts/niyamsutra.mjs gen` : 'in sync');
    if (sc.range) {
      const rewritten = git(['diff', '--name-status', '--no-renames', '--relative', '--diff-filter=DM', ...sc.spec, '--', '.niyamsutra/data/events', '.niyamsutra/data/review-findings.json', '.niyamsutra/data/approvals.json', '.niyamsutra/data/quality-events.json', '.niyamsutra/data/feedback.json']).split('\n').filter(Boolean);
      add('ledger-tamper', '2C', 'Evidence ledgers only grow (nothing deleted or edited)', !rewritten.length ? 'pass' : (ci || strict) && !cfg.ledgers?.allowRewrite ? 'fail' : 'warn', rewritten.length ? `${rewritten.length} ledger file(s) deleted or modified in this branch (${rewritten.slice(0, 3).join(', ')}). Ledgers are append-only: add a new event instead (e.g. reopen/close a finding). Fixing a corrupt file? set ledgers.allowRewrite:true in the BASE branch first.` : 'append-only');
    }
    // weakening a control needs a person's recorded approval, so a shell trick the hooks missed is still caught here
    if (sc.range) {
      let was = null;
      try { was = JSON.parse(git(['show', `${sc.base}:./.niyamsutra/niyamsutra.config.json`])); } catch { /* first install */ }
      if (was) {
        const now = headConfig();
        const weak = weakened(was, now);
        const okd = weak.length && readLedger('approvals').some((r) => r.kind === 'controls' && r.status === 'approved' && r.ref === configHash(now));
        add('controls-weakened', '1A', 'No control was weakened without approval', !weak.length || okd ? 'pass' : ci || strict ? 'fail' : 'warn',
          !weak.length ? 'no control was weakened' : okd ? `weakened with approval: ${weak.join(', ')}` : `weakened without approval: ${weak.join(', ')}. A person reviews it and runs: node .niyamsutra/scripts/niyamsutra.mjs approve controls`);
      }
    }
    // the controls themselves changed in this branch: whoever reviews must know
    const ctl = files.filter((f) => CONTROL_FILES.test(f.file));
    ctlFiles = ctl;
    if (ctl.length && sc.range) {
      let note = '';
      let bc = null;
      try { bc = JSON.parse(git(['show', `${sc.base}:./.niyamsutra/niyamsutra.config.json`])); } catch { /* base has no config */ }
      if (bc) { const ch = ['commands', 'coverage', 'pr', 'strict', 'tests', 'branches', 'commits', 'hitl', 'secrets'].filter((k) => JSON.stringify(bc[k]) !== JSON.stringify(cfg[k])); if (ch.length) note = ` Config sections changed: ${ch.join(', ')}.`; }
      add('controls-changed', '1A', 'Gate/CI controls unchanged in this branch', 'warn', `${ctl.length} control file(s) changed (${ctl.slice(0, 3).map((f) => f.file).join(', ')}).${note} A code owner must review these; commands run on every developer machine. In CI the base branch's scripts and config are used.`);
    }
  }

  // 2B PR size (generated tool files are not counted; everything else is, including .claude/.cursor/... files you wrote)
  const ign = rx(cfg.pr?.ignore);
  const counted = files.filter((f) => !ign.some((r) => r.test(f.file)) && !GEN.has(f.file));
  const lines = counted.reduce((s, f) => s + f.add + f.del, 0);
  const tooBig = lines > cfg.pr.maxChangedLines || counted.length > cfg.pr.maxFiles;
  add('size', '2B', 'Pull request size limit', tooBig ? 'fail' : 'pass', `${lines} changed lines / ${counted.length} files (max ${cfg.pr.maxChangedLines} / ${cfg.pr.maxFiles})${tooBig ? '. Split the PR.' : ''}`);

  // 2B secret scan: net diff + every commit + .env files; inline allow needs a reason and is reported
  const hits = new Set(), allowed = [];
  const KIT = kitFiles(sc);
  const scanLines = [...addedLines(sc.spec), ...(sc.range ? addedLinesPerCommit(sc.range) : [])];
  for (const l of scanLines) {
    if (KIT.has(l.file) || l.file === '.niyamsutra/.kit-manifest.json') continue; // the manifest is file names and hashes
    const s = SECRETS.find(([, r, v]) => { if (v && l.text.length > 2000) return false; const m = r.exec(l.text); return m && (!v || v(m, l.text)); }); // the heuristic detector skips minified/huge lines (bounded run time)
    if (!s) continue;
    const m = l.text.match(/niyamsutra-allow-secret:\s*(\S.{4,})/);
    if (m) allowed.push(`${l.file}:${l.line} (${m[1].trim()})`); else hits.add(`${l.file}:${l.line} ${s[0]}`);
  }
  for (const f of files) if (ENV_FILE.test(f.file) && !ENV_OK.test(f.file)) hits.add(`${f.file} environment file must not be committed (use .env.example)`);
  add('secrets', '2B', 'Secret & credential scan', hits.size ? 'fail' : allowed.length ? 'warn' : 'pass', [...hits].join('; ') || (allowed.length ? `allowed with reason: ${[...new Set(allowed)].join('; ')}` : 'no secrets in added lines'));

  { // database and cloud rules, judged on added lines only; old code is the security report's job
    const added = new Set(scanLines.map((l) => l.file + ':' + l.line));
    const changed = [...new Set(scanLines.map((l) => l.file))].filter((f) => !KIT.has(f));
    const tracked = (git(['ls-files']) || '').split('\n').filter(Boolean), rd = (f) => read(path.join(ROOT, f));
    const { dbScan } = await import('./rules/db.mjs'), { cloudScan } = await import('./rules/cloud.mjs'), { say } = await import('./rules/pack.mjs');
    const report = (id, name, applicable, found, extra = '') => {
      const mine = found.filter((f) => added.has(f.file + ':' + f.line));
      add(id, '2B', name, !applicable ? 'skip' : mine.some((f) => f.severity === 'high') ? 'fail' : mine.length || extra ? 'warn' : 'pass', !applicable ? 'NOT_APPLICABLE: no such files in this project' : [mine.slice(0, 5).map(say).join('; '), extra].filter(Boolean).join('; ') || 'no finding in the added lines');
    };
    const db = dbScan(tracked, rd, cfg.database?.engines), cloud = cloudScan(tracked, rd);
    report('database', 'Database safety', db.applicable, db.findings.filter((f) => changed.includes(f.file)));
    report('cloud', 'Cloud and infrastructure safety', cloud.applicable, cloud.findings.filter((f) => changed.includes(f.file)), cloud.notRun.length ? 'NOT_RUN: ' + cloud.notRun.slice(0, 3).join(', ') : '');
  }
  { // 2A: did the change get green by looking away?
    const { fakeGreen } = await import('./fakegreen.mjs');
    const diff = git(['-c', 'core.quotepath=off', 'diff', '-U0', '--no-color', '--no-ext-diff', ...sc.spec]) || '';
    const re = new RegExp(cfg.tests?.testPattern || TEST_RE, 'i');
    const fg = fakeGreen(diff, (f) => re.test(f), (f) => KIT.has(f));
    add('fake-green', '2A', 'No weakened tests or hidden failures', fg.findings.length ? 'fail' : fg.excused.length ? 'warn' : 'pass', [...fg.findings, ...fg.excused].slice(0, 8).join('; ') || 'nothing was skipped, removed or silenced');
  }
  // 2A new unsafe lines: high severity fails; old code is left to the security report
  const risks = new Set(), excused = new Set(), testPath = new RegExp(cfg.tests?.testPattern || TEST_RE, 'i');
  for (const l of scanLines) {
    if (KIT.has(l.file) || testPath.test(l.file)) continue;
    const found = unsafeIn(l.file, l.text), allow = l.text.match(ALLOW_RISK);
    if (allow && !(allow[1] || '').replace(/(\*\/|--!?>)\s*$/, '').trim()) { risks.add(`${l.file}:${l.line} suppression without a written reason`); continue; }
    for (const r of found) (allow ? excused : risks).add(`${l.file}:${l.line} ${r.name}${allow ? ` (allowed: ${allow[1].trim()})` : ''}`);
  }
  { // known-bad dependencies, from the local snapshot only: the gate never touches the network
    const intel = await import('./intel.mjs'), comps = intel.locked();
    if (comps.length) { const r = intel.judge(comps); add('intel', '2B', 'No malicious or exploited dependency', r.status === 'FAIL' ? 'fail' : r.status === 'WARN' ? 'warn' : r.status === 'PASS' ? 'pass' : 'skip', r.status === 'NOT_RUN' ? 'NOT_RUN: ' + r.why : r.findings.slice(0, 3).map((f) => f.package + ' ' + f.id).join('; ') || r.why); }
  }
  { // hooks, MCP servers and tasks run on someone's machine: new or changed ones need a person
    const changed = (await import('./agentscan.mjs')).changedSinceBaseline(ROOT);
    add('agent-config', '1A', 'No unreviewed agent hook or MCP server', changed === null ? 'skip' : changed.length ? 'fail' : 'pass', changed === null ? 'no baseline: a person runs `agent-scan --baseline` to record the accepted hooks and MCP servers' : changed.length ? `new or changed in ${changed.join(', ')}: a person reviews it (agent-scan), then: agent-scan --baseline` : 'as recorded');
  }
  add('unsafe-code', '2A', 'No new unsafe code', risks.size ? 'fail' : excused.size ? 'warn' : 'pass', [...risks].join('; ') || [...excused].join('; ') || 'no high-severity pattern in added lines');

  // 2A tests ship with implementation (added/modified tests count; deleting tests does not)
  if (!a.staged) {
    const codeRe = new RegExp(cfg.tests?.codeExt || CODE_EXT, 'i');
    const testRe = new RegExp(cfg.tests?.testPattern || TEST_RE, 'i');
    // the old broad defaults (all of docs/, any *.config.*) hid real code: they are replaced by the known tool-config list
    const ex = rx((cfg.tests?.exempt || []).filter((x) => x !== '^docs?/' && x !== '\\.config\\.[a-z]+$')).concat(TOOL_CONFIG);
    const ns = nameStatus(sc.spec);
    const impl = files.filter((f) => codeRe.test(f.file) && !testRe.test(f.file) && !ex.some((r) => r.test(f.file)) && !GEN.has(f.file));
    const testsAll = ns.filter((f) => testRe.test(f.file) && !/^\.niyamsutra\//.test(f.file));
    const tests = testsAll.filter((f) => f.status !== 'D');
    if (!impl.length) add('tests', '2A', 'Tests ship with implementation', 'skip', 'no implementation files changed');
    else if (!tests.length) add('tests', '2A', 'Tests ship with implementation', 'fail', `${impl.length} source file(s) changed with ${testsAll.length ? 'only DELETED test files' : 'NO test file'} in the same PR: ${impl.slice(0, 5).map((f) => f.file).join(', ')}`);
    else if (tests.every((t) => testProblem(t.file, read(path.join(ROOT, t.file)).slice(0, 500000)))) add('tests', '2A', 'Tests ship with implementation', 'fail', `no real test in this change: ${tests.slice(0, 5).map((t) => `${t.file} (${testProblem(t.file, read(path.join(ROOT, t.file)).slice(0, 500000))})`).join('; ')}`);
    else {
      const weak = tests.flatMap((t) => { const c = read(path.join(ROOT, t.file)).slice(0, 500000), why = testProblem(t.file, c); return [...(why ? [`${t.file}: ${why}`] : []), ...(hasOnly(t.file, c) ? [`${t.file}: .only hides the other tests`] : [])]; });
      const stems = impl.map((f) => path.basename(f.file).replace(/\.[^.]+$/, '').toLowerCase()).filter((s) => s.length > 2);
      const related = !stems.length || tests.some((t) => stems.some((s) => t.file.toLowerCase().includes(s) || read(path.join(ROOT, t.file)).slice(0, 200000).toLowerCase().includes(s)));
      add('tests', '2A', 'Tests ship with implementation', related && !weak.length ? 'pass' : 'warn', (related ? `${impl.length} source / ${tests.length} test file(s)` : `${tests.length} test file(s) changed but none mentions the changed code (${stems.slice(0, 3).join(', ')}): are the tests about this change?`) + (weak.length ? `; ${weak.slice(0, 5).join('; ')}` : ''));
    }
    if (impl.length) {
      const docs = files.filter((f) => DOC_RE.test(f.file) && !GEN_DOC.test(f.file));
      add('docs', '1A', 'Docs updated with code', docs.length ? 'pass' : E.docsEnforce ? 'fail' : 'warn', docs.length ? `${docs.length} doc file(s) changed` : 'no README/docs/CHANGELOG/API-doc change with this code (docs.enforce:true makes this fail)');
    }
  }

  // 2C review disposition
  if (!a.staged && ledgersOk) {
    try {
      const open = openFindings(branch);
      const other = openElsewhere(branch).length;
      add('review', '2C', 'AI review findings dispositioned', open.length ? 'fail' : other ? 'warn' : 'pass', open.length ? `${open.length} open: ${open.slice(0, 6).map((f) => f.id).join(', ')}. Use: review resolve|reject|defer <id>` : other ? `no open findings on this branch; ${other} open on other branches` : 'no open findings');
    } catch (e) { add('review', '2C', 'AI review findings dispositioned', 'fail', e.message); }
  }

  // 3B agent code approved by a named human (latest decision counts; any later code change makes it stale)
  const ai = cl.filter(isAi);
  const scopeAll = E.approvalScope === 'all';
  if (!sc.range) add('hitl-code', '3B', 'Agent-authored code approved by human', 'skip', 'no branch range');
  else if (sc.push) add('hitl-code', '3B', 'Agent-authored code approved by human', 'skip', 'push to a base branch: the approval and the GitHub review were enforced on the pull request that was merged');
  else if (isBot) add('hitl-code', '3B', 'Agent-authored code approved by human', 'skip', 'bot branch: needs the GitHub review, not a ledger approval');
  else if (!ai.length && !(scopeAll && cl.length)) add('hitl-code', '3B', 'Agent-authored code approved by human', 'skip', 'no agent-authored commits (detected by Co-Authored-By / AI-Assisted trailers)');
  else if (ledgersOk) {
    const last = readLedger('approvals').filter((x) => x.kind === 'code' && x.ref === branch).pop();
    const authors = new Set(cl.map((c) => c.author.toLowerCase()));
    if (!last) add('hitl-code', '3B', 'Agent-authored code approved by human', 'fail', `${ai.length} agent commit(s) without approval. The HUMAN runs: niyamsutra approve code --reviewer "Name"`);
    else if (last.status !== 'approved') add('hitl-code', '3B', 'Agent-authored code approved by human', 'fail', `latest decision is REJECTED by ${last.reviewer}${last.note ? ' (' + last.note + ')' : ''}`);
    else {
      const anc = gitOk(['merge-base', '--is-ancestor', last.headSha, 'HEAD']);
      const changed = anc ? git(['diff', '--name-only', '--relative', last.headSha, 'HEAD']).split('\n').filter((f) => f && !/^\.niyamsutra\/(data|reports|artifacts)\//.test(f) && !GEN.has(f) && !(f === '.niyamsutra/src/constitution/00-project-context.md' && stripMap(git(['show', `${last.headSha}:./${f}`])) === stripMap(read(path.join(ROOT, f))))) : [];
      const self = E.independent && authors.has(String(last.reviewer).toLowerCase());
      add('hitl-code', '3B', 'Agent-authored code approved by human', !anc || changed.length || self ? 'fail' : 'pass',
        !anc ? 'approval was made on a different history (rebase?): review again and re-approve' : changed.length ? `${changed.length} file(s) changed after the approval by ${last.reviewer} (${changed.slice(0, 2).join(', ')}): re-review and re-approve` : self ? 'reviewer must differ from commit author (hitl.independentReviewer)' : `approved by ${last.reviewer} (${String(last.at).slice(0, 10)}) at ${last.headSha.slice(0, 8)}`);
    }
  }
  // GitHub review is the record that cannot be typed into a file
  const mode = E.platformReview;
  if (ci && mode !== 'off' && (mode === 'all' || ai.length || ctlFiles.length)) {
    const r = await prReview().catch((e) => ({ error: e.message }));
    if (r === null) { /* not a GitHub PR run */ } else if (r.error) add('pr-review', '3B', 'Approving GitHub review on the PR head', 'warn', 'could not read reviews: ' + r.error);
    else {
      if (ctlFiles.length && sc.range) { // gate/CI/hook/config changes need a CODE OWNER's approval, not just any reviewer
        const o = codeOwners();
        const allowedLogins = new Set([...o.users, ...(cfg.hitl?.controlApprovers || []).map((x) => String(x).toLowerCase())]);
        const okOwner = allowedLogins.size > 0 && r.approvers.some((x) => allowedLogins.has(x.toLowerCase()));
        add('controls-owner', '1A', 'Control changes approved by a code owner', okOwner ? 'pass' : E.strict ? 'fail' : 'warn', okOwner ? 'a code owner approved' : `${ctlFiles.length} control file(s) changed (${ctlFiles.slice(0, 2).map((f) => f.file).join(', ')}) but no approver is a known code owner (${[...allowedLogins].join(', ') || 'none resolvable'}${o.team ? '; team owners in CODEOWNERS cannot be resolved here: list approver logins in hitl.controlApprovers' : ''})`);
      }
      add('pr-review', '3B', 'Approving GitHub review on the PR head', r.approvers.length && !r.blockers.length ? 'pass' : 'fail', r.blockers.length ? `changes requested by ${r.blockers.join(', ')}` : r.approvers.length ? `approved by ${r.approvers.join(', ')}` : 'no approving review (by someone other than the author, on the latest commit) yet. Ask a reviewer; this check re-runs when a review is submitted.');
    }
  }

  // 1C + 3A artifacts for the branch ticket
  const ticket = ticketOf(branch);
  if (ticket && !a.staged) {
    const l = lintArtifacts(ticket);
    const need = E.artifactsRequired;
    if (!l.total) add('art-lint', '1C', 'Work artifacts from templates', need ? 'fail' : 'warn', `no artifacts for ${ticket}. Run: niyamsutra artifact new --type story --ticket ${ticket} --title "..."${need ? '' : ' (artifacts.required:true makes this fail)'}`);
    else add('art-lint', '1C', 'Work artifacts from templates', l.invalid.length ? 'fail' : 'pass', l.invalid.length ? l.invalid.join('; ') : `${l.total} artifact(s) valid`);
    if (l.total) add('hitl-art', '3A', 'Agent artifacts approved by human', l.drafts.length && E.blockArtifacts ? 'fail' : l.drafts.length ? 'warn' : 'pass', l.drafts.length ? `unapproved: ${l.drafts.join(', ')}` : 'all approved');
    if (need && l.total && E.constitutionRequired && !l.types.includes('constitution-check')) add('constitution-check', '1A', 'Constitution adherence checklist for the ticket', 'fail', `create it: niyamsutra artifact new --type constitution-check --ticket ${ticket} --title "Adherence ${ticket}"`);
  }

  // 2B tool commands (string or array of strings per step; works for any stack and monorepos)
  if (!fast) {
    const thr = cfg.coverage?.threshold ?? 80;
    const CI = ciText().text;
    for (const [k, name] of KEYS) {
      const cmds = [].concat(cfg.commands?.[k] || []).filter(Boolean);
      if (!cmds.length) {
        if (k === 'sast' && /semgrep|codeql|sonar|snyk|bandit/i.test(CI)) { add('cmd:sast', '2B', name, 'skip', 'runs as its own CI job'); continue; }
        if (k === 'deps' && /osv-scanner|dependency-review|trivy|snyk|dependabot/i.test(CI)) { add('cmd:deps', '2B', name, 'skip', 'runs as its own CI job'); continue; }
        if (k === 'test' && ci && !E.allowNoTests) { add('cmd:test', '2B', name, 'fail', 'no test command configured: NOT_RUN, and the gate cannot run in CI without tests (set commands.test; allowNoTests:true only for projects that really have none)'); continue; }
        add('cmd:' + k, '2B', name, strict ? 'fail' : 'warn', 'NOT_RUN: not configured (run: niyamsutra scanners, or set commands.' + k + ' in .niyamsutra/niyamsutra.config.json)');
        continue;
      }
      const bad = [];
      let missing = false, started = Date.now();
      for (const cmd of cmds) {
        console.log(`  running ${k}: ${cmd}`);
        const r = runCmd(cmd, thr);
        started = Math.min(started, r.start);
        if (r.missing) missing = true;
        else if (!r.ok) bad.push(`${cmd}\n${r.tail}`);
      }
      if (bad.length) { add('cmd:' + k, '2B', name, 'fail', bad.join('\n---\n')); continue; }
      if (missing) { add('cmd:' + k, '2B', name, ci || strict ? 'fail' : 'warn', 'tool missing for: ' + cmds.join(' ; ')); continue; }
      if (k === 'coverage') {
        const pct = coveragePct(started);
        if (pct == null) add('cmd:' + k, '2B', name, E.trustCoverage ? 'pass' : ci || strict ? 'fail' : 'warn', E.trustCoverage ? 'command passed (coverage.trustCommand: the command enforces the threshold)' : 'could not read a fresh coverage % (coverage-summary.json, lcov, cobertura, jacoco, go cover). Write one of them, or set coverage.trustCommand:true if the command itself enforces the threshold');
        else add('cmd:' + k, '2B', name, pct < thr ? 'fail' : 'pass', `${pct.toFixed(1)}% (min ${thr}%)`);
      } else add('cmd:' + k, '2B', name, 'pass', 'ok');
    }
  }

  const tag = { pass: 'PASS', fail: 'FAIL', warn: 'WARN', skip: 'SKIP' };
  for (const r of res) console.log(`[${tag[r.status]}] ${r.area} ${r.name}${r.detail ? ' - ' + r.detail.split('\n')[0] : ''}${r.status === 'fail' && gateEntry(r.id) ? '\n       ' + helpLine(gateEntry(r.id)) : ''}`);
  const fails = res.filter((r) => r.status === 'fail');
  console.log(fails.length ? `\nGATE FAILED: ${fails.length} check(s). No bypass: fix them.` : '\nGATE PASSED');
  if (!a.staged) {
    writeJson(ledger('last-gate'), { at: new Date().toISOString(), branch, scope: sc.label, fast, results: res });
    try { console.log(writeReport()); } catch (e) { console.log('report not written: ' + e.message); }
  }
  if (a.json || a.sarif) (await import('./sarif.mjs')).emit(a, 'gate', res.map(({ id, name, status, detail }) => ({ id, name, status, detail })));
  process.exitCode = fails.length ? 1 : 0;
}

const stagedFiles = () => git(['diff', '--cached', '--name-only', '--relative']).split('\n').filter(Boolean);
const dirtyGenerated = () => git(['status', '--porcelain', '--', '.niyamsutra/src', '.niyamsutra/niyamsutra.config.json', ...generate(config(), true)]).split('\n').filter(Boolean);

const HUMAN_ONLY = /niyamsutra(\.mjs|\.cmd|\.sh)?\s+(approve\b|uninstall\b|maturity\s+(mark|unmark)\b|review\s+(reject|defer)\b|guard\s+(unfreeze|careful\s+off)\b|browse\s+(login|reset)\b|browse\s+compare\b[^\n]*--update|queue\s+run\b[^\n]*--yes|release\s+stamp\b|eval\s+lock\b|team\s+init\b|decision\s+redact\b|upgrade\b[^\n]*--yes|export\b[^\n]*--install|second-opinion\b[^\n]*--send-anyway)/i;

// git + Claude Code hooks
// the one rule engine for an agent's shell command: -> null (allow) | { level: 'deny' | 'ask', why }
export async function judgeCommand(cmd) {
  const block = (why) => ({ level: 'deny', why });
    const s = cmd.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""'); // flags are judged outside quoted text ("... -n flag ..." is fine)
    const isGit = /\bgit\b/.test(s);
    if ((await import('./guard.mjs')).maskedSegments(cmd).some((t) => HUMAN_ONLY.test(t))) return block('this command records a HUMAN decision (approve / reject / defer / maturity mark). Ask the human to run it; an agent must not.');
    if (/niyamsutra/.test(cmd) && /\$[A-Za-z_{(]|`/.test(s)) return block('shell variables / substitution inside a niyamsutra command are not allowed (they hide which command runs).');
    if (/\bnode\b[^|;&]*(\s-e\b|\s-p\b|--eval|--print|--input-type)/.test(s) && /\.niyamsutra|niyamsutra/.test(cmd)) return block('do not run niyamsutra modules through node -e: use the niyamsutra commands.');
    if (/(\$env:|\b)NIYAMSUTRA_HUMAN\s*=|Env:\\?NIYAMSUTRA_HUMAN/i.test(s)) return block('NIYAMSUTRA_HUMAN is for a person at their own terminal. An agent may not set it.');
    if (isGit && /--no-v\w*/.test(s)) return block('--no-verify (also abbreviated) is not allowed. Fix the cause, do not bypass hooks.');
    if (isGit && /\bcommit\b/.test(s) && s.split(/\s+/).some((x) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(x))) return block('git commit -n skips the hooks. Not allowed.');
    if (/\bHUSKY=0\b|\bHUSKY_SKIP_HOOKS\b/.test(cmd)) return block('disabling hooks via environment is not allowed.');
    if (/core\.hooksPath/.test(cmd) && (isGit || /\brm\b/.test(cmd))) return block('do not change the git hooks path.');
    if (/(\brm\b|\bmv\b|\bcp\b|\bsed\s+-i|\btee\b|\btruncate\b|chmod\s+-x|git\s+rm|>>?)[^\n;|&]*(\.githooks|\.niyamsutra[\\/]+data|\.niyamsutra[\\/]+scripts|\.niyamsutra[\\/]+budget\.json|\.git[\\/]+niyamsutra|\.niyamsutra[\\/]+\.kit-manifest)/i.test(cmd)) return block('hooks, kit scripts and evidence ledgers are not editable from the shell. Ask the human.');
    if (isGit && /\bpush\b/.test(s) && (/\s-f\b|--force(?!-with-lease)/.test(s) || /\s\+\S/.test(s))) return block('force push (including +refspec) is not allowed.');
    if (/\bgh\s+pr\s+merge\b[^\n]*--admin/.test(s)) return block('--admin merge bypasses the controls. Not allowed.');
    if (isGit && /\bpush\b/.test(s)) {
      const errs = verify();
      if (errs.length) return block('push blocked - the gate report is required and must be fresh:\n- ' + errs.join('\n- ') + '\nRun: node .niyamsutra/scripts/niyamsutra.mjs gate, then commit .niyamsutra/reports');
    }
    { const t = (await import('./guard.mjs')).protectedWrite(cmd); if (t) return block(`${t} is a NiyamSutra control: an agent may read it but not change it. Ask the human.`); }
    { // careful / freeze (guard.mjs): never-allowed commands are blocked, destructive ones ask the person first
      const g = (await import('./guard.mjs')).decide(cmd);
      if (g && g.level === 'deny') return block('guard: ' + g.why);
      const vet = await (await import('./vet.mjs')).vetCommand(cmd);
      if (vet) return vet;
      if (g && g.level === 'ask') return { level: 'ask', why: 'guard (careful): ' + g.why };
    }
  return null;
}

export async function judgeWrite(file) {
  const g = await import('./guard.mjs'), p = String(file).replace(/\\/g, '/');
  if (g.isProtected(p)) return { level: 'deny', why: p + ' is evidence or a NiyamSutra control: an agent may not change it. Ask the human.' };
  const f = g.checkEditPath(p);
  return f ? { level: 'deny', why: 'guard: ' + f } : null;
}

export async function hook(a) {
  const kind = a._[0];
  if (kind === 'commit-msg') {
    const raw = read(a._[1]).replace(/^\uFEFF/, '').replace(/\r/g, '');
    const msg = raw.split('\n').find((l) => l.trim() && !l.startsWith('#')) || '';
    if (/^(fixup! |squash! )/.test(msg)) return; // autosquashed away; the gate rejects any that survive
    if (/^Merge /.test(msg) && gitOk(['rev-parse', '-q', '--verify', 'MERGE_HEAD'])) return; // a real merge in progress
    if (/^Revert "/.test(msg) && revertOk(raw)) return;
    const re = new RegExp(config().commits.pattern);
    if (!re.test(msg)) die(`commit message must match ${re}\n  e.g. feat(auth): add login throttle\n  got: "${msg}"`);
    return;
  }
  if (kind === 'prepare-commit-msg') { // disclose agent authorship automatically when the commit is made from an agent shell
    const f = a._[1], src = a._[2];
    if (!f || src === 'merge' || src === 'squash') return;
    const t = read(f);
    if (!AGENT_ENV.some((k) => process.env[k]) || AI_RE.test(t)) return; // only an AI-named co-author counts as disclosure
    const lines = t.split('\n');
    const i = lines.findIndex((l) => l.startsWith('#'));
    const at = i < 0 ? lines.length : i;
    lines.splice(at, 0, ...(at && lines[at - 1].trim() ? ['', 'AI-Assisted: yes'] : ['AI-Assisted: yes']), '');
    fs.writeFileSync(f, lines.join('\n'));
    return;
  }
  if (kind === 'pre-commit') { // auto-update generated files when the source changed
    { const gd = await import('./guard.mjs'); const st = gd.freezeState(); if (st) { const bad = stagedFiles().filter((f) => gd.checkEditPath(f, st)); if (bad.length) die(`frozen: this commit changes files outside ${st.dir}: ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? ' ...' : ''}\nA person lifts the freeze with: node .niyamsutra/scripts/niyamsutra.mjs guard unfreeze`); } }
    if (stagedFiles().some((f) => /^\.niyamsutra\/(src\/|niyamsutra\.config\.json)/.test(f))) {
      const changed = generate(config());
      if (changed.length) { spawnSync('git', ['add', '--', ...changed], { cwd: ROOT }); console.log(`NiyamSutra: regenerated and staged ${changed.length} tool file(s)`); }
    }
    return run({ staged: true });
  }
  if (kind === 'pre-push') { // docs auto-update -> full gate -> report must be committed and fresh
    let stdin = '';
    try { stdin = fs.readFileSync(0, 'utf8'); } catch { /* run by hand */ }
    const refs = stdin.split('\n').filter(Boolean).map((l) => l.split(' '));
    if (refs.length && refs.every((r) => /^0+$/.test(r[1]) || r[0].startsWith('refs/tags/'))) { console.log('NiyamSutra: branch delete / tag push - gate skipped'); return; }
    const headSha = git(['rev-parse', 'HEAD']);
    const other = refs.filter((r) => r[0].startsWith('refs/heads/') && !/^0+$/.test(r[1]) && r[1] !== headSha);
    if (other.length) die(`you are pushing ${other.map((r) => r[0]).join(', ')} but the gate checks the CHECKED-OUT branch (${currentBranch()}). Check out the branch you want to push (git switch <branch>), then push again.`);
    await docsRun({ quiet: true });
    if (config().redact?.enabled) { const f = (await import('./redact.mjs')).check({ _: [], base: true }); if (f.length) { const msg = `redact: ${f.length} possible personal-data / secret item(s) in this branch (run: niyamsutra redact --base)`; if (config().redact.block) die(msg); console.log('NiyamSutra WARNING: ' + msg); } }
    const d = dirtyGenerated();
    if (d.length) die('docs/rules were auto-updated but are not committed:\n  ' + d.slice(0, 8).join('\n  ') + '\ncommit them, then push again');
    await run({});
    if (process.exitCode) process.exit(process.exitCode);
    const errs = verify();
    if (errs.length) die('NiyamSutra report is required before push:\n  - ' + errs.join('\n  - ') + '\nfix: git add .niyamsutra/reports && git commit -m "chore: update NiyamSutra report"   (after a rebase conflict in the report: re-run the gate, then git add .niyamsutra/reports)');
    console.log('NiyamSutra report verified.');
    return;
  }
  if (kind === 'session-start') { (await import('./team.mjs')).sessionStart(); return; }
  if (kind === 'claude-edit') { // Claude Code PreToolUse hook for Write/Edit: evidence, kit scripts, hooks and Claude settings are not editable by the agent
    let p = '';
    try { const j = JSON.parse(fs.readFileSync(0, 'utf8')).tool_input || {}; p = String(j.file_path || j.notebook_path || '').replace(/\\/g, '/'); } catch { return; }
    if ((await import('./guard.mjs')).isProtected(p)) { console.error('NiyamSutra: ' + tag('this path is evidence or a control (NiyamSutra config, data and scripts, git hooks, AI tool hook settings, CODEOWNERS). Ask the human to change it, or use the niyamsutra commands.')); process.exit(2); } // (also guards the manifest and CODEOWNERS; names are matched case-insensitively for Windows/macOS)
    { const f = (await import('./guard.mjs')).checkEditPath(p); if (f) { console.error('NiyamSutra ' + tag('guard: ' + f)); process.exit(2); } }
    return;
  }
  if (kind === 'claude-bash') { // Claude Code PreToolUse hook: exit 2 blocks the command. A convenience guard; CI is the real control.
    let cmd = '';
    try { cmd = JSON.parse(fs.readFileSync(0, 'utf8')).tool_input?.command || ''; } catch { return; }
    const v = await judgeCommand(cmd);
    if (v?.level === 'deny') { console.error('NiyamSutra: ' + tag(v.why)); process.exit(2); }
    if (v?.level === 'ask') process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: 'NiyamSutra ' + tag(v.why + '. Confirm only if you meant it.') } }));
    return;
  }
  if (kind === 'agent') { await (await import('./adapters.mjs')).handle(a._[1]); return; }
  die('unknown hook ' + kind);
}
