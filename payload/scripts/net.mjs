// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The only module that opens a connection from Node (gh, glab and git child processes record through allow()). Nothing leaves the machine unless a command was told to (--yes, --online, a URL, or config);
// every call off the machine gets a receipt first; NIYAMSUTRA_OFFLINE=1 or config net.offline stops them all.
//   offline                  what is switched on, and how old the offline data is
//   offline export <file>    the fetched advisory and end-of-life data as one bundle with a checksum and date
//   offline import <file>    check that bundle and use it (for a machine with no network)
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { ASD, config, read, write, readJson, die, safeOut } from './lib.mjs';
import { egress } from './egress.mjs';

export const isLocal = (target) => { try { return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(new URL(target).hostname); } catch { return false; } };
export const offline = () => process.env.NIYAMSUTRA_OFFLINE === '1' || config().net?.offline === true;
export const online = (a = {}) => !offline() && (!!a.online || config().net?.online === true);

// call before anything that leaves the machine, including git and gh
export function allow(target, { kind, why = '', bytes = 0 }) {
  if (isLocal(target)) return;
  if (offline()) throw new Error(`offline mode: ${kind} to ${String(target).split('?')[0]} was not sent`);
  egress({ kind, target: String(target), bytes, why });
}
export async function netFetch(url, init = {}, what = { kind: 'http' }) {
  allow(String(url), what);
  return fetch(url, init);
}
// the browser's own DevTools port only
export function localRequest(opts, cb) {
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(opts.host)) throw new Error('localRequest is for this machine only, not ' + opts.host);
  return http.request(opts, cb);
}

const SETS = { intel: ['intel-snapshot.json', 7], eol: ['eol-snapshot.json', 30] };
const file = (n) => path.join(ASD, 'reports', n);
const sum = (data) => crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');

export function freshness(data, now = Date.now()) {
  return Object.entries(SETS).map(([name, [, max]]) => {
    const at = data[name]?.fetchedAt, age = Math.floor((now - Date.parse(at)) / 864e5);
    return { name, at: at || '', age: at ? age : null, max, state: !at ? 'NOT_RUN' : age <= max ? 'OK' : 'WARN' };
  });
}
export const bundle = (data, version, now = Date.now()) => ({ kind: 'niyamsutra-offline', version, date: new Date(now).toISOString(), sha256: sum(data), data });
export function openBundle(text) {
  let b; try { b = JSON.parse(text); } catch { throw new Error('not an offline bundle'); }
  if (b?.kind !== 'niyamsutra-offline' || !b.data) throw new Error('not an offline bundle');
  if (sum(b.data) !== b.sha256) throw new Error('checksum does not match: the bundle was changed or damaged');
  return b;
}

export async function run(a) {
  const [cmd, target] = a._;
  const data = Object.fromEntries(Object.entries(SETS).map(([k, [f]]) => [k, readJson(file(f), null)]).filter(([, v]) => v));
  if (cmd === 'export') {
    if (!target) die('usage: offline export <file>');
    const b = bundle(data, read(path.join(ASD, 'VERSION')).trim());
    write(safeOut(target, 'offline export'), JSON.stringify(b));
    console.log(`bundle written: ${Object.keys(data).join(', ') || 'no data yet'}; sha256 ${b.sha256}`);
    return;
  }
  if (cmd === 'import') {
    if (!target || !fs.existsSync(target)) die('usage: offline import <file>');
    let b; try { b = openBundle(read(target)); } catch (e) { die(e.message); }
    for (const [k, v] of Object.entries(b.data)) if (SETS[k]) write(file(SETS[k][0]), JSON.stringify(v, null, 2) + '\n');
    console.log(`imported bundle of ${b.date.slice(0, 10)} (kit ${b.version})`);
    return;
  }
  console.log(`network: ${offline() ? 'OFF (offline mode)' : online() ? 'on (config net.online)' : 'only when a command is told to (--yes, --online, a URL)'}`);
  for (const s of freshness(data)) console.log(`${s.state.padEnd(8)} ${s.name}: ${s.at ? `fetched ${s.at.slice(0, 10)}, ${s.age} day(s) old (limit ${s.max})` : `no data yet: run \`${s.name} --yes\` or \`offline import\``}`);
}
