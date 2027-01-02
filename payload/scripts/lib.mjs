// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Shared helpers. Zero dependencies (Node 22+).
import fs from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tag } from './messages.mjs';

export const ASD = process.env.NIYAMSUTRA_HOME ? path.resolve(process.env.NIYAMSUTRA_HOME) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = process.env.NIYAMSUTRA_ROOT ? path.resolve(process.env.NIYAMSUTRA_ROOT) : path.dirname(ASD);
export const SCRIPTS = path.dirname(fileURLToPath(import.meta.url)); // the engine: in the project, or in the per-user cache
export const SRC = fs.existsSync(path.join(ASD, 'src', 'skills')) ? path.join(ASD, 'src') : path.join(SCRIPTS, '..', 'src');
export const DATA = path.join(ASD, 'data');
export const ARTIFACTS = path.join(ASD, 'artifacts');

export const read = (p, d = '') => { try { return fs.readFileSync(p, 'utf8'); } catch { return d; } };
// Size check and read on one open file, so the file cannot be swapped between the two. null = missing, not a file, or too big.
export function readCapped(p, max, enc = 'utf8') {
  let fd;
  try { fd = fs.openSync(p, 'r'); const s = fs.fstatSync(fd); return s.isFile() && s.size <= max ? fs.readFileSync(fd, enc) : null; }
  catch { return null; }
  finally { if (fd !== undefined) fs.closeSync(fd); }
}
export const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
export const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
export const writeJson = (p, o) => write(p, JSON.stringify(o, null, 2) + '\n');
export const config = () => {
  const p = path.join(ASD, 'niyamsutra.config.json');
  if (!fs.existsSync(p)) return {};
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { throw new Error(`.niyamsutra/niyamsutra.config.json is not valid JSON (${e.message}). Fix it or restore it from git.`); }
};
export const ledger = (n) => path.join(DATA, n + '.json');
export const today = () => new Date().toISOString().slice(0, 10);
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
export const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
export const die = (m, code = 1) => { console.error('NiyamSutra: ' + tag(m)); process.exit(code); };

// Ledgers are evidence, stored as APPEND-ONLY EVENT FILES: .niyamsutra/data/events/<ledger>/<time>-<rand>.json, one file per change.
// Two branches that change the ledger add different files, so git never conflicts. State = fold of the events in name order
// (the last event for an id wins). An old single-file .niyamsutra/data/<ledger>.json is still read as the base.
// A file that exists but does not parse STOPS the tool, it is never read as "empty" and never overwritten.
const corrupt = (what, e) => new Error(`ledger ${what} is corrupt or has merge-conflict markers (${e}). Fix or delete that one file (keep the intended content), then retry. Nothing was changed.`);
export function readLedger(name, d = []) {
  const recs = new Map();
  const p = ledger(name);
  if (fs.existsSync(p)) {
    let j;
    try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { throw corrupt(`.niyamsutra/data/${name}.json`, e.message); }
    if (!Array.isArray(j)) throw corrupt(`.niyamsutra/data/${name}.json`, 'must be a JSON array');
    j.forEach((r, i) => recs.set(r && r.id ? r.id : 'legacy-' + i, r));
  }
  const dir = path.join(DATA, 'events', name);
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      let ev;
      try { ev = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { throw corrupt(`.niyamsutra/data/events/${name}/${f}`, e.message); }
      if (!ev || !ev.id || !ev.record || typeof ev.record !== 'object' || ev.record.id !== ev.id) throw corrupt(`.niyamsutra/data/events/${name}/${f}`, 'needs {id, record} with record.id equal to id');
      recs.set(ev.id, ev.record);
    }
  }
  return recs.size ? [...recs.values()] : d;
}
export function putRecord(name, record) {
  if (!record || !record.id) throw new Error('ledger record needs an id');
  const dir = path.join(DATA, 'events', name);
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '');
  const seq = process.hrtime.bigint().toString().padStart(20, '0'); // keeps writes of one process in order even inside the same millisecond
  write(path.join(dir, `${stamp}-${seq}-${Math.random().toString(36).slice(2, 6)}.json`), JSON.stringify({ id: record.id, at: new Date().toISOString(), record }, null, 2) + '\n');
}
export const newId = (prefix) => prefix + '-' + Date.now().toString(36).slice(-5).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();
export const gitEmail = () => git(['config', 'user.email']);
// Environment markers of an AI agent shell. Human-only commands refuse to run when one is set (any tool that sets a marker is covered, not only Claude Code).
export const AGENT_ENV = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT', 'CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT'];
// Agent CLIs that may set no marker. Not claude (it sets CLAUDECODE, and its desktop app parents a human terminal).
export const AGENT_PROC = /(^|[\/\\])(codex|aider|opencode|cursor-agent|goose|amp|kiro-cli)(\.exe|\.cmd)?$/i;
function parents() {
  const win = process.platform === 'win32';
  const r = win
    ? spawnSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | % { "$($_.ProcessId) $($_.ParentProcessId) $($_.Name)" }'], { encoding: 'utf8', timeout: 15000, windowsHide: true })
    : spawnSync('ps', ['-A', '-o', 'pid=,ppid=,comm='], { encoding: 'utf8', timeout: 15000 });
  const by = new Map(String(r.stdout || '').split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(l)).filter(Boolean).map((m) => [m[1], { ppid: m[2], name: m[3] }]));
  const out = [];
  for (let p = by.get(String(process.ppid)); p && out.length < 8; p = by.get(p.ppid)) out.push(p.name);
  return out;
}
// -> why this shell counts as an agent, or ''. Config can add markers, never remove one.
export function agentReason({ env = process.env, tty = !!process.stdin.isTTY, names = parents, extra = config().hitl?.agentEnv || [] } = {}) {
  const k = [...AGENT_ENV, ...extra].find((x) => env[x]);
  if (k) return `${k} is set`;
  if (!tty && env.NIYAMSUTRA_HUMAN !== '1') return 'this shell is not interactive, so it may be an agent (at your own terminal it is; in Git Bash use winpty; a person scripting can set NIYAMSUTRA_HUMAN=1)';
  const p = names().find((n) => AGENT_PROC.test(n));
  return p ? `it was started by ${p}` : '';
}
export const agentShell = () => !!agentReason();
export const humanOnly = (what) => { const why = agentReason(); if (why) die(`${what} records a HUMAN decision and cannot run in an AI agent shell: ${why}. Open your own terminal and run it there.`); };

