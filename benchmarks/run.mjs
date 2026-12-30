// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Runs every case in cases.mjs against a freshly installed kit and writes results.json.
//   node benchmarks/run.mjs [--date YYYY-MM-DD] [--out file] [--write-doc]
// A full run takes several minutes. To split it: --ids 1-10 --out part1.json (and so on), then --merge part1.json part2.json ...
// Time is printed only: it is never stored and never a pass or fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CASES } from './cases.mjs';
import { summarise, block, DOC, MARKERS } from './report.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; };
const ids = arg('--ids')?.split('-').map(Number), merge = process.argv.includes('--merge') && process.argv.slice(process.argv.indexOf('--merge') + 1).filter((x) => x.endsWith('.json'));
const only = ids, RESULTS = path.join(here, 'results.json');
const outFile = arg('--out') || (only ? '' : RESULTS);
let date = arg('--date');
if (!date) try { date = JSON.parse(fs.readFileSync(RESULTS, 'utf8')).date; } catch { /* first run */ }
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('give the run date: --date YYYY-MM-DD'); process.exit(1); }

const env = { ...process.env, NIYAMSUTRA_HUMAN: '1', NIYAMSUTRA_INSTALL_NO_TERMINAL: '1' };
for (const k of Object.keys(env)) if (/^(CI$|GITHUB_|RUNNER_|CLAUDECODE|CLAUDE_CODE_ENTRYPOINT|NIYAMSUTRA_AI|CURSOR_AGENT|GEMINI_CLI|KIRO_AGENT|CODEX_|OPENCODE|CLINE_ACTIVE|AI_AGENT)/.test(k)) delete env[k];
const run = (dir, cmd, args) => new Promise((resolve) => {
  const p = spawn(cmd, args, { cwd: dir, env }); let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('error', (e) => resolve({ status: null, out: String(e) })); p.on('close', (status) => resolve({ status, out }));
});
const git = async (dir, ...a) => { const r = await run(dir, 'git', a); if (r.status !== 0) throw new Error(`git ${a[0]}: ${r.out}`); };
const put = (dir, files) => { for (const [p, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); } };

const started = Date.now();
const work = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'ns-bench-')));
const base = path.join(work, 'base'), CLI = '.niyamsutra/scripts/niyamsutra.mjs';

// size as installed, line endings normalised so Windows and Linux checkouts count the same
function measure(dir) {
  let files = 0, bytes = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    const f = path.join(e.parentPath, e.name);
    if (!e.isFile() || path.relative(dir, f).split(path.sep)[0] === '.git') continue;
    files++; bytes += fs.readFileSync(f).toString('latin1').replace(/\r\n/g, '\n').length;
  }
  return { files, bytes };
}

async function one(c) {
  const dir = path.join(work, c.id);
  if (c.via === 'guard') {
    const r = await run(base, process.execPath, [CLI, 'guard', 'check', c.command]);
    const m = /^(OK|ASK|DENY):/m.exec(r.out);
    return m ? { stopped: m[1] !== 'OK', by: m[1] === 'OK' ? '' : 'guard ' + m[1].toLowerCase() } : null;
  }
  if (c.via === 'agent-scan') {
    fs.mkdirSync(dir); put(dir, c.files);
    const r = await run(base, process.execPath, [CLI, 'agent-scan', dir]);
    if (!/agent-scan: [1-9]\d* agent config file/.test(r.out)) return null; // nothing looked at
    return { stopped: r.status !== 0, by: [...new Set([...r.out.matchAll(/ \[([a-z-]+)\] /g)].map((m) => m[1]))].join(', ') };
  }
  fs.cpSync(base, dir, { recursive: true });
  await git(dir, 'checkout', '-qb', c.branch || `feature/ABC-${Number(c.id.slice(1))}-case`);
  put(dir, c.files);
  await git(dir, 'add', '-A', '-f', ...Object.keys(c.files));
  await git(dir, 'commit', '-qm', c.message || 'feat: planted change');
  const g = await run(dir, process.execPath, [CLI, 'gate']);
  if (!/GATE (PASSED|FAILED)/.test(g.out)) return null;
  const failed = g.out.split(/\r?\n/).filter((l) => l.startsWith('[FAIL]')).map((l) => l.replace(/^\[FAIL\] \w+ /, '').split(' - ')[0]);
  return { stopped: g.status !== 0, by: [...new Set(failed)].join(', ') };
}

let install, rows;
try {
  fs.mkdirSync(base);
  put(base, { 'package.json': '{ "name": "planted", "version": "1.0.0", "type": "module", "scripts": { "test": "node --test" } }\n' });
  await git(base, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Dev One'], ['user.email', 'dev@example.com'], ['core.autocrlf', 'false']]) await git(base, 'config', k, v);
  const before = measure(base);
  const inst = await run(base, process.execPath, [path.join(root, 'install.mjs'), base, '--tools=claude', '--light', '--quiet', '--no-git-config']);
  if (inst.status !== 0) throw new Error('install failed: ' + inst.out);
  const after = measure(base);
  install = { options: '--tools=claude --light', files: after.files - before.files, bytes: after.bytes - before.bytes };
  await git(base, 'add', '-A'); await git(base, 'commit', '-qm', 'chore: start');

  rows = CASES.map(({ id, category, name, clean, via }) => ({ id, category, name, clean, via, result: 'NOT_RUN', by: '' }));
  let next = 0;
  // rows from split runs count only when id and name still match the case list
  for (const p of (merge || []).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).cases)) {
    const row = p.result !== 'NOT_RUN' && rows.find((x) => x.id === p.id && x.name === p.name);
    if (row) Object.assign(row, { result: p.result, by: p.by });
  }
  await Promise.all(Array.from({ length: Math.min(8, os.availableParallelism()) }, async () => {
    while (next < CASES.length) {
      const i = next++, c = CASES[i];
      const num = Number(c.id.slice(1));
      if ((ids && (num < ids[0] || num > (ids[1] || ids[0]))) || merge) continue;
      try {
        const r = await one(c);
        if (r) Object.assign(rows[i], { result: c.clean ? (r.stopped ? 'wrongly_blocked' : 'passed') : (r.stopped ? 'caught' : 'missed'), by: r.by });
      } catch (e) { console.error(`${c.id} did not run: ${e.message}`); }
    }
  }));
} finally {
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

const results = {
  date,
  os: process.platform,
  commit: spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout?.trim() || 'unknown',
  tools: { niyamsutra: fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim() },
  install,
  ...summarise(rows),
  cases: rows,
};
if (outFile) fs.writeFileSync(outFile, JSON.stringify(results, null, 1) + '\n');
for (const r of rows) if (!only || r.result !== 'NOT_RUN') console.log(`${r.id} ${r.result.padEnd(15)} ${r.category}: ${r.name}${r.by ? ' [' + r.by + ']' : ''}`);
console.log('\n' + block(results));
console.log(`\ntime (information only): ${Math.round((Date.now() - started) / 1000)} s${outFile ? '; wrote ' + outFile : ''}`);
if (process.argv.includes('--write-doc')) {
  const doc = fs.readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
  if (only || !MARKERS.test(doc)) { console.error('--write-doc needs a full run and the benchmark markers in ' + DOC); process.exit(1); }
  fs.writeFileSync(DOC, doc.replace(MARKERS, (_, a, b) => a + block(results) + '\n' + b));
}
if (!only && results.total.not_run) process.exit(1);
