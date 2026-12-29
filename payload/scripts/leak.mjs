// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// leak: a key got out. Where is it, how far did it travel, is it still live, what to do now.
//   leak [--depth N]        working tree, git history, build folders and the npm package file list
//   leak --verify --yes     also ask the provider whether the key still works (read-only call, person only)
// No report ever holds more than the first 4 characters of a value.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { ROOT, ASD, git, write, today, die, humanOnly } from './lib.mjs';
import { RULES } from './secret-rules.mjs';
import { egress } from './egress.mjs';

const BUILD = /(^|\/)(dist|build|out|public|_site|\.next)\//;
const SKIP = /(^|\/)(node_modules|\.git|vendor|\.niyamsutra\/(scripts|src|ci|docs|reports|\.kit-manifest\.json))(\/|$)/;
const ALLOW = /niyamsutra-allow-secret:\s*\S.{4,}/;

export function hits(line) {
  if (line.length > 2000) line = line.slice(0, 2000);
  if (ALLOW.test(line)) return [];
  const out = [];
  for (const r of RULES) { const m = r.regex.exec(line); if (m && (!r.ok || r.ok(m, line))) out.push({ rule: r, value: m[0] }); }
  // a named rule beats the generic "something = value" rules on the same line
  const named = out.filter((h) => h.rule.provider !== 'Any');
  return named.length ? named : out.slice(0, 1);
}

// read-only identity calls. A provider not listed here is NOT_SUPPORTED.
const VERIFY = {
  'github-token': ['https://api.github.com/user', (v) => ({ authorization: 'Bearer ' + v })],
  'github-fine-grained': ['https://api.github.com/user', (v) => ({ authorization: 'Bearer ' + v })],
  'gitlab-token': ['https://gitlab.com/api/v4/user', (v) => ({ 'private-token': v })],
  'npm-token': ['https://registry.npmjs.org/-/whoami', (v) => ({ authorization: 'Bearer ' + v })],
  'stripe-live-key': ['https://api.stripe.com/v1/balance', (v) => ({ authorization: 'Bearer ' + v })],
  'sendgrid-key': ['https://api.sendgrid.com/v3/scopes', (v) => ({ authorization: 'Bearer ' + v })],
  'openai-key': ['https://api.openai.com/v1/models', (v) => ({ authorization: 'Bearer ' + v })],
  'anthropic-key': ['https://api.anthropic.com/v1/models', (v) => ({ 'x-api-key': v, 'anthropic-version': '2023-06-01' })],
};
// tests point the calls at a local mock; any other host is refused, so the variable cannot redirect a key
const target = (url) => {
  const base = process.env.NIYAMSUTRA_VERIFY_BASE;
  if (!base) return url;
  if (new URL(base).hostname !== '127.0.0.1') die('NIYAMSUTRA_VERIFY_BASE may only point at 127.0.0.1');
  return base + new URL(url).pathname;
};
async function live(id, value) {
  const v = VERIFY[id];
  if (!v) return 'NOT_SUPPORTED';
  const url = target(v[0]);
  egress({ kind: 'leak-verify', target: url, bytes: value.length, why: 'niyamsutra leak --verify: the key is sent to its own provider' });
  try {
    const r = await fetch(url, { headers: { ...v[1](value), 'user-agent': 'niyamsutra' }, redirect: 'error', signal: AbortSignal.timeout(15000) });
    return r.ok ? 'LIVE' : r.status === 401 || r.status === 403 ? 'REJECTED' : 'UNKNOWN';
  } catch { return 'UNKNOWN'; }
}

// asked without any credential: an answer means anyone can read the repository
async function publicRepo() {
  const m = /github\.com[:/]([\w.-]+)\/([\w.-]+?)(\.git)?\s*$/.exec(git(['remote', 'get-url', 'origin']) || '');
  if (!m) return false;
  const url = target(`https://api.github.com/repos/${m[1]}/${m[2]}`);
  egress({ kind: 'leak-verify', target: url, why: 'niyamsutra leak --verify: is the repository public' });
  try { return (await fetch(url, { headers: { 'user-agent': 'niyamsutra' }, signal: AbortSignal.timeout(15000) })).ok; } catch { return false; }
}

const walk = (dir, out = []) => {
  let list = [];
  try { list = fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    const rel = dir ? dir + '/' + e.name : e.name;
    if (SKIP.test(rel)) continue;
    if (e.isDirectory()) walk(rel, out); else if (e.isFile()) out.push(rel);
  }
  return out;
};
function packed() {
  if (!fs.existsSync(path.join(ROOT, 'package.json'))) return { files: [], note: 'no package.json' };
  const r = spawnSync('npm pack --dry-run --json --ignore-scripts', { cwd: ROOT, encoding: 'utf8', shell: true, timeout: 90000 });
  try { return { files: JSON.parse(r.stdout)[0].files.map((f) => f.path.replace(/\\/g, '/')), note: '' }; } catch { return { files: [], note: 'npm pack did not answer: package contents NOT_SCANNED' }; }
}

