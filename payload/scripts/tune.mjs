// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// tune set|get|list|forget: remember the answer to a TASTE question so the AI tool stops asking it ("tabs or spaces?", "which test style?").
// Decisions with consequences (approvals, deploys, deletes, security, money, access) can never be remembered: they are asked every time.
//   tune set <id> "<answer>" [--why "..."]    tune get <id> (exit 1 when nothing is remembered)    tune list    tune forget <id>
import path from 'node:path';
import { DATA, readJson, writeJson, die, today, me } from './lib.mjs';
import { scanText } from './redact.mjs';

const f = () => path.join(DATA, 'tune.json');
const NEVER = /^(approve|approval|deploy|release|publish|delete|drop|remove|force|merge|security|secret|auth|access|permission|payment|billing|money|prod|production|egress|send|share|upgrade|freeze|bypass|skip)/i;

export async function run(a) {
  const sub = a._[0] || 'list', db = readJson(f(), {});
  if (sub === 'list') {
    const ids = Object.keys(db).sort();
    console.log(ids.length ? ids.map((i) => `${i.padEnd(28)} ${db[i].answer}${db[i].why ? '  (' + db[i].why + ')' : ''}  [${db[i].date} ${db[i].by}]`).join('\n') : 'nothing remembered yet. After a person answers a taste question: tune set <id> "<answer>"');
    return;
  }
  if (sub === 'stale') { const days = Math.max(1, +a.days || 180), old = Object.entries(db).filter(([, v]) => (Date.now() - Date.parse(v.date)) / 864e5 > days); console.log(old.length ? old.map(([i, v]) => `${i.padEnd(28)} ${v.answer}  [${v.date}, ${Math.round((Date.now() - Date.parse(v.date)) / 864e5)} days old: still true? tune set again or tune forget]`).join('\n') : `nothing older than ${days} days`); return; }
  const id = String(a._[1] || '').toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,60}$/.test(id)) die('id: 2-61 characters a-z 0-9 . _ - (for example test-style, commit-language)');
  if (sub === 'get') { if (!Object.hasOwn(db, id)) { process.exitCode = 1; console.log('(not remembered: ask the person)'); return; } console.log(db[id].answer); return; }
  if (sub === 'forget') { if (!Object.hasOwn(db, id)) die('nothing remembered for ' + id); delete db[id]; writeJson(f(), db); console.log('forgotten: ' + id); return; }
  if (sub === 'set') {
    if (NEVER.test(id)) die(`"${id}" is a decision with consequences. It is asked every time and never remembered.`);
    const answer = a._.slice(2).join(' ').trim();
    if (answer.length < 1 || answer.length > 300) die('the answer must be 1-300 characters');
    if (scanText(answer + ' ' + (a.why || '')).length) die('the answer looks like a secret or personal data: not stored');
    db[id] = { answer, why: a.why && a.why !== true ? String(a.why).slice(0, 200) : '', date: today(), by: me() };
    writeJson(f(), db);
    console.log(`remembered ${id}: ${answer}`);
    return;
  }
  die('usage: tune set <id> "<answer>" [--why ".."] | get <id> | list | forget <id>');
}
