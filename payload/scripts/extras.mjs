// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Small, measured commands that make single skills stronger than advice:
//   design check [--strict]            colours in the code that are not in DESIGN.md
//   devex run [--steps "a;;b"] [--from-readme] --yes   time to first success on a fresh clone, step by step
//   modernize [--days 30]              stale and merged branches, with the commands to clean them (prints, never deletes)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, config, git, read, die, rel, readCapped } from './lib.mjs';
import { allow, online } from './net.mjs';

const tracked = () => git(['ls-files']).split('\n').filter(Boolean);
const hexNorm = (h) => { h = h.toLowerCase().replace('#', ''); return h.length === 3 ? h.split('').map((c) => c + c).join('') : h.length === 8 ? h.slice(0, 6) : h; };

export function design(a) {
  if (a._[0] === 'contrast') return import('./levelup.mjs').then((m) => m.contrast(a));
  if ((a._[0] || 'check') !== 'check') die('usage: design check [--strict] | design contrast');
  const dm = ['DESIGN.md', 'design.md', 'docs/DESIGN.md'].map((f) => path.join(ROOT, f)).find((f) => fs.existsSync(f));
  if (!dm) die('no DESIGN.md. Create it with the skill niyamsutra-design-system, then run this again.');
  const tokens = new Set([...read(dm).matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map((m) => hexNorm(m[1])));
  if (!tokens.size) die('DESIGN.md has no colour values (#rrggbb). Add the colour tokens first.');
  const files = tracked().filter((f) => /\.(css|scss|sass|less|vue|svelte|jsx|tsx|html|js|ts)$/i.test(f) && !/(^|\/)(node_modules|dist|build|vendor|\.niyamsutra|coverage)\//i.test(f) && !/\.min\./i.test(f) && !/DESIGN\.md$/i.test(f));
  const off = {}; let uses = 0;
  for (const f of files) {
    const t = readCapped(path.join(ROOT, f), 1024 * 1024); if (t === null) continue;
    t.split(/\r?\n/).forEach((l, i) => { for (const m of l.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b(?![\w-])/gi)) { if (/^\s*(\/\/|\*|#)\s/.test(l) && !/[;:{]/.test(l)) continue; uses++; const k = hexNorm(m[1]); if (!tokens.has(k) && !['ffffff', '000000'].includes(k)) (off[k] ||= []).push(`${f}:${i + 1}`); } });
  }
  const keys = Object.keys(off).sort((x, y) => off[y].length - off[x].length);
  console.log(`Design check: ${tokens.size} colour token(s) in ${rel(dm)}, ${uses} colour value(s) in ${files.length} file(s), ${keys.length} off-palette colour(s).`);
  for (const k of keys.slice(0, 12)) console.log(`  #${k}  x${off[k].length}  ${off[k].slice(0, 3).join(', ')}`);
  if (keys.length) console.log('\nUse a token, or add the colour to DESIGN.md on purpose. (#fff and #000 are always allowed.)');
  process.exitCode = keys.length && a.strict ? 1 : 0;
}

export function devex(a) {
  if ((a._[0] || 'run') !== 'run') die('usage: devex run [--steps "cmd;;cmd"] [--from-readme] --yes');
  const cfg = config().devex || {};
  let steps = a.steps && a.steps !== true ? String(a.steps).split(';;').map((s) => s.trim()).filter(Boolean) : (cfg.steps || []).map((s) => (typeof s === 'string' ? s : s.cmd));
  if (a['from-readme']) { const t = read(path.join(ROOT, 'README.md')); const ok = /^\s*(npm|pnpm|yarn|node|npx|pip|python|make|go|cargo|dotnet|bundle|composer|mvn|gradle)\b/; for (const m of t.matchAll(/```(?:bash|sh|shell|console)?\n([\s\S]*?)```/g)) for (const l of m[1].split('\n')) if (ok.test(l.replace(/^\$\s*/, '')) && !/\b(rm|sudo|curl|wget)\b/.test(l)) steps.push(l.replace(/^\$\s*/, '').trim()); steps = [...new Set(steps)].slice(0, 12); }
  if (!steps.length) die('no steps: pass --steps "npm ci;;npm test", use --from-readme, or set devex.steps in the config.');
  if (!a.yes) die(`this runs ${steps.length} command(s) on a fresh clone with a minimal environment:\n  ${steps.join('\n  ')}\nRead them, then add --yes.`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-devex-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* next run */ } });
  const clone = path.join(tmp, 'work'); const c = spawnSync('git', ['clone', '-q', '--no-hardlinks', ROOT, clone], { encoding: 'utf8' }); if (c.status !== 0) die('could not clone: ' + (c.stderr || '').slice(0, 200));
  const env = { PATH: process.env.PATH, Path: process.env.Path, HOME: tmp, USERPROFILE: tmp, TEMP: os.tmpdir(), TMP: os.tmpdir(), SystemRoot: process.env.SystemRoot, CI: '1' };
  const max = Math.max(10, +cfg.maxSeconds || +a.max || 300); let total = 0, failed = false;
  console.log('Time to first success on a fresh checkout (a new developer following the steps):');
  for (const s of steps) {
    if (failed) { console.log(`  skipped   ${s}`); continue; }
    const t0 = Date.now(); const r = spawnSync(s, { cwd: clone, shell: true, encoding: 'utf8', env, timeout: 20 * 60000, maxBuffer: 50 * 1024 * 1024 }); const sec = (Date.now() - t0) / 1000; total += sec;
    console.log(`  ${r.status === 0 ? 'ok  ' : 'FAIL'} ${sec.toFixed(1).padStart(6)} s  ${s}${r.status === 0 ? '' : '\n        ' + ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join(' | ').slice(0, 300)}`);
    if (r.status !== 0) failed = true;
  }
  console.log(`\nTotal ${total.toFixed(1)} s (budget ${max} s). ${failed ? 'A step FAILED: a new developer is stuck here.' : total > max ? 'Over budget: a new developer waits too long.' : 'Within budget.'}`);
  process.exitCode = failed || total > max ? 1 : 0;
}

export function modernize(a) {
  const days = Math.max(1, +a.days || 30);
  const def = ['main', 'master', 'develop'].find((b) => git(['rev-parse', '--verify', '--quiet', b])) || git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const cur = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const merged = git(['branch', '--merged', def, '--format=%(refname:short)']).split('\n').filter((b) => b && b !== def && b !== cur);
  const rows = git(['for-each-ref', '--format=%(refname:short)|%(committerdate:unix)|%(committername)', 'refs/heads']).split('\n').filter(Boolean).map((l) => l.split('|'));
  const now = Date.now() / 1000;
  const stale = rows.filter(([b, t]) => b !== def && b !== cur && !merged.includes(b) && (now - +t) / 86400 > days).map(([b, t, who]) => `${b}  (${Math.round((now - +t) / 86400)} days, ${who})`);
  console.log(`Modernize report (base: ${def}, stale = no commit for ${days}+ days). Nothing is deleted.\n`);
  console.log(`Merged into ${def}, safe to delete (${merged.length}):` + (merged.length ? '\n' + merged.slice(0, 30).map((b) => `  git branch -d ${b}`).join('\n') : ' none'));
  console.log(`\nNot merged and stale (${stale.length}): ask the owner before deleting` + (stale.length ? '\n' + stale.slice(0, 30).map((b) => '  ' + b).join('\n') : ': none'));
  if (!online(a)) return console.log('\n(open pull requests: not checked. Add --online to ask GitHub.)');
  allow('https://github.com', { kind: 'gh', why: 'gh pr list' });
  const pr = spawnSync('gh', ['pr', 'list', '--state', 'open', '--json', 'number,title,updatedAt', '--limit', '50'], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  if (pr.status === 0) { try { const list = JSON.parse(pr.stdout).filter((p) => (Date.now() - Date.parse(p.updatedAt)) / 86400000 > days); console.log(`\nOpen pull requests with no update for ${days}+ days (${list.length}):` + (list.length ? '\n' + list.map((p) => `  #${p.number} ${p.title}`).join('\n') : ' none')); } catch { /* not JSON */ } }
  else console.log('\n(open pull requests: not checked, the GitHub CLI `gh` is not available here)');
}
