// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Feedback log for the kit in THIS project: bugs, ideas, questions, praise. Feeds the next kit release.
//   feedback add --type bug|idea|question|praise --area 1A..3C|install|docs|scan|other --text "..." | list [--open] | close <id> --note ".."
import { putRecord, newId, readLedger, me, die, read } from './lib.mjs';
import path from 'node:path';
import { ASD } from './lib.mjs';

const TYPES = ['bug', 'idea', 'question', 'praise'];
const AREAS = ['1A', '1B', '1C', '2A', '2B', '2C', '3A', '3B', '3C', 'install', 'docs', 'scan', 'gate', 'report', 'tools', 'other'];
const version = () => read(path.join(ASD, 'VERSION')).trim() || 'unknown';

export async function run(a) {
  const sub = a._[0];
  const list = readLedger('feedback');
  if (sub === 'add') {
    if (!TYPES.includes(a.type)) die(`--type one of: ${TYPES.join(', ')}`);
    if (!AREAS.includes(a.area)) die(`--area one of: ${AREAS.join(', ')}`);
    if (String(a.text || '').trim().length < 10) die('--text needs a real description (at least 10 characters). Never include secrets.');
    const id = newId('FB');
    putRecord('feedback', { id, type: a.type, area: a.area, text: String(a.text), by: me(), at: new Date().toISOString(), kitVersion: version(), status: 'new', resolution: '' });
    console.log(`logged ${id}. Send .niyamsutra/data/events/feedback/ (or this text) to the kit owner; it is triaged into the next release (see CHANGELOG).`);
    return;
  }
  if (sub === 'close') {
    const f = list.find((x) => x.id === a._[1]);
    if (!f) die('unknown id');
    if (String(a.note || '').trim().length < 5) die('--note required (what was decided / which version fixed it)');
    Object.assign(f, { status: 'closed', resolution: String(a.note), closedAt: new Date().toISOString() });
    putRecord('feedback', f);
    console.log(f.id + ' closed');
    return;
  }
  if (sub === 'list') {
    console.log(list.filter((f) => !a.open || f.status !== 'closed').map((f) => `${f.id} ${f.status.padEnd(6)} ${f.type.padEnd(8)} ${f.area.padEnd(7)} v${f.kitVersion} ${f.text}`).join('\n') || 'no feedback yet');
    return;
  }
  console.log('usage: feedback add --type bug|idea|question|praise --area <1A..3C|install|docs|scan|gate|report|tools|other> --text "..." | list [--open] | close <id> --note "..."');
}
