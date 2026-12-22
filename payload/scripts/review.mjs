// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// 2C: ledger of AI review findings. Every finding ends resolved, rejected (with reason) or deferred (with ticket).
import path from 'node:path';
import { readLedger, putRecord, newId, currentBranch, ticketOf, gitOk, me, gitEmail, die, read, humanOnly } from './lib.mjs';

export const CATEGORIES = ['logic', 'architecture', 'coding-standard', 'security', 'performance', 'error-handling', 'test-coverage', 'duplicate-dead-code', 'dependency-license', 'documentation'];
const SEV = ['critical', 'high', 'medium', 'low'];
const STATUS = ['open', 'resolved', 'rejected', 'deferred'];
export const load = () => {
  const l = readLedger('review-findings');
  for (const f of l) if (!f || !f.id || !STATUS.includes(f.status) || !CATEGORIES.includes(f.category)) throw new Error('ledger review-findings.json has a malformed entry: ' + JSON.stringify(f).slice(0, 120));
  return l;
};
const mine = (f, branch) => f.branch === branch || (ticketOf(branch) && f.ticketKey === ticketOf(branch)); // same ticket = same work, whatever the branch is called
export const openFindings = (branch) => load().filter((f) => f.status === 'open' && (!branch || mine(f, branch)));
export const openElsewhere = (branch) => load().filter((f) => f.status === 'open' && !mine(f, branch));


export function addOne(list, o, branch) {
  if (!CATEGORIES.includes(o.category)) die(`category must be one of: ${CATEGORIES.join(', ')} (got "${o.category}")`);
  if (!o.summary || String(o.summary).length < 5) die('summary required (at least 5 characters)');
  const severity = o.severity || 'medium';
  if (!SEV.includes(severity)) die(`severity must be one of: ${SEV.join(', ')}`);
  const id = newId('F');
  const rec = { id, branch, ticketKey: ticketOf(branch), pr: o.pr || '', category: o.category, severity, file: o.file || '', line: o.line || '', summary: String(o.summary), source: o.source || 'ai-review', status: 'open', reason: '', ticket: '', commit: '', createdAt: new Date().toISOString(), closedAt: '', closedBy: '', closedByEmail: '' };
  list.push(rec);
  putRecord('review-findings', rec);
  return id;
}

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

export async function run(a) {
  const sub = a._[0];
  const list = load();
  const branch = a.branch || currentBranch();
  if (sub === 'add') { console.log('added ' + addOne(list, a, branch)); return; }
  if (sub === 'import') {
    let items;
    try { items = JSON.parse(read(path.resolve(a.file || die('--file findings.json required')))); } catch (e) { die('cannot read findings file: ' + e.message); }
    if (!Array.isArray(items)) die('findings file must be a JSON array');
    const ids = items.map((o) => addOne(list, o, branch));
    console.log(`imported ${ids.length}: ${ids.join(', ')}`);
    return;
  }
  if (['resolve', 'reject', 'defer'].includes(sub)) {
    const f = list.find((x) => x.id === a._[1]);
    if (!f) die('unknown finding id ' + a._[1]);
    if (f.status !== 'open') die(`${f.id} is already ${f.status}`);
    if (sub === 'reject' || sub === 'defer') humanOnly('review ' + sub);
    if (sub === 'reject' && !(String(a.reason || '').trim().length >= 15 && words(a.reason) >= 3)) die('reject needs --reason with a real explanation (at least 15 characters and 3 words)');
    if (sub === 'defer' && !(a.ticket && /^\S+$/.test(String(a.ticket)) && words(a.reason) >= 2)) die('defer needs --ticket KEY-123 (an existing ticket id) and --reason (2+ words)');
    if (sub === 'resolve') {
      if (a.commit && !gitOk(['cat-file', '-e', `${a.commit}^{commit}`])) die(`--commit ${a.commit} is not a commit in this repository`);
      if (!a.commit && !(String(a.note || '').trim().length >= 10)) die('resolve needs --commit <sha of the fix> or --note "what you changed" (at least 10 characters)');
    }
    Object.assign(f, { status: { resolve: 'resolved', reject: 'rejected', defer: 'deferred' }[sub], reason: String(a.reason || a.note || ''), ticket: a.ticket || '', commit: a.commit || '', closedAt: new Date().toISOString(), closedBy: me(), closedByEmail: gitEmail() });
    putRecord('review-findings', f);
    console.log(`${f.id} -> ${f.status}`);
    return;
  }
  if (sub === 'list') {
    const rows = list.filter((f) => !a.open || f.status === 'open');
    if (a.json) { console.log(JSON.stringify(rows, null, 2)); return; }
    console.log(rows.map((f) => `${f.id} ${String(f.status).padEnd(8)} ${String(f.severity).padEnd(8)} ${String(f.category).padEnd(20)} ${f.file || ''}${f.line ? ':' + f.line : ''} ${f.summary}`).join('\n') || 'no findings');
    return;
  }
  console.log(`usage: review add --category <c> --summary "..." [--severity critical|high|medium|low] [--file f --line n]
       review import --file findings.json     (array of {category,severity,file,line,summary})
       review resolve <id> --commit <sha> | --note "what changed"      (agent or human, after the fix)
       review reject <id> --reason "real explanation"                  (HUMAN decision)
       review defer <id> --ticket KEY-123 --reason "why later"         (HUMAN decision)
       review list [--open]
categories: ${CATEGORIES.join(', ')}`);
}
