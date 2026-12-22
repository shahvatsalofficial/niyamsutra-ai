// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// config list | get <key> | set <key> <value>
// Edit .niyamsutra/niyamsutra.config.json without opening it. Keys are dotted: commands.test, pr.maxChangedLines, docs.format. Value is JSON when it parses
// (true, 80, ["a","b"]), else text. Security-relevant keys are HUMAN-ONLY (the same decisions the setup flags protect).
import path from 'node:path';
import { ASD, config, read, writeJson, die, humanOnly } from './lib.mjs';

const TOP = ['project', 'tracker', 'branches', 'commits', 'pr', 'tests', 'coverage', 'commands', 'profile', 'strict', 'hitl', 'artifacts', 'quality', 'ledgers', 'platform', 'docs', 'tools', 'guard', 'redact', 'release', 'deploy', 'team', 'health', 'review', 'browse', 'security', 'queue', 'upgrade', 'allowNoTests'];
// An AI agent may set only these top-level groups; everything else (commands, redact, guard, review, hitl, platform ...) can weaken a control and is HUMAN-ONLY.
const AGENT_OK = /^(deploy|docs|project)(\.|$)/;
const BAD = /^(__proto__|constructor|prototype)$/;

function walk(o, parts) { let c = o; for (const p of parts) { if (c == null || typeof c !== 'object' || !Object.prototype.hasOwnProperty.call(c, p)) return undefined; c = c[p]; } return c; }
const flat = (o, pre = '') => Object.entries(o || {}).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flat(v, pre + k + '.') : [[pre + k, v]]));

export async function run(a) {
  const sub = a._[0] || 'list';
  const cfg = config();
  if (sub === 'list') { for (const [k, v] of flat(cfg)) console.log(`${k} = ${JSON.stringify(v)}`); return; }
  const key = a._[1];
  if (!key) die('usage: config list | get <key> | set <key> <value>');
  const parts = key.split('.');
  if (parts.some((p) => !p || BAD.test(p))) die('invalid key ' + key);
  if (sub === 'get') { const v = walk(cfg, parts); if (v === undefined) die('no such key: ' + key); console.log(typeof v === 'string' ? v : JSON.stringify(v)); return; }
  if (sub !== 'set') die('usage: config list | get <key> | set <key> <value>');
  if (!TOP.includes(parts[0])) die(`unknown top-level key "${parts[0]}". Known: ${TOP.join(', ')}. (customTools is a list of objects: edit the file.)`);
  if (a._.length < 3) die('config set needs a value');
  if (!AGENT_OK.test(key)) humanOnly('config set ' + key);
  const raw = a._.slice(2).join(' ');
  let val; try { val = JSON.parse(raw); } catch { val = raw; }
  const p = path.join(ASD, 'niyamsutra.config.json');
  const j = JSON.parse(read(p) || '{}');
  let c = j;
  for (const k of parts.slice(0, -1)) { if (Array.isArray(c[k])) die(`${key}: cannot set inside a list; set the whole list (config set ${parts.slice(0, parts.indexOf(k) + 1).join('.')} '[...]')`); if (!Object.prototype.hasOwnProperty.call(c, k) || c[k] == null || typeof c[k] !== 'object') c[k] = {}; c = c[k]; }
  c[parts[parts.length - 1]] = val;
  writeJson(p, j);
  console.log(`${key} = ${JSON.stringify(val)}. Run gen if it affects tool files; commit .niyamsutra/niyamsutra.config.json.`);
}