export function collect(depth) {
  const found = new Map(); // hash of the value -> finding; the value stays in memory only
  const add = (h, where) => {
    const key = h.rule.id + createHash('sha256').update(h.value).digest('hex');
    if (!found.has(key)) found.set(key, { rule: h.rule.id, name: h.rule.name, provider: h.rule.provider, rotate: h.rule.rotate, starts: h.value.slice(0, 4), value: h.value, places: [] });
    const f = found.get(key);
    if (!f.places.some((p) => p.file === where.file && p.commit === where.commit)) f.places.push(where);
  };
  const tracked = new Set((git(['ls-files']) || '').split('\n').filter(Boolean)), pack = packed(), inPack = new Set(pack.files);
  for (const file of new Set([...tracked, ...walk(''), ...pack.files])) {
    let text;
    let fd;
    try { fd = fs.openSync(path.join(ROOT, file), 'r'); if (fs.fstatSync(fd).size > 2 << 20) continue; text = fs.readFileSync(fd, 'utf8'); } catch { continue; } finally { if (fd !== undefined) fs.closeSync(fd); }
    text.split('\n').forEach((l, i) => { for (const h of hits(l)) add(h, { file, line: i + 1, tracked: tracked.has(file), artefact: inPack.has(file) || BUILD.test(file) }); });
  }
  const log = spawnSync('git', ['log', '--all', '-p', '-U0', '--no-color', '--no-ext-diff', '--diff-filter=AM', '-n', String(depth), '--format=@@@%h'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  let commit = '', file = '', commits = 0;
  if (log.status === 0) for (const l of log.stdout.split('\n')) {
    if (l.startsWith('@@@')) { commit = l.slice(3).trim(); commits++; }
    else if (l.startsWith('+++ ')) file = l.slice(4).replace(/^b\//, '').trim();
    else if (l.startsWith('+') && !SKIP.test(file)) for (const h of hits(l.slice(1))) add(h, { file, commit, tracked: true, artefact: false });
  }
  const pushed = new Map(), onRemote = (c) => { if (!pushed.has(c)) pushed.set(c, !!(git(['branch', '-r', '--contains', c]) || '').trim()); return pushed.get(c); };
  for (const f of found.values()) {
    const where = [];
    if (f.places.some((p) => p.artefact)) where.push('published artefact');
    if (f.places.some((p) => p.commit && onRemote(p.commit))) where.push('pushed');
    f.exposure = where.length ? where.join(', ') : 'local only';
  }
  return { findings: [...found.values()], commits, history: log.status === 0 ? '' : 'git history could not be read: NOT_SCANNED', pack: pack.note };
}

const STEPS = ['Revoke or rotate the key at the provider now. Deleting the line or rewriting history does not make it safe.', 'Put the new value in a secret store or an untracked environment file.', 'Read the provider access log for use you do not recognise, from the first commit that held the key.', 'Only then clean the history and the published files, and tell anyone who cloned or installed them.'];

export function render({ findings, commits, history, pack }, depth) {
  const out = [`# Leaked key report, ${today()}`, '', `Looked at: the working tree, build folders, the npm package file list and ${commits} commit(s) (limit ${depth}).`, ...[history, pack].filter((x) => x && x !== 'no package.json').map((x) => `- ${x}`), ''];
  if (!findings.length) out.push('No key found. This covers the places above and the known key shapes only.');
  for (const f of findings) {
    out.push(`## ${f.name} starting \`${f.starts}\``, '', `- Exposure: ${f.exposure}`, ...(f.live ? [`- Live check: ${f.live}`] : []), `- Rotate here: ${f.rotate}`, ...f.places.slice(0, 8).map((p) => `- ${p.file}${p.line ? ':' + p.line : ''}${p.commit ? ' in commit ' + p.commit : ''}`), '');
  }
  if (findings.length) out.push('## What to do now', '', ...STEPS.map((s, i) => `${i + 1}. ${s}`));
  return out.join('\n') + '\n';
}

export async function run(a) {
  const depth = Math.min(5000, Math.max(1, +a.depth || 300));
  if (a.verify) {
    if (!a.yes) die('--verify sends each key to its own provider. Add --yes to allow it.');
    humanOnly('leak --verify');
  }
  const res = collect(depth);
  if (a.verify && res.findings.some((f) => /pushed/.test(f.exposure)) && await publicRepo()) for (const f of res.findings) f.exposure = f.exposure.replace('pushed', 'pushed, public repo');
  for (const f of res.findings) { if (a.verify) f.live = await live(f.rule, f.value); delete f.value; }
  const md = render(res, depth), dir = path.join(ASD, 'reports');
  write(path.join(dir, `leak-${today()}.md`), md);
  write(path.join(dir, `leak-${today()}.json`), JSON.stringify(res, null, 2) + '\n');
  console.log(md);
  console.log(`Saved: .niyamsutra/reports/leak-${today()}.md and .json`);
  if (res.findings.length) process.exitCode = 1;
}