// Effective settings: "strict" is the one switch that turns every control on (used by the strict profile).
export function effective(cfg = config()) {
  const s = !!cfg.strict;
  const prc = cfg.hitl?.requirePlatformReview ?? 'agent';
  return {
    strict: s,
    approvalScope: s ? 'all' : (cfg.hitl?.approvalScope || 'agent'),
    platformReview: prc === 'off' ? 'off' : s ? 'all' : prc,
    independent: !!cfg.hitl?.independentReviewer, // strict installs set this when a second contributor exists
    blockArtifacts: s ? true : !!cfg.hitl?.blockOnUnapprovedArtifacts,
    allowNoTests: s ? false : !!cfg.allowNoTests,
    trustCoverage: s ? false : !!cfg.coverage?.trustCommand,
    artifactsRequired: s || !!cfg.artifacts?.required,
    constitutionRequired: s || !!cfg.artifacts?.requireConstitutionCheck,
    docsEnforce: s || !!cfg.docs?.enforce,
  };
}

export function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    e.isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}

export function git(argv, opts = {}) {
  const r = spawnSync('git', ['-c', 'core.quotepath=off', ...argv], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  return r.status === 0 ? r.stdout.trim() : '';
}
export const gitOk = (argv) => spawnSync('git', argv, { cwd: ROOT, stdio: 'ignore' }).status === 0;
export const me = () => git(['config', 'user.name']) || process.env.USERNAME || process.env.USER || 'unknown';

export function currentBranch() {
  const e = process.env;
  const ci = e.GITHUB_HEAD_REF || e.CI_MERGE_REQUEST_SOURCE_BRANCH_NAME || (e.SYSTEM_PULLREQUEST_SOURCEBRANCH || '').replace('refs/heads/', '');
  const local = git(['rev-parse', '--abbrev-ref', 'HEAD']) || git(['symbolic-ref', '--short', 'HEAD']);
  if (ci) return ci;
  if (local && local !== 'HEAD') return local;
  return e.GITHUB_REF_NAME || e.CI_COMMIT_BRANCH || e.CI_COMMIT_REF_NAME || e.BUILD_SOURCEBRANCHNAME || local;
}
export function ticketOf(branch) {
  const re = new RegExp(config().tracker?.ticketPattern || '[A-Z][A-Z0-9]+-[0-9]+');
  const part = branch.includes('/') ? branch.split('/').slice(1).join('/') : branch;
  return (part.match(re) || [''])[0];
}

export function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      if (v !== undefined) o[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) o[k] = argv[++i];
      else o[k] = true;
    } else o._.push(a);
  }
  return o;
}

// Flat "key: value" front matter only (no nesting) - enough for every NiyamSutra file.
export function parseFM(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { fm: {}, body: text };
  const fm = {};
  for (const l of m[1].split(/\r?\n/)) {
    const k = l.match(/^([\w-]+):\s*(.*)$/);
    if (k) fm[k[1]] = k[2].replace(/^["']|["']$/g, '').trim();
  }
  return { fm, body: m[2] };
}
export function setFM(text, key, value) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---/, (blk) => {
    const re = new RegExp(`^${key}:.*$`, 'm');
    return re.test(blk) ? blk.replace(re, () => `${key}: ${value}`) : blk.replace(/\r?\n---$/, `\n${key}: ${value}\n---`);
  });
}

