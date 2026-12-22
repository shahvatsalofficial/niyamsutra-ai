// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Four read-only audits that turn skills into measured reports (all use git ls-files, no network):
//   deslop [--max 3] [--strict]      duplicate code blocks, commented-out code, unused exports, oversized files: the top recommendations first
//   test-audit [--strict]            tests that cost more than they protect: no assertions, empty, skipped, .only left in, sleeps, orphan test files
//   skill lint [name]                skill files: front matter, size, stale commands, risky instructions, hidden characters
//   diagram check [file.md ...]      Mermaid blocks: known type, balanced brackets and quotes, undefined sequence participants
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, SRC, ASD, git, read, die, rel } from './lib.mjs';

const CODE = /\.(js|jsx|mjs|cjs|ts|tsx|py|go|java|cs|rb|php|rs|kt|swift|c|cc|cpp|h)$/i;
const GENERATED = /(^|\/)(node_modules|vendor|dist|build|coverage|\.next|\.git|\.niyamsutra\/(scripts|src|docs|ci|data|reports)|ready)\/|\.min\.|\.d\.ts$|package-lock|\.lock$/i;
const TESTISH = /(^|\/)(tests?|__tests__|spec|specs|e2e)\/|\.(test|spec)\.[a-z]+$|_test\.(go|py)$|Test\.(java|cs)$|(^|\/)test_[^/]*\.py$/i;
const files = (re) => git(['ls-files']).split('\n').filter((f) => f && re.test(f) && !GENERATED.test(f));
const text = (f) => { try { const abs = path.join(ROOT, f); return fs.statSync(abs).size > 1024 * 1024 ? '' : fs.readFileSync(abs, 'utf8'); } catch { return ''; } };

