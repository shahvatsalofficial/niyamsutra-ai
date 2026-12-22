// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// health [--fast]: one number (0-10) for the code health of THIS project, from the commands you already configured (config.commands).
// Runs each configured command, records pass/fail and seconds, weights them, keeps a history to show the trend.
//   test 3, static (type check) 2, lint 2, build 2, dependencies 1, sast 1, coverage 1, format 0.5. Not configured = not counted, but listed.
// --fast skips build, coverage, sast, dependencies. History: .niyamsutra/reports/health-history.json (last 50 runs). Exit 1 when score < health.min (config, default 0 = never).
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, ASD, config, readJson, writeJson, write, today, die } from './lib.mjs';

const W = { test: 3, static: 2, lint: 2, build: 2, deps: 1, sast: 1, coverage: 1, format: 0.5 };
const SLOW = new Set(['build', 'coverage', 'sast', 'deps']);

export async function run(a) {
  if (a.folder && a.folder !== true) return (await import('./many.mjs')).many('health', a);
  const cfg = config();
  const cmds = cfg.commands || {};
  const timeout = Math.max(10, +cfg.health?.timeoutSec || 600) * 1000;
  const rows = [];
  for (const [k, w] of Object.entries(W)) {
    const v = cmds[k];
    const list = (Array.isArray(v) ? v : [v]).filter((x) => typeof x === 'string' && x.trim());
    if (!list.length) { rows.push({ k, w, state: 'not configured' }); continue; }
    if (a.fast && SLOW.has(k)) { rows.push({ k, w, state: 'skipped (--fast)' }); continue; }
    const t0 = Date.now();
    let ok = true, tail = '';
    for (const c of list) {
      const r = spawnSync(c, { cwd: ROOT, shell: true, encoding: 'utf8', timeout, maxBuffer: 20 * 1024 * 1024 });
      if (r.status !== 0) { ok = false; tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' | ').slice(0, 300); if (r.error && r.error.code === 'ETIMEDOUT') tail = 'timed out'; break; }
    }
    rows.push({ k, w, state: ok ? 'pass' : 'FAIL', sec: Math.round((Date.now() - t0) / 100) / 10, tail });
  }
  const counted = rows.filter((r) => r.state === 'pass' || r.state === 'FAIL');
  if (!counted.length) die('no gate command is configured, so there is nothing to measure. Set commands.test / lint / build in .niyamsutra/niyamsutra.config.json (config set commands.test "npm test").');
  const total = counted.reduce((s, r) => s + r.w, 0);
  const score = Math.round((counted.reduce((s, r) => s + (r.state === 'pass' ? r.w : 0), 0) / total) * 100) / 10;
  const hf = path.join(ASD, 'reports', 'health-history.json');
  const hist = readJson(hf, []);
  const prev = [...hist].reverse().find((h) => !!h.fast === !!a.fast) || null; // compare like with like
  hist.push({ at: new Date().toISOString(), score, fast: !!a.fast, rows: rows.map((r) => [r.k, r.state, r.sec ?? null]) });
  writeJson(hf, hist.slice(-50));
  const trend = prev ? (score > prev.score ? `up from ${prev.score}` : score < prev.score ? `DOWN from ${prev.score}` : `same as last run (${prev.score})`) : 'first run';
  const md = [`# Code health ${today()}: ${score} / 10 (${trend})`, '', '| Check | Result | Seconds | Weight |', '|---|---|---|---|', ...rows.map((r) => `| ${r.k} | ${r.state}${r.tail ? ' - ' + r.tail.replace(/\|/g, '/') : ''} | ${r.sec ?? ''} | ${r.w} |`), '', a.fast ? '_Fast run: slow checks skipped, the score covers fewer checks._' : ''].join('\n');
  write(path.join(ASD, 'reports', 'health.md'), md + '\n');
  console.log(md + '\nsaved: .niyamsutra/reports/health.md');
  const maxDrop = +a['max-drop'] || +cfg.health?.maxDrop || 0;
  if (maxDrop && prev && prev.score - score > maxDrop) { console.log(`score fell ${Math.round((prev.score - score) * 10) / 10} since the last run (limit ${maxDrop})`); process.exitCode = 1; }
  const slow = [...rows].filter((r) => String(r.sec ?? '') !== '').sort((p, q) => q.sec - p.sec)[0]; if (slow) console.log(`slowest check: ${slow.k}, ${slow.sec} s`);
  const min = +cfg.health?.min || 0;
  if (score < min) { console.log(`score ${score} is below health.min ${min}`); process.exitCode = 1; }
  if (rows.some((r) => r.state === 'FAIL')) { console.log('At least one check FAILED: exit code 1.'); process.exitCode = 1; }
}
