// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// cleanroom [--docker IMAGE] [--keep-env] [--only build,test] [--keep]: "does it work on a fresh checkout?"
// Clones the COMMITTED state of this repository into a temporary folder, installs, then runs your configured build / lint / test commands there with a
// minimal environment (no tokens, no local config), so "works on my machine" is found before CI finds it. With --docker the commands run in that image.
// The kit's own network rule is unchanged: the commands are yours (npm ci downloads packages); nothing is sent by the kit.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, config, git, die } from './lib.mjs';

const ORDER = ['install', 'build', 'lint', 'test'];
function detectInstall(dir) {
  if (fs.existsSync(path.join(dir, 'package-lock.json'))) return 'npm ci';
  if (fs.existsSync(path.join(dir, 'pnpm-lock.yaml'))) return 'pnpm install --frozen-lockfile';
  if (fs.existsSync(path.join(dir, 'yarn.lock'))) return 'yarn install --frozen-lockfile';
  if (fs.existsSync(path.join(dir, 'package.json'))) return 'npm install';
  return '';
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function run(a) {
  const cfg = config(), cmds = cfg.commands || {};
  const only = a.only && a.only !== true ? String(a.only).split(',') : ORDER;
  const dirty = git(['status', '--porcelain']).split('\n').filter(Boolean).length;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-clean-'));
  process.on('exit', () => { if (!a.keep) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the next run sweeps it */ } });
  const clone = path.join(tmp, 'work');
  const c = spawnSync('git', ['clone', '-q', '--no-hardlinks', ROOT, clone], { encoding: 'utf8' });
  if (c.status !== 0) die('could not clone this repository: ' + (c.stderr || '').trim().slice(0, 200));
  console.log(`fresh checkout of ${git(['rev-parse', '--short', 'HEAD'])} in ${a.keep ? clone : 'a temporary folder'}${dirty ? `\nNOTE: ${dirty} uncommitted change(s) are NOT in this checkout. Commit them to test them.` : ''}`);
  const minimal = { PATH: process.env.PATH, Path: process.env.Path, HOME: tmp, USERPROFILE: tmp, TEMP: os.tmpdir(), TMP: os.tmpdir(), SystemRoot: process.env.SystemRoot, CI: '1', APPDATA: path.join(tmp, 'appdata'), npm_config_cache: path.join(os.homedir(), '.npm') };
  const env = a['keep-env'] ? { ...process.env, CI: '1' } : Object.fromEntries(Object.entries(minimal).filter(([, v]) => v));
  let docker = '';
  if (a.docker && a.docker !== true) { docker = String(a.docker); if (!/^[\w][\w./:@-]{0,120}$/.test(docker)) die('--docker needs an image name like node:20'); if (spawnSync('docker', ['--version'], { encoding: 'utf8' }).status !== 0) die('docker is not installed or not running'); }
  const rows = []; let failed = false;
  for (const k of ORDER) {
    if (!only.includes(k)) continue;
    let list = [].concat(cmds[k] || []).filter((x) => typeof x === 'string' && x.trim());
    if (k === 'install' && !list.length) { const d = detectInstall(clone); list = d ? [d] : []; }
    if (!list.length) { rows.push([k, 'not configured', '']); continue; }
    if (failed) { rows.push([k, 'skipped (an earlier step failed)', '']); continue; }
    const t0 = Date.now(); let ok = true, tail = '';
    for (const cmd of list) {
      const r = docker ? spawnSync('docker', ['run', '--rm', '-v', `${clone}:/w`, '-w', '/w', docker, 'sh', '-c', cmd], { encoding: 'utf8', timeout: 30 * 60000, maxBuffer: 50 * 1024 * 1024 })
        : spawnSync(cmd, { cwd: clone, shell: true, encoding: 'utf8', env, timeout: 30 * 60000, maxBuffer: 50 * 1024 * 1024 });
      if (r.status !== 0) { ok = false; tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-4).join(' | ').slice(0, 400); if (r.error) tail = r.error.code === 'ETIMEDOUT' ? 'timed out' : r.error.message; break; }
    }
    if (!ok) failed = true;
    rows.push([k, ok ? 'PASS' : 'FAIL', `${((Date.now() - t0) / 1000).toFixed(1)} s${ok ? '' : ': ' + tail}`]);
  }
  for (const r of rows) console.log(`${r[1].padEnd(34)} ${r[0]}${r[2] ? '  ' + r[2] : ''}`);
  const ran = rows.filter((r) => (r[1] === 'PASS' || r[1] === 'FAIL') && r[0] !== 'install'); // installing alone proves nothing
  console.log(failed ? '\nFAILED on a fresh checkout: it depends on something that is not committed (a file, a global tool, an environment variable).' : ran.length ? `\nPassed on a fresh checkout${docker ? ' in ' + docker : ''}.` : '\nNothing was run: set commands.build / lint / test in .niyamsutra/niyamsutra.config.json.');
  await sleep(0);
  process.exitCode = failed || !ran.length ? 1 : 0;
}
