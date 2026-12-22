// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// eval new|lock|run|list: a small, honest evaluation runner. You write the cases (a command and what must come out), a PERSON locks the file
// (so nobody can change the bar after seeing the result), and `eval run` records pass rate per run so a drop is visible.
// It runs YOUR commands: whatever they cost (a paid model API, for example) is on your side. The kit itself calls no model.
//   eval new <name>                create .niyamsutra/evals/<name>.json from a template
//   eval lock <name>               pre-register: stores the SHA-256 of the file (HUMAN-ONLY)
//   eval run <name> [--draft]      run every case; refuses a changed or unlocked file unless --draft
//   eval list                      evals, lock state, last result
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { ASD, ROOT, read, write, die, humanOnly, today, me, rel } from './lib.mjs';

const dir = () => path.join(ASD, 'evals');
const file = (n) => path.join(dir(), n + '.json');
const lockF = (n) => path.join(dir(), n + '.lock.json');
const resF = (n) => path.join(dir(), 'results', n + '.jsonl');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const okName = (n) => { if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(String(n || ''))) die('eval name: 2-41 characters a-z 0-9 -'); return n; };
const TEMPLATE = { name: '', question: 'What are we trying to show? One sentence.', threshold: 0.9, runs: 1, cases: [{ id: 'case-1', command: 'node --version', expect: { exit: 0, contains: ['v'], notContains: ['Error'] }, timeoutSec: 60 }] };

function load(n) {
  if (!fs.existsSync(file(n))) die(`no eval "${n}". Create it: eval new ${n}`);
  const text = read(file(n)); let j;
  try { j = JSON.parse(text); } catch (e) { die(`${rel(file(n))} is not valid JSON: ${e.message}`); }
  if (!Array.isArray(j.cases) || !j.cases.length) die('the eval needs a non-empty "cases" array');
  const ids = new Set();
  for (const c of j.cases) { if (!c.id || !c.command || typeof c.command !== 'string') die('every case needs "id" and "command"'); if (ids.has(c.id)) die('duplicate case id ' + c.id); ids.add(c.id); }
  if (!(j.threshold > 0 && j.threshold <= 1)) die('"threshold" must be above 0 and at most 1');
  return { j, text };
}

export async function run(a) {
  const sub = a._[0] || 'list';
  if (sub === 'new') {
    const n = okName(a._[1]); if (fs.existsSync(file(n))) die('exists: ' + rel(file(n)));
    write(file(n), JSON.stringify({ ...TEMPLATE, name: n }, null, 2) + '\n');
    console.log(`created ${rel(file(n))}. Write the cases, then a person locks it: eval lock ${n}`);
    return;
  }
  if (sub === 'lock') {
    humanOnly('eval lock');
    const n = okName(a._[1]); const { text } = load(n);
    write(lockF(n), JSON.stringify({ name: n, sha256: sha(text), lockedAt: new Date().toISOString(), lockedBy: me() }, null, 2) + '\n');
    console.log(`locked ${n} (${sha(text).slice(0, 12)}). Changing the file now makes eval run refuse until it is locked again.`);
    return;
  }
  if (sub === 'run') {
    const n = okName(a._[1]); const { j, text } = load(n);
    let lock = null; try { lock = JSON.parse(read(lockF(n))); } catch { /* none */ }
    if (!a.draft) {
      if (!lock) die(`${n} is not locked. A person locks the bar BEFORE results exist: eval lock ${n} (or run with --draft to try it out; drafts are not recorded)`);
      if (lock.sha256 !== sha(text)) die(`${n} changed after it was locked (${lock.lockedAt.slice(0, 10)} by ${lock.lockedBy}). Moving the bar after seeing results is what pre-registration prevents: restore the file, or lock the new version on purpose.`);
    }
    const results = []; const runs = Math.min(10, Math.max(1, +j.runs || 1));
    for (const c of j.cases) {
      let pass = 0, last = '';
      for (let k = 0; k < runs; k++) {
        const t0 = Date.now();
        const r = spawnSync(c.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: Math.min(3600, +c.timeoutSec || 60) * 1000, maxBuffer: 20 * 1024 * 1024 });
        const out = (r.stdout || '') + (r.stderr || ''), e = c.expect || {};
        const bad = [];
        if (r.error && r.error.code === 'ETIMEDOUT') bad.push('timed out');
        if (e.exit !== undefined && r.status !== e.exit) bad.push(`exit ${r.status}, wanted ${e.exit}`);
        for (const s of e.contains || []) if (!out.includes(s)) bad.push(`output lacks "${s}"`);
        for (const s of e.notContains || []) if (out.includes(s)) bad.push(`output has "${s}"`);
        if (!bad.length) pass++; else last = bad.join('; ');
        if (a.verbose) console.log(`  ${c.id} run ${k + 1}: ${bad.length ? 'FAIL ' + last : 'pass'} (${Date.now() - t0} ms)`);
      }
      results.push({ id: c.id, pass, runs, ok: pass === runs || (runs > 1 && pass / runs > 0.5), why: pass === runs ? '' : last }); // with several runs a majority passes the case
    }
    const passed = results.filter((r) => r.ok).length, rate = passed / results.length;
    let prev = null; try { prev = read(resF(n)).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).pop(); } catch { /* first */ }
    const rec = { at: new Date().toISOString(), date: today(), rate: Math.round(rate * 1000) / 1000, passed, total: results.length, sha256: sha(text).slice(0, 16), by: me() };
    for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}${r.ok ? '' : ' - ' + r.why}${runs > 1 ? ` (${r.pass}/${r.runs})` : ''}`);
    console.log(`\n${n}: ${passed}/${results.length} cases pass (${(rate * 100).toFixed(0)}%), bar is ${(j.threshold * 100).toFixed(0)}%.` + (prev && !a.draft ? ` Last run ${prev.date}: ${(prev.rate * 100).toFixed(0)}% (${rate < prev.rate ? 'WORSE' : rate > prev.rate ? 'better' : 'same'}).` : ''));
    if (!a.draft) { fs.mkdirSync(path.dirname(resF(n)), { recursive: true }); fs.appendFileSync(resF(n), JSON.stringify(rec) + '\n'); }
    process.exitCode = rate >= j.threshold && !(prev && rate < prev.rate && a.strict) ? 0 : 1;
    return;
  }
  if (sub === 'list') {
    const names = fs.existsSync(dir()) ? fs.readdirSync(dir()).filter((x) => x.endsWith('.json') && !x.endsWith('.lock.json')).map((x) => x.slice(0, -5)) : [];
    if (!names.length) { console.log('no evals yet. Create one: eval new <name>'); return; }
    for (const n of names) {
      let last = ''; try { const r = read(resF(n)).trim().split('\n').filter(Boolean).pop(); if (r) { const x = JSON.parse(r); last = `last ${x.date}: ${x.passed}/${x.total}`; } } catch { /* none */ }
      let lk = null; try { lk = JSON.parse(read(lockF(n))); } catch { /* none */ }
      const changed = lk && lk.sha256 !== sha(read(file(n)));
      console.log(`${n.padEnd(24)} ${!lk ? 'NOT LOCKED' : changed ? 'CHANGED AFTER LOCK' : 'locked ' + lk.lockedAt.slice(0, 10)}  ${last}`);
    }
    return;
  }
  die('usage: eval new <name> | lock <name> | run <name> [--draft] [--strict] [--verbose] | list');
}
