// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Shared by tests/selftest*.mjs: run a slice of a file's blocks, and install each kind of fixture repo only once.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// SELFTEST_PART=k/n runs every n-th top-level block, starting at the k-th. Unset runs them all.
const [K, N] = (process.env.SELFTEST_PART || '1/1').split('/').map(Number);
let block = 0;
export const part = () => block++ % N === K - 1;

let own;
const templates = () => process.env.SELFTEST_TEMPLATES || (own ||= fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-tpl-')));
process.on('exit', () => { if (own) fs.rmSync(own, { recursive: true, force: true }); });

// Fill `dir` from the template for `key`; the first caller runs build(dir) and saves a copy. Returns build's JSON result.
export function seeded(key, dir, build) {
  const t = path.join(templates(), key.replace(/[^\w.-]+/g, '_'));
  if (fs.existsSync(t)) { fs.cpSync(path.join(t, 'repo'), dir, { recursive: true }); return JSON.parse(fs.readFileSync(path.join(t, 'result.json'), 'utf8')); }
  const result = build(dir) ?? null;
  spawnSync('git', ['repack', '-adq'], { cwd: dir }); // one pack instead of thousands of loose objects: much faster to copy
  const draft = `${t}.${process.pid}`;
  fs.cpSync(dir, path.join(draft, 'repo'), { recursive: true });
  fs.writeFileSync(path.join(draft, 'result.json'), JSON.stringify(result));
  try { fs.renameSync(draft, t); } catch { fs.rmSync(draft, { recursive: true, force: true }); } // another process saved it first
  return result;
}
