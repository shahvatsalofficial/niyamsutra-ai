// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// upgrade: bring this project to a newer kit version, keep your edits, run migrations.
//   upgrade --kit <kit folder> [--check] [--yes] [--force]
//   upgrade --git <url|folder> [--channel stable|main] [--ref <tag>] [--check] [--yes]   downloads the kit with git (receipt first, needs --yes; stable = newest vX.Y.Z tag, main = every merge)
// --check shows current / available / migrations, changes nothing. Without --yes the plan is shown and nothing is changed.
// What runs: the kit's own install.mjs for THIS project (files you edited are kept; new defaults land as *.kit-new), then the migrations
// <kit>/migrations/<version>.mjs for every version newer than yours, in order, then gen. Set NIYAMSUTRA_KIT to skip --kit.
// WARNING: this RUNS CODE from the kit folder (its install.mjs and migrations) with your rights. Only use a kit you trust; --git has no pin or checksum.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, ASD, read, die, config, humanOnly } from './lib.mjs';
import { egress } from './egress.mjs';

const parse = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v).trim()); return m ? [+m[1], +m[2], +m[3]] : null; };
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
const isKit = (d) => fs.existsSync(path.join(d, 'install.mjs')) && fs.existsSync(path.join(d, 'payload', 'VERSION'));

export async function run(a) {
  if (a.yes && !a.check) humanOnly('upgrade --yes (it runs code from the kit folder)');
  const have = read(path.join(ASD, 'VERSION')).trim();
  if (!parse(have)) die('cannot read the installed kit version (.niyamsutra/VERSION)');
  let kit = a.kit && a.kit !== true ? path.resolve(String(a.kit)) : process.env.NIYAMSUTRA_KIT ? path.resolve(process.env.NIYAMSUTRA_KIT) : '';
  let tmp = '';
  if (a.git && a.git !== true) {
    const src = String(a.git);
    const localRepo = fs.existsSync(src) && fs.statSync(src).isDirectory(); // a folder on this machine: nothing leaves it
    if (!localRepo) {
      if (!a.yes) die('--git downloads the kit from ' + src.replace(/\/\/[^/@]+@/, '//') + ' (an egress receipt is written first). Add --yes to allow it, or use --kit <folder>.');
      if (!/^(https:\/\/|git@|ssh:\/\/)/.test(src)) die('--git must be an https:// or ssh URL (or a folder on this machine)');
    }
    const channel = String(a.channel && a.channel !== true ? a.channel : config().upgrade?.channel || 'stable');
    if (!['stable', 'main'].includes(channel)) die('--channel must be stable (the newest release tag) or main (every merge)');
    let ref = a.ref && a.ref !== true ? String(a.ref) : '';
    if (!localRepo) egress({ kind: 'git-clone', target: src, bytes: 0, why: 'niyamsutra upgrade (' + (ref || channel) + ')' });
    if (!ref && channel === 'stable') {
      const lr = spawnSync('git', ['ls-remote', '--tags', '--refs', '--', src], { encoding: 'utf8' });
      if (lr.status) die('could not list the release tags: ' + (lr.stderr || '').trim().split('\n').pop());
      const tags = lr.stdout.split('\n').map((l) => /refs\/tags\/(v?\d+\.\d+\.\d+)$/.exec(l)).filter(Boolean).map((m) => m[1]).sort((x, y) => cmp(y.replace(/^v/, ''), x.replace(/^v/, '')));
      if (!tags.length) die('no release tags (vX.Y.Z) found there. Use --channel main, or --ref <branch or tag>.');
      ref = tags[0];
    }
    console.log(ref ? 'source: ' + ref + (channel === 'stable' && !a.ref ? ' (newest release tag, channel stable)' : '') : 'source: default branch (channel main)');
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-kit-'));
    process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp folder: removed at the next run of the OS cleanup */ } }); // die() exits without running finally
    const args = ['clone', '--depth', '1', ...(ref ? ['--branch', ref] : []), '--', src, tmp];
    const r = spawnSync('git', args, { encoding: 'utf8' });
    if (r.status) die('git clone failed: ' + (r.stderr || '').trim().split('\n').pop());
    kit = tmp;
  }
  if (!kit) die('say where the new kit is: --kit <folder>, --git <url>, or set NIYAMSUTRA_KIT');
  try {
    if (!isKit(kit)) die(kit + ' is not an NiyamSutra kit folder (needs install.mjs and payload/)');
    const want = read(path.join(kit, 'payload', 'VERSION')).trim();
    if (!parse(want)) die('the kit has no readable version');
    const migDir = path.join(kit, 'migrations');
    const migs = fs.existsSync(migDir) ? fs.readdirSync(migDir).filter((f) => /^\d+\.\d+\.\d+\.mjs$/.test(f)).map((f) => f.replace(/\.mjs$/, '')).filter((v) => cmp(v, have) > 0 && cmp(v, want) <= 0).sort(cmp) : [];
    console.log(`installed ${have}, available ${want}${cmp(want, have) === 0 ? ' (same version: files are refreshed)' : ''}; migrations to run: ${migs.length ? migs.join(', ') : 'none'}`);
    if (cmp(want, have) < 0 && !a.force) die('the kit is OLDER than the installed version. Use --force only if you mean it.');
    if (a.check) return;
    if (!a.yes) { console.log(`Nothing changed. Run again with --yes to upgrade ${ROOT}.`); return; }
    const ins = spawnSync(process.execPath, [path.join(kit, 'install.mjs'), ROOT, '--quiet'], { encoding: 'utf8' });
    if (ins.status) die('installer failed:\n' + ((ins.stdout || '') + (ins.stderr || '')).trim().split('\n').slice(-6).join('\n'));
    for (const v of migs) {
      const m = await import(pathToFileURL(path.join(migDir, v + '.mjs')).href);
      await m.migrate({ root: ROOT, from: have, to: v, log: (x) => console.log(`  [${v}] ${x}`) });
    }
    const g = spawnSync(process.execPath, [path.join(ASD, 'scripts', 'niyamsutra.mjs'), 'gen'], { encoding: 'utf8' });
    if (g.status) die('the files were refreshed but gen failed: ' + ((g.stderr || g.stdout || '').trim().split('\n').pop()) + ' (fix the cause, then run: node .niyamsutra/scripts/niyamsutra.mjs gen)');
    console.log((g.stdout || '').trim());
    console.log(`upgraded ${have} -> ${read(path.join(ASD, 'VERSION')).trim()}. Check *.kit-new files (your edits were kept), then: gate, commit.`);
  } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
}
