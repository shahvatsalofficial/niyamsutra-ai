// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// secrets test <value> | secrets test (reads stdin) | secrets rules
import { die } from './lib.mjs';
import { SECRETS } from './gate.mjs';
import { RULES_VERSION } from './secret-rules.mjs';

export const match = (line) => SECRETS.find(([, r, ok]) => { const m = r.exec(line); return m && (!ok || ok(m, line)); });
export async function run(a) {
  const [sub, ...rest] = a._;
  if (sub === 'rules') { console.log(`secret rules ${RULES_VERSION}`); for (const [name, , , r] of SECRETS) console.log(`  ${r.id.padEnd(24)} ${r.provider.padEnd(14)} ${name}`); return; }
  if (sub !== 'test') die('usage: secrets test <value>  (or pipe the line on stdin, so it stays out of shell history)  |  secrets rules');
  let text = rest.join(' ');
  if (!text) { const chunks = []; for await (const c of process.stdin) chunks.push(c); text = Buffer.concat(chunks).toString('utf8'); }
  const hits = text.split(/\r?\n/).filter(Boolean).map(match).filter(Boolean);
  if (!hits.length) { console.log('secrets: no rule matches'); return; }
  for (const [name, , , r] of hits) console.log(`secrets: ${r.id} (${name}), ${r.severity}; value ${text.trim().slice(0, 4)}****${r.rotate ? `; rotate: ${r.rotate}` : ''}`);
  process.exitCode = 1;
}
