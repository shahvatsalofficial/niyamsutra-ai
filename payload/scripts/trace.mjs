// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// trace <spec.md | spec-id> [--tests <glob-ish folder>] [--json]: which acceptance criterion has a test, and which has none.
// A criterion is a numbered or bulleted line under "## Acceptance criteria" (or "AC-n:" lines). A test covers it when a test file mentions
// "AC-n" AND the spec id (when the spec has one), for example:   it('AC-2 rejects an empty cart', ...)   // SPEC-14
// Exit 1 when a criterion has no test. This is a link check (the name is there), not proof that the test is good.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ARTIFACTS, read, parseFM, walk, git, die, rel } from './lib.mjs';

const TESTISH = /(^|\/)(tests?|__tests__|spec|specs|e2e|cypress|playwright)\/|\.(test|spec)\.[a-z]+$|_test\.(go|py)$|Test\.(java|cs)$|^test_.*\.py$/i;

export function criteria(body) {
  const m = /^##\s+Acceptance criteria\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(body.replace(/\r/g, ''));
  const sec = m ? m[1] : body;
  const out = []; let n = 0;
  for (const l of sec.split('\n')) {
    const x = /^\s*(?:[-*+]|\d+[.)])\s+(?:\*\*)?(?:AC-(\d+)[:.)\s-]*)?(.+)$/.exec(l) || /^\s*AC-(\d+)[:.)\s-]+(.+)$/.exec(l);
    if (!x || /<FILL/.test(l)) continue;
    n++; out.push({ id: 'AC-' + (x[1] || n), text: x[2].replace(/\*\*/g, '').trim().slice(0, 120) });
  }
  return out;
}

export async function run(a) {
  const target = a._[0]; if (!target) die('usage: trace <spec.md | spec-id> [--tests dir] [--json]');
  let spec = fs.existsSync(path.resolve(target)) && fs.statSync(path.resolve(target)).isFile() ? path.resolve(target) : '';
  if (!spec) spec = walk(ARTIFACTS).find((p) => /\.md$/i.test(p) && String(parseFM(read(p)).fm.id) === target) || '';
  if (!spec) die(`no spec file or artifact with id "${target}"`);
  const { fm, body } = parseFM(read(spec));
  const crit = criteria(body);
  if (!crit.length) die('no acceptance criteria found in ' + rel(spec) + ' (a numbered list under "## Acceptance criteria")');
  const sid = fm.id && !/^\{\{/.test(fm.id) ? String(fm.id) : '';
  const base = a.tests && a.tests !== true ? String(a.tests).replace(/\\/g, '/').replace(/^\.\//, '') : '';
  const files = git(['ls-files']).split('\n').filter((f) => f && TESTISH.test(f) && (!base || f.startsWith(base)));
  const hits = Object.fromEntries(crit.map((c) => [c.id, []]));
  for (const f of files) {
    let t; try { const abs = path.join(ROOT, f); if (fs.statSync(abs).size > 1024 * 1024) continue; t = fs.readFileSync(abs, 'utf8'); } catch { continue; }
    if (sid && !t.includes(sid)) continue;
    const ls = t.split(/\r?\n/);
    for (const c of crit) { const re = new RegExp('\\b' + c.id + '(?!\\d)'); const i = ls.findIndex((l) => re.test(l)); if (i >= 0) hits[c.id].push(`${f}:${i + 1}`); }
  }
  const missing = crit.filter((c) => !hits[c.id].length);
  if (a.json) console.log(JSON.stringify({ spec: rel(spec), id: sid, criteria: crit.map((c) => ({ ...c, tests: hits[c.id] })), missing: missing.map((c) => c.id) }, null, 2));
  else {
    console.log(`Spec ${rel(spec)}${sid ? ' (' + sid + ')' : ''}: ${crit.length - missing.length}/${crit.length} criteria have a test\n`);
    for (const c of crit) console.log(`${hits[c.id].length ? 'COVERED ' : 'MISSING '} ${c.id}  ${c.text}${hits[c.id].length ? '  <- ' + hits[c.id].slice(0, 2).join(', ') : ''}`);
    if (!sid) console.log('\nnote: the spec has no id, so any test that mentions "AC-n" counts. Give the spec an id to avoid false matches.');
  }
  process.exitCode = missing.length ? 1 : 0;
}