// Agent-authored work detection: Co-Authored-By trailer, AI-Assisted / Agent-Authored trailer.
// The prepare-commit-msg hook adds AI-Assisted automatically when it detects an agent shell (CLAUDECODE, NIYAMSUTRA_AI ...).
export const AI_RE = /co-authored-by:[^\n]*(claude|cursor|kiro|gemini|copilot|codex|antigravity|openai|gpt|windsurf|devin|anthropic)|^ai-assisted:\s*(yes|true)|^agent-authored:\s*(yes|true)/im;
const LEDGER_ONLY = /^\.niyamsutra\/(data|reports|artifacts)\//;
export const isAi = (c) => AI_RE.test(c.body + '\n' + c.subject) && !(c.files.length && c.files.every((f) => LEDGER_ONLY.test(f)));

// "Named human": not an AI tool / bot name. Diacritics and extra spaces are normalised first.
const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
export const isAiName = (n) => {
  if (typeof n !== 'string') return true;
  const s = norm(n);
  return s.length < 3 || /^(ai|bot|agent|assistant|llm|user|admin)$/i.test(s) || /\[bot\]/i.test(s) || /[-_ ]bot$/i.test(s)
    || /\b(claude|cursor|kiro|gemini|copilot|codex|antigravity|gpt|chatgpt|openai|anthropic|windsurf|devin|llm)\b/i.test(s);
};
// The approver proves they are at a keyboard: a real terminal, and they type what they are approving.
// shortcut: an agent that drives its own pseudo-terminal can still pass; required review on the platform is the real lock.
export async function confirmHuman(word, input = process.stdin, output = process.stdout) {
  if (!input.isTTY || !output.isTTY) die('approve needs a real terminal (hitl.requireTerminal is on). Open PowerShell, cmd or your shell and run it there; in Git Bash on Windows use winpty.');
  const rl = createInterface({ input, output });
  const typed = await new Promise((done) => rl.question(`Type ${word} to confirm you read the change: `, done));
  rl.close();
  if (typed.trim() !== word) die('not confirmed, nothing was recorded');
}
export function assertHuman(n) {
  if (isAiName(n)) die(`reviewer must be a named human (got "${typeof n === 'string' ? n : ''}"). Use --reviewer "First Last".`);
  if (norm(n).length < 5 || !/\S+\s+\S+/.test(norm(n))) die(`reviewer must be a full name, first and last (got "${n}"). Use --reviewer "First Last" (git config user.name is used when --reviewer is omitted).`);
  const allow = (config().hitl?.reviewers || []).map((x) => norm(x).toLowerCase());
  if (allow.length && !allow.includes(norm(n).toLowerCase())) die(`"${n}" is not in hitl.reviewers (${allow.join(', ')}). Ask the lead to add the name, or use an allowed reviewer.`);
}

export function commits(rangeArgs) {
  const out = git(['log', '--no-renames', '--relative', '--name-only', '--format=%x1e%H%x1f%aI%x1f%an%x1f%s%x1f%P%x1f%b%x1f', ...rangeArgs]);
  return out.split('\x1e').filter((s) => s.trim()).map((b) => {
    const p = b.split('\x1f');
    return { sha: p[0].trim(), date: p[1], author: p[2], subject: p[3], parents: (p[4] || '').split(' ').filter(Boolean), body: p[5] || '', files: (p[6] || '').split('\n').map((s) => s.trim()).filter(Boolean) };
  });
}

// CI configuration text with comment lines removed (a comment that mentions "semgrep" is not a control).
export function ciText() {
  const files = [...walk(path.join(ROOT, '.github', 'workflows')).map((f) => rel(f)), '.gitlab-ci.yml', 'azure-pipelines.yml', 'azure-pipelines.yaml', 'Jenkinsfile', 'bitbucket-pipelines.yml', '.circleci/config.yml'].filter((f) => fs.existsSync(path.join(ROOT, f)));
  return { files, text: files.map((f) => read(path.join(ROOT, f)).split('\n').filter((l) => !/^\s*#/.test(l)).join('\n')).join('\n') };
}

// A file the user asked us to write (--out): inside the project, and never a control or evidence file.
export function safeOut(p, what = '--out') {
  const abs = path.resolve(ROOT, String(p));
  const r = path.relative(ROOT, abs).split(path.sep).join('/');
  if (!r || r.startsWith('..') || path.isAbsolute(r)) die(`${what} must be a file inside the project`);
  if (/^(\.niyamsutra\/(data|scripts|src|ci|docs|budget\.json|niyamsutra\.config\.json|\.kit)|\.githooks\/|\.git\/|\.claude\/|\.github\/(workflows|codeowners)|package\.json$|\.gitignore$)/i.test(r)) die(`${what} may not point at ${r}: that is a control or evidence file`);
  return abs;
}
