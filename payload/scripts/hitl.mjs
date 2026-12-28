// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// 3A / 3B: human-in-the-loop approvals by a named person (recorded in git; GitHub PR review is the stronger record in CI).
import path from 'node:path';
import { humanOnly, putRecord, newId, readLedger, currentBranch, git, me, gitEmail, die, read, write, parseFM, setFM, assertHuman, today, ARTIFACTS, config, confirmHuman } from './lib.mjs';
import { lint } from './artifact.mjs';

export async function run(a) {
  const sub = a._[0];
  const list = readLedger('approvals');
  if (sub === 'code' || sub === 'artifact' || sub === 'controls') humanOnly('approve');
  if (sub === 'list' && a.json) { console.log(JSON.stringify(list, null, 2)); return; }
  if (sub === 'list') { console.log(list.map((x) => `${String(x.at).slice(0, 10)} ${x.kind} ${x.status} ${x.ref} by ${x.reviewer}${x.note ? ' - ' + x.note : ''}`).join('\n') || 'no approvals'); return; }
  if (a.reviewer === true) die('--reviewer needs a value: --reviewer "First Last"');
  const reviewer = a.reviewer || me();
  assertHuman(reviewer);
  const status = a.reject ? 'rejected' : 'approved';
  const base = () => ({ id: newId('A'), reviewer, reviewerEmail: gitEmail(), enteredBy: me(), status, at: new Date().toISOString(), note: a.note || '' });
  if (sub === 'controls') {
    const { headConfig, configHash } = await import('./gate.mjs');
    const ref = configHash(headConfig());
    if (config().hitl?.requireTerminal) await confirmHuman(ref.slice(0, 6));
    putRecord('approvals', { ...base(), kind: 'controls', ref });
    console.log(`control settings ${status} by ${reviewer} (${ref}). Commit the config first, then commit .niyamsutra/data/ yourself.`);
  } else if (sub === 'code') {
    if (!git(['rev-parse', 'HEAD'])) die('no commits yet');
    if (config().hitl?.requireTerminal) await confirmHuman(git(['rev-parse', 'HEAD']).slice(0, 6));
    const rec = { ...base(), kind: 'code', ref: a.branch || currentBranch(), headSha: git(['rev-parse', 'HEAD']) };
    putRecord('approvals', rec);
    console.log(`code ${status} by ${reviewer} @ ${rec.headSha.slice(0, 8)}. Commit .niyamsutra/data/ yourself (no AI trailer). The latest decision per branch counts.`);
  } else if (sub === 'artifact') {
    const f = path.resolve(a.file || die('--file <artifact.md> required'));
    if (!f.startsWith(ARTIFACTS + path.sep)) die('--file must be inside .niyamsutra/artifacts/');
    const errs = lint(f);
    if (errs.length && status === 'approved') die('cannot approve, lint failed: ' + errs.join('; '));
    let t = read(f);
    if (!t) die('cannot read ' + f);
    if (config().hitl?.requireTerminal) await confirmHuman(path.basename(f, '.md'));
    t = setFM(setFM(setFM(t, 'status', status === 'approved' ? 'approved' : 'draft'), 'approved_by', status === 'approved' ? reviewer : ''), 'approved_at', status === 'approved' ? today() : '');
    write(f, t);
    putRecord('approvals', { ...base(), kind: 'artifact', ref: path.relative(path.dirname(ARTIFACTS), f).split(path.sep).join('/'), role: parseFM(t).fm.role });
    console.log(`artifact ${status} by ${reviewer}`);
  } else console.log('usage: approve code --reviewer "Name" [--note ".."] [--reject] | approve controls --reviewer "Name" | approve artifact --file f.md --reviewer "Name" | approve list\nHUMAN-ONLY: an AI agent must never run this command.');
}
