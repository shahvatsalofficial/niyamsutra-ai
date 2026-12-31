// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The full self-test: every part of every tests/selftest*.mjs file, in parallel under node:test.
//   node tests/selftest.mjs [--shard=i/n] [--only=<regex>] [--seed=1866] [--json=<file>]
//   node tests/selftest-run.mjs --verify=<dir>    add up the --json files of all shards
// SELFTEST_JOBS sets how many parts run at once.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
// one part per top-level block (more parts than blocks is harmless, fewer only means bigger parts). selftest20 walks one shared repo, so it cannot be cut.
export const PARTS = { '': 38, 14: 21, 15: 8, 16: 16, 17: 9, 18: 13, 19: 12, 20: 1 };
// assertions of a full run; fewer means a test was lost. Raise it when tests are added.
export const FLOOR = 853;

export const units = () => Object.entries(PARTS).flatMap(([v, n]) => Array.from({ length: n }, (_, i) => ({ file: `selftest${v}.mjs`, part: `${i + 1}/${n}`, name: `selftest${v} ${i + 1}/${n}` })));

export function shuffle(list, seed) { // mulberry32: the same seed always gives the same order
  const rnd = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// every unit of the suite reported once, nothing failed, and the total did not shrink
export function verify(results) {
  const seen = results.flatMap((r) => r.units);
  const problems = units().filter((u) => seen.filter((s) => s.name === u.name).length !== 1).map((u) => `${u.name}: not reported exactly once`);
  const pass = seen.reduce((a, u) => a + u.pass, 0), fail = seen.reduce((a, u) => a + u.fail, 0);
  if (fail) problems.push(`${fail} failed assertions`);
  if (pass + fail < FLOOR) problems.push(`${pass + fail} assertions, floor is ${FLOOR}`);
  return { pass, fail, problems };
}

export async function main(argv = process.argv.slice(2)) {
  const opt = Object.fromEntries(argv.map((a) => a.replace(/^--/, '').split(/=(.*)/s).slice(0, 2)));
  if (opt.verify) {
    const files = fs.readdirSync(opt.verify, { recursive: true }).filter((f) => f.endsWith('.json'));
    const r = verify(files.map((f) => JSON.parse(fs.readFileSync(path.join(opt.verify, f), 'utf8'))));
    console.log([...r.problems, `${r.pass} passed, ${r.fail} failed`].join('\n'));
    process.exit(r.problems.length ? 1 : 0);
  }
  const [k, n] = (opt.shard || '1/1').split('/').map(Number);
  const picked = units().filter((u, i) => i % n === k - 1 && new RegExp(opt.only || '').test(u.name));
  if (!picked.length) { console.log('no self-test part matches'); process.exit(1); }
  const templates = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-tpl-'));
  const done = [];
  const start = (u) => new Promise((res) => {
    const t0 = Date.now();
    const c = spawn(process.execPath, [path.join(dir, u.file)], { env: { ...process.env, SELFTEST_PART: u.part, SELFTEST_TEMPLATES: templates } });
    let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
    c.on('close', (code) => {
      const m = [...out.matchAll(/(\d+) passed, (\d+) failed/g)].pop();
      const r = { name: u.name, pass: m ? +m[1] : 0, fail: m ? +m[2] : 1, seconds: Math.round((Date.now() - t0) / 1000) };
      done.push(r);
      console.log(`${u.name}: ${r.pass} passed, ${r.fail} failed, ${r.seconds} s`);
      res({ code, out: m ? out.replace(/^ok .*\n/gm, '') : out, r });
    });
  });
  await describe('self-test', { concurrency: Number(process.env.SELFTEST_JOBS) || os.availableParallelism() }, () => {
    for (const u of shuffle(picked, Number(opt.seed ?? 1866))) test(u.name, async () => { const x = await start(u); assert.ok(x.code === 0 && !x.r.fail, x.out); });
    after(() => {
      fs.rmSync(templates, { recursive: true, force: true });
      const pass = done.reduce((a, u) => a + u.pass, 0), fail = done.reduce((a, u) => a + u.fail, 0);
      console.log(`\n${pass} passed, ${fail} failed`);
      if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ units: done }));
      if (!opt.shard && !opt.only && pass + fail < FLOOR) { console.log(`FAIL ${pass + fail} assertions, floor is ${FLOOR}`); process.exitCode = 1; }
    });
  });
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
