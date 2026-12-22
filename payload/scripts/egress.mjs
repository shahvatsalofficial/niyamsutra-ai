// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Egress receipts: every time the kit sends something off this machine (tracker push, merge, outside review, canary, kit download),
// a hash-chained line is written FIRST. If the receipt cannot be written, the send does not happen (fail closed).
//   egress list [--last N]     what left this machine, when, by whom, why
//   egress verify              is the chain intact? (an edited or deleted line breaks it)
// The log lives in .git/niyamsutra/egress.jsonl (per clone, never committed). It is forensic visibility, not a way to stop a determined insider.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { die, me } from './lib.mjs';
import { stateDir } from './guard.mjs';

const file = () => path.join(stateDir(), 'egress.jsonl');
const h = (s) => crypto.createHash('sha256').update(s).digest('hex');
// remove credentials and query values from a URL before it is written down
export const scrub = (t) => String(t || '').replace(/\/\/[^/@\s]+@/g, '//').replace(/([?&][^=&#\s]+)=[^&#\s]*/g, '$1=…').slice(0, 300);
const lines = () => { try { return fs.readFileSync(file(), 'utf8').split('\n').filter(Boolean); } catch { return []; } };

export function egress({ kind, target, bytes = 0, why = '' }) {
  try {
    const all = lines();
    const last = all.length ? JSON.parse(all[all.length - 1]) : null;
    const e = { seq: last ? last.seq + 1 : 1, at: new Date().toISOString(), who: me(), kind: String(kind), target: scrub(target), bytes: +bytes || 0, why: String(why).slice(0, 200), prev: last ? last.hash : '0'.repeat(64) };
    e.hash = h(e.prev + JSON.stringify(e));
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.appendFileSync(file(), JSON.stringify(e) + '\n');
    return e;
  } catch (err) {
    throw new Error('cannot write the egress receipt (' + err.message + '): nothing was sent');
  }
}
export function verifyChain() {
  const all = lines();
  let prev = '0'.repeat(64);
  for (let i = 0; i < all.length; i++) {
    let e; try { e = JSON.parse(all[i]); } catch { return { ok: false, n: all.length, badAt: i + 1 }; }
    const { hash, ...rest } = e;
    if (e.prev !== prev || h(prev + JSON.stringify(rest)) !== hash || e.seq !== i + 1) return { ok: false, n: all.length, badAt: i + 1 };
    prev = hash;
  }
  return { ok: true, n: all.length, badAt: 0 };
}
export async function run(a) {
  const cmd = a._[0] || 'list';
  if (cmd === 'verify') {
    const v = verifyChain();
    console.log(v.ok ? `egress log intact (${v.n} receipts)` : `egress log BROKEN at line ${v.badAt} of ${v.n}: a receipt was edited, removed or reordered`);
    process.exitCode = v.ok ? 0 : 1;
    return;
  }
  if (cmd !== 'list') die('usage: egress list [--last N] | egress verify');
  const all = lines().map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const n = Math.max(1, +a.last || 20);
  if (!all.length) { console.log('nothing has left this machine through the kit (no receipts).'); return; }
  console.log(`${all.length} receipt(s), showing the last ${Math.min(n, all.length)}:`);
  for (const e of all.slice(-n)) console.log(`  #${e.seq} ${e.at.slice(0, 19)}Z ${e.who} ${e.kind} -> ${e.target} (${e.bytes} bytes) ${e.why}`);
}
