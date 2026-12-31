// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// verify: do the installed kit files still match what was installed or released? Works offline.
//   verify                     against .niyamsutra/.kit-manifest.json written at install
//   verify --release <file>    against kit-files.sha256.json downloaded from the GitHub release (stronger)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ASD } from './lib.mjs';

export const OWNED = /^(scripts|docs|ci|githooks)\/|^(niyamsutra\.(sh|cmd)|VERSION|CHANGELOG\.md)$/;
export const sha = (b) => createHash('sha256').update(b).digest('hex');
const lf = (b) => Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
const walk = (dir, base = dir, out = []) => { let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; } for (const e of list) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, base, out); else out.push(path.relative(base, p).split(path.sep).join('/')); } return out; };

export function check(root, expected) {
  const changed = [], missing = [], extra = [];
  const names = Object.keys(expected).filter((f) => OWNED.test(f));
  for (const f of names) {
    let b;
    try { b = fs.readFileSync(path.join(root, f)); } catch { missing.push(f); continue; }
    if (sha(b) !== expected[f] && sha(lf(b)) !== expected[f]) changed.push(f);
  }
  const known = new Set(names);
  for (const f of walk(path.join(root, 'scripts'), root)) if (!known.has(f)) extra.push(f);
  return { total: names.length, changed, missing, extra };
}

export function run(a) {
  let expected, from = 'the install record';
  try {
    if (a.release) { const j = JSON.parse(fs.readFileSync(String(a.release), 'utf8')); expected = j.files; from = `release ${j.version}`; }
    else expected = JSON.parse(fs.readFileSync(path.join(ASD, '.kit-manifest.json'), 'utf8')).files;
  } catch (e) { console.log(`verify: NOT_RUN: cannot read the list of files (${e.message})`); process.exitCode = 1; return; }
  const r = check(ASD, expected);
  if (!r.total) { console.log('verify: NOT_RUN: the list names no kit file'); process.exitCode = 1; return; }
  for (const [what, list] of [['CHANGED', r.changed], ['MISSING', r.missing], ['NOT IN THE KIT', r.extra]]) for (const f of list) console.log(`${what}  .niyamsutra/${f}`);
  const bad = r.changed.length + r.missing.length + r.extra.length;
  console.log(`verify: ${bad ? 'FAIL' : 'PASS'}: ${r.total} kit file(s) compared with ${from}${bad ? `, ${bad} differ` : ''}`);
  if (bad) process.exitCode = 1;
}