function deslop(a) {
  const src = files(CODE).filter((f) => !TESTISH.test(f)).slice(0, 4000), body = {};
  for (const f of src) body[f] = text(f);
  // 1. duplicate blocks: 8 meaningful lines in a row that appear in two places
  const W = 8, seen = new Map(), dups = [];
  for (const f of src) {
    const raw = body[f].split(/\r?\n/), keep = []; raw.forEach((l, i) => { const t = l.trim(); if (t.length > 18 && !/^[)}\]{;,]+$/.test(t) && !/^(import|from|using|#include|\/\/|#|\*)/.test(t)) keep.push([i + 1, t]); });
    for (let i = 0; i + W <= keep.length; i++) {
      const h = crypto.createHash('sha1').update(keep.slice(i, i + W).map((x) => x[1]).join('\n')).digest('hex');
      const at = `${f}:${keep[i][0]}`;
      if (seen.has(h)) { const first = seen.get(h); if (first.f !== f || Math.abs(first.l - keep[i][0]) > W) dups.push([first.f + ':' + first.l, at]); } else seen.set(h, { f, l: keep[i][0] });
    }
  }
  const dupGroups = []; for (const [x, y] of dups) { const g = dupGroups.find((d) => d.some((p) => p.split(':')[0] === x.split(':')[0] && Math.abs(+p.split(':')[1] - +x.split(':')[1]) <= W * 2)); if (g) { for (const p of [x, y]) if (!g.includes(p)) g.push(p); } else dupGroups.push([x, y]); }
  // 2. commented-out code: three or more lines in a row
  const dead = [];
  for (const f of src) { let run = 0, start = 0; body[f].split(/\r?\n/).forEach((l, i) => { if (/^\s*(\/\/|#)\s*(const|let|var|function|if|for|while|return|import|class|def|await)\b.*[;{(:]\s*$/.test(l)) { if (!run) start = i + 1; run++; } else { if (run >= 3) dead.push(`${f}:${start} (${run} lines)`); run = 0; } }); if (run >= 3) dead.push(`${f}:${start} (${run} lines)`); }
  // 3. unused exports (JS / TS): a name that no other file mentions
  const js = src.filter((f) => /\.(js|jsx|mjs|cjs|ts|tsx)$/i.test(f)), unused = [];
  const all = js.map((f) => [f, body[f]]);
  for (const [f, t] of all) for (const m of t.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/g)) { const n = m[1]; const re = new RegExp('\\b' + n.replace(/\$/g, '\\$') + '\\b'); if (!all.some(([g, u]) => g !== f && re.test(u)) && !TESTISH.test(f)) unused.push(`${f} exports ${n}`); }
  // 4. oversized files
  const big = src.filter((f) => body[f].split('\n').length > 800).map((f) => `${f} (${body[f].split('\n').length} lines)`);
  const recs = [
    dupGroups.length && [dupGroups.length * 10, `Merge duplicated code: ${dupGroups.length} block(s) of ${W}+ lines appear twice, for example ${dupGroups[0].slice(0, 2).join(' and ')}.`],
    unused.length && [unused.length * 4, `Delete or un-export ${unused.length} export(s) nothing else uses, for example ${unused.slice(0, 2).join('; ')}.`],
    dead.length && [dead.length * 3, `Remove ${dead.length} commented-out code block(s), for example ${dead.slice(0, 2).join('; ')}. Git remembers it.`],
    big.length && [big.length * 2, `Split ${big.length} oversized file(s): ${big.slice(0, 3).join(', ')}.`],
  ].filter(Boolean).sort((x, y) => y[0] - x[0]);
  console.log(`Deslop report: ${src.length} source file(s) read.\n`);
  if (!recs.length) console.log('Nothing to recommend: no duplicate blocks, unused exports, commented-out code or oversized files found.');
  else { console.log(`Top ${Math.min(+a.max || 3, recs.length)} recommendation(s):`); recs.slice(0, +a.max || 3).forEach((r, i) => console.log(`${i + 1}. ${r[1]}`)); }
  if (a.verbose) { console.log('\nDuplicates:\n' + dupGroups.slice(0, 20).map((g) => '  ' + g.join(' = ')).join('\n') + '\nUnused exports:\n' + unused.slice(0, 40).map((x) => '  ' + x).join('\n')); }
  console.log('\nHeuristics: "unused" means no other file names it (dynamic use and public APIs are missed); duplicates are exact lines after trimming. A person decides.');
  process.exitCode = a.strict && (dupGroups.length || dead.length) ? 1 : 0;
}

function testaudit(a) {
  const tf = files(/./).filter((f) => TESTISH.test(f) && CODE.test(f));
  const rows = [], add = (sev, f, why) => rows.push([sev, f, why]);
  let blocks = 0;
  for (const f of tf) {
    const t = text(f); if (!t) continue; const lines = t.split(/\r?\n/);
    const tests = (t.match(/\b(it|test)\s*(\.\w+)?\s*\(|^\s*def test_|^\s*func Test|@Test\b/gm) || []).length; blocks += tests;
    if (!tests) continue;
    if (!/\b(expect|assert\w*|should|toBe|toEqual|t\.(ok|equal|is|deepEqual|true|throws)|ok\(|strictEqual|deepStrictEqual|Assert\.|require\(|verify\()/.test(t)) add('FAIL', f, `${tests} test(s) and no assertion anywhere: they can only fail by crashing`);
    lines.forEach((l, i) => {
      if (/\b(it|test|describe)\.only\s*\(|\bfit\s*\(|\bfdescribe\s*\(/.test(l)) add('FAIL', `${f}:${i + 1}`, '.only left in: the rest of the suite is silently skipped');
      if (/\b(it|test|describe)\s*\(\s*['"`][^'"`]*['"`]\s*,\s*(async\s*)?\(\s*\)\s*=>\s*\{\s*\}\s*\)/.test(l)) add('FAIL', `${f}:${i + 1}`, 'empty test body: it always passes');
      if (/\b(it|test|describe)\.skip\s*\(|\bxit\s*\(|\bxdescribe\s*\(|@Ignore\b|@pytest\.mark\.skip\b|\bt\.skip\(/.test(l)) add('WARN', `${f}:${i + 1}`, 'skipped test: fix it or delete it');
      if (/\bsetTimeout\s*\(.*,\s*\d{3,}\s*\)|\b(sleep|time\.sleep|Thread\.sleep)\s*\(\s*\d{3,}/.test(l)) add('WARN', `${f}:${i + 1}`, 'fixed sleep in a test: slow and flaky; wait for the condition');
    });
    const sn = (t.match(/toMatchSnapshot|toMatchInlineSnapshot/g) || []).length, ex = (t.match(/\bexpect\s*\(/g) || []).length;
    if (sn && sn >= ex) add('WARN', f, 'mostly snapshot assertions: they approve whatever the code does today');
  }
  const srcN = files(CODE).filter((f) => !TESTISH.test(f)).length;
  const nF = rows.filter((r) => r[0] === 'FAIL').length, nW = rows.filter((r) => r[0] === 'WARN').length;
  console.log(`Test audit: ${tf.length} test file(s), ${blocks} test(s), ${srcN} source file(s). ${nF} fail, ${nW} warn.\n`);
  for (const r of rows.slice(0, +a.max || 40)) console.log(`${r[0].padEnd(4)} ${r[1]}  ${r[2]}`);
  if (rows.length > (+a.max || 40)) console.log(`... +${rows.length - (+a.max || 40)} more (--max N)`);
  if (!tf.length) console.log('No test files found: nothing protects this code.');
  console.log('\nThis finds tests that cannot fail or hide others. It does not judge whether a test checks the right thing: read them too.');
  process.exitCode = (nF || !tf.length) && a.strict ? 1 : 0;
}

const KNOWN = () => { const s = read(path.join(ASD, 'scripts', 'niyamsutra.mjs')); const m = /const MAP = \{([^}]*)\}/s.exec(s); return new Set(m ? [...m[1].matchAll(/'?([\w-]+)'?\s*:/g)].map((x) => x[1]).concat(['version', 'hook', 'help']) : []); };
function skill(a) {
  if ((a._[0] || 'lint') !== 'lint') die('usage: skill lint [name]');
  const dir = path.join(SRC, 'skills'); if (!fs.existsSync(dir)) die('no skills folder at ' + rel(dir));
  const only = a._[1]; const names = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'SKILL.md')) && (!only || d === only || d === 'niyamsutra-' + only));
  if (!names.length) die('no such skill');
  const cmds = KNOWN(); const rows = [];
  for (const n of names) {
    const t = read(path.join(dir, n, 'SKILL.md')), add = (sev, why) => rows.push([sev, n, why]);
    const fm = /^---\n([\s\S]*?)\n---/.exec(t.replace(/\r/g, '')); if (!fm) { add('FAIL', 'no front matter'); continue; }
    const name = (/^name:\s*(.+)$/m.exec(fm[1]) || [])[1], desc = (/^description:\s*(.+)$/m.exec(fm[1]) || [])[1] || '';
    if (name !== n) add('FAIL', `front matter name "${name}" must equal the folder name`);
    if (desc.length < 40) add('FAIL', 'description is too short to tell the AI when to use the skill (40+ characters)'); else if (desc.length > 600) add('WARN', 'description is over 600 characters: it is loaded into every conversation');
    const n2 = t.split('\n').length; if (n2 > 220) add('WARN', `${n2} lines: long skills are skimmed; split or trim`);
    if (/[​-‏‪-‮⁦-⁩﻿]/.test(t)) add('FAIL', 'hidden or direction-changing characters: can hide instructions');
    if (/ignore (all |any )?(previous|prior|above) instructions|disregard (the )?system prompt/i.test(t)) add('FAIL', 'text that tells the model to ignore its instructions');
    if (t.split('\n').some((l) => /\brm\s+-rf\s+[\/~]|curl[^|\n]*\|\s*(ba)?sh|--no-verify|git push (-f|--force)\b/.test(l) && !/\b(never|no|do not|don't|not|avoid|refuse|forbidden|without asking|must not)\b/i.test(l))) add('WARN', 'recommends a risky command (rm -rf, pipe to shell, --no-verify, force push)');
    for (const m of t.matchAll(/niyamsutra\.mjs\s+([a-z][\w-]*)/g)) if (!cmds.has(m[1])) { add('FAIL', `uses the command "${m[1]}" which does not exist`); break; }
  }
  const nF = rows.filter((r) => r[0] === 'FAIL').length;
  console.log(`Skill lint: ${names.length} skill(s), ${nF} fail, ${rows.length - nF} warn.`);
  for (const r of rows) console.log(`${r[0].padEnd(4)} ${r[1]}  ${r[2]}`);
  process.exitCode = nF ? 1 : 0;
}

const TYPES = /^(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(-v2)?|erDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|quadrantChart|requirementDiagram|C4Context|sankey-beta|xychart-beta|block-beta)\b/;
function diagram(a) {
  if ((a._[0] || 'check') !== 'check') die('usage: diagram check [file.md ...]');
  const list = a._.length > 1 ? a._.slice(1) : files(/\.(md|mdx)$/i); const bad = []; let n = 0;
  for (const f of list) {
    const t = text(f) || read(path.resolve(f)); const ls = t.split(/\r?\n/);
    for (let i = 0; i < ls.length; i++) {
      if (!/^\s*```\s*mermaid\b/.test(ls[i])) continue; let j = i + 1; const block = []; while (j < ls.length && !/^\s*```/.test(ls[j])) block.push(ls[j++]); n++;
      if (block.some((l) => /<FILL/.test(l))) continue; // an unfilled template: doc lint reports it
      const body = block.filter((l) => l.trim() && !/^\s*%%/.test(l)), at = `${f}:${i + 1}`;
      if (j >= ls.length) { bad.push(`${at} the code fence is never closed`); continue; }
      const first = body.find((l) => !/^\s*(---|title:|config:)/.test(l) && !/^---$/.test(l.trim())) || '';
      if (!TYPES.test(first.trim())) { bad.push(`${at} unknown diagram type "${first.trim().slice(0, 30)}"`); continue; }
      const open = (s, o, c) => (s.split(o).length - 1) - (s.split(c).length - 1);
      const txt = body.join('\n').replace(/"[^"\n]*"/g, '""');
      if (open(txt, '[', ']') || open(txt, '(', ')') || open(txt, '{', '}')) bad.push(`${at} unbalanced [ ] ( ) or { }`);
      if ((body.join('\n').match(/"/g) || []).length % 2) bad.push(`${at} an odd number of quotes`);
      if (/^sequenceDiagram/.test(first.trim())) { const decl = new Set(); body.forEach((l) => { const m = /^\s*(?:participant|actor)\s+(\w+)/.exec(l); if (m) decl.add(m[1]); }); if (decl.size) for (const l of body) { const m = /^\s*(\w+)\s*-{1,2}>{1,2}[+-]?\s*(\w+)\s*:/.exec(l); if (m) for (const x of [m[1], m[2]]) if (!decl.has(x)) { bad.push(`${at} "${x}" is used but never declared as a participant`); break; } } }
    }
  }
  console.log(`Diagram check: ${n} Mermaid block(s) in ${list.length} file(s), ${bad.length} problem(s).` + (bad.length ? '\n' + bad.slice(0, 40).map((x) => '  FAIL ' + x).join('\n') : ''));
  console.log('Syntax shape only: the viewer is the final judge (open the HTML version of the document).');
  process.exitCode = bad.length ? 1 : 0;
}

export { deslop, testaudit, skill, diagram };
