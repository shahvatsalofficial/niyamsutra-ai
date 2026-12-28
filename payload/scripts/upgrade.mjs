// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// upgrade: bring this project to a newer kit version, keep your edits, run migrations.
//   upgrade --kit <kit folder> [--check] [--yes] [--force]
//   upgrade --bundle <niyamsutra-X.Y.Z.tgz> [--sha256 <hex>] [--check] [--yes]   a release file, checked BEFORE it is unpacked (no network)
//   upgrade --git <url|folder> [--ref vX.Y.Z|<commit>] --commit <sha> [--check] [--yes]   download with git (receipt first, needs --yes); the commit must match
//   upgrade --rollback [--yes]   put the previous kit back
//   --unsafe-ref: allow a moving branch (--ref <branch>, --channel main) and no --commit. HUMAN-ONLY.
// --check shows current / available / migrations, changes nothing. Without --yes the plan is shown and nothing is changed.
// What runs: the kit's own install.mjs for THIS project (files you edited are kept; new defaults land as *.kit-new), then the migrations
// <kit>/migrations/<version>.mjs for every version newer than yours, in order, then gen. Set NIYAMSUTRA_KIT to skip --kit.
// Upgrading RUNS CODE from the kit (its install.mjs and migrations) with your rights, so a download is verified first. --kit is a folder you already trust.
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, ASD, read, die, config, humanOnly } from './lib.mjs';
import { egress } from './egress.mjs';

const parse = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v).trim()); return m ? [+m[1], +m[2], +m[3]] : null; };
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
const tempDir = () => { const t = fs.mkdtempSync(path.join(os.tmpdir(), 'niyamsutra-kit-')); process.on('exit', () => { try { fs.rmSync(t, { recursive: true, force: true }); } catch { /* left for the OS cleanup */ } }); return t; }; // die() exits without running finally
const value = (x) => (x && x !== true ? String(x) : '');
const BACKUP = () => path.join(ASD, 'rollback');
const KEEP_OUT = new Set(['rollback', 'data', 'reports', 'artifacts']); // the project's own records are never rolled back

// the release file is hashed against --sha256, or a SHA256SUMS.txt / <file>.sha256 next to it, and unpacked only when equal
function unpack(file, want) {
  if (!fs.existsSync(file)) die('no such file: ' + file);
  const name = path.basename(file), dir = path.dirname(path.resolve(file));
  if (!want) for (const f of [name + '.sha256', 'SHA256SUMS.txt']) {
    let t = ''; try { t = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    const line = t.split(/\r?\n/).find((l) => l.trim().split(/\s+\*?/)[1] === name || /^[0-9a-f]{64}$/i.test(l.trim()));
    if (line) { want = line.trim().split(/\s+/)[0]; break; }
  }
  if (!/^[0-9a-f]{64}$/i.test(want)) die('no checksum for ' + name + ': pass --sha256 <hex> (SHA256SUMS.txt on the GitHub release), or keep that file next to the bundle');
  const got = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (got !== want.toLowerCase()) die(`checksum mismatch for ${name}: expected ${want.toLowerCase()}, got ${got}. Nothing was unpacked or run.`);
  const out = tempDir();
  fs.copyFileSync(file, path.join(out, 'kit.tgz'));
  const r = spawnSync('tar', ['-xzf', 'kit.tgz'], { cwd: out, encoding: 'utf8' });
  if (r.status !== 0) die('could not unpack ' + name + ': ' + (r.stderr || r.error?.message || '').trim().split('\n')[0]);
  console.log('checksum verified: ' + got);
  return path.join(out, 'package');
}

// every kit file with its hash, so the change list and the rollback copy agree
function snapshot(dir, base = dir, out = new Map()) {
  for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
    if (dir === base && KEEP_OUT.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) snapshot(p, base, out); else out.set(path.relative(base, p).replace(/\\/g, '/'), crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'));
  }
  return out;
}
function backup(files) {
  fs.rmSync(BACKUP(), { recursive: true, force: true });
  for (const f of files.keys()) { const to = path.join(BACKUP(), 'kit', f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(ASD, f), to); }
  fs.writeFileSync(path.join(BACKUP(), '.gitignore'), '*\n');
}
function regen() {
  const g = spawnSync(process.execPath, [path.join(ASD, 'scripts', 'niyamsutra.mjs'), 'gen'], { encoding: 'utf8' });
  if (g.status) die('the files were refreshed but gen failed: ' + ((g.stderr || g.stdout || '').trim().split('\n').pop()) + ' (fix the cause, then run: node .niyamsutra/scripts/niyamsutra.mjs gen)');
  console.log((g.stdout || '').trim());
}
function rollback(yes) {
  const kept = path.join(BACKUP(), 'kit');
  if (!fs.existsSync(kept)) die('no rollback copy (one is made by each upgrade)');
  const old = read(path.join(kept, 'VERSION')).trim();
  if (!yes) { console.log(`Nothing changed. Run again with --yes to put kit ${old} back.`); return; }
  for (const f of snapshot(ASD).keys()) if (!fs.existsSync(path.join(kept, f))) fs.rmSync(path.join(ASD, f), { force: true });
  fs.cpSync(kept, ASD, { recursive: true });
  regen();
  console.log('rolled back to ' + old);
}

const isKit = (d) => fs.existsSync(path.join(d, 'install.mjs')) && fs.existsSync(path.join(d, 'payload', 'VERSION'));

export async function run(a) {
  if (a.yes && !a.check) humanOnly('upgrade --yes (it runs code from the kit folder)');
  if (a['unsafe-ref']) humanOnly('upgrade --unsafe-ref (it runs code nobody verified)');
  if (a.rollback) return rollback(a.yes);
  const have = read(path.join(ASD, 'VERSION')).trim();
  if (!parse(have)) die('cannot read the installed kit version (.niyamsutra/VERSION)');
  let kit = a.kit && a.kit !== true ? path.resolve(String(a.kit)) : process.env.NIYAMSUTRA_KIT ? path.resolve(process.env.NIYAMSUTRA_KIT) : '';
  if (value(a.bundle)) kit = unpack(path.resolve(value(a.bundle)), value(a.sha256));
  else if (a.git && a.git !== true) {
    const src = String(a.git);
    const localRepo = fs.existsSync(src) && fs.statSync(src).isDirectory(); // a folder on this machine: nothing leaves it
    if (!localRepo) {
      if (!a.yes) die('--git downloads the kit from ' + src.replace(/\/\/[^/@]+@/, '//') + ' (an egress receipt is written first). Add --yes to allow it, or use --kit <folder>.');
      if (!/^(https:\/\/|git@|ssh:\/\/)/.test(src)) die('--git must be an https:// or ssh URL (or a folder on this machine)');
    }
    const channel = String(a.channel && a.channel !== true ? a.channel : config().upgrade?.channel || 'stable');
    if (!['stable', 'main'].includes(channel)) die('--channel must be stable (the newest release tag) or main (every merge)');
    let ref = value(a.ref);
    const unsafe = !!a['unsafe-ref'], pin = value(a.commit).toLowerCase();
    if (pin && !/^[0-9a-f]{40}$/.test(pin)) die('--commit must be the full 40-character commit id');
    if (!unsafe && (channel === 'main' || (ref && !/^(v?\d+\.\d+\.\d+|[0-9a-f]{40})$/i.test(ref)))) die((ref || 'the main branch') + ' can move under you: use a release tag vX.Y.Z or a commit id, or --unsafe-ref (a person only)');
    if (!localRepo) egress({ kind: 'git-clone', target: src, bytes: 0, why: 'niyamsutra upgrade (' + (ref || channel) + ')' });
    if (!ref && channel === 'stable') {
      const lr = spawnSync('git', ['ls-remote', '--tags', '--refs', '--', src], { encoding: 'utf8' });
      if (lr.status) die('could not list the release tags: ' + (lr.stderr || '').trim().split('\n').pop());
      const tags = lr.stdout.split('\n').map((l) => /refs\/tags\/(v?\d+\.\d+\.\d+)$/.exec(l)).filter(Boolean).map((m) => m[1]).sort((x, y) => cmp(y.replace(/^v/, ''), x.replace(/^v/, '')));
      if (!tags.length) die('no release tags (vX.Y.Z) found there. Use --channel main, or --ref <branch or tag>.');
      ref = tags[0];
    }
    console.log(ref ? 'source: ' + ref + (channel === 'stable' && !a.ref ? ' (newest release tag, channel stable)' : '') : 'source: default branch (channel main)');
    const tmp = tempDir();
    const commitRef = /^[0-9a-f]{40}$/i.test(ref);
    const r = spawnSync('git', ['clone', ...(commitRef ? [] : ['--depth', '1', ...(ref ? ['--branch', ref] : [])]), '--', src, tmp], { encoding: 'utf8' });
    if (r.status) die('git clone failed: ' + (r.stderr || '').trim().split('\n').pop());
    if (commitRef) { const c = spawnSync('git', ['-C', tmp, 'checkout', '-q', '--detach', ref], { encoding: 'utf8' }); if (c.status) die('no commit ' + ref + ' there'); }
    const head = spawnSync('git', ['-C', tmp, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    console.log('commit: ' + head);
    if (pin && head !== pin) die(`commit mismatch: expected ${pin}, got ${head}. Nothing from the download was run.`);
    if (!pin && !unsafe && !commitRef && a.yes && !a.check) die(`not verified: compare ${head} with the commit on the release page, then run again with --commit ${head}`);
    kit = tmp;
  }
  if (!kit) die('say where the new kit is: --bundle <release .tgz>, --kit <folder>, --git <url>, or set NIYAMSUTRA_KIT');
    if (!isKit(kit)) die(kit + ' is not an NiyamSutra kit folder (needs install.mjs and payload/)');
    const want = read(path.join(kit, 'payload', 'VERSION')).trim();
    if (!parse(want)) die('the kit has no readable version');
    const migDir = path.join(kit, 'migrations');
    const migs = fs.existsSync(migDir) ? fs.readdirSync(migDir).filter((f) => /^\d+\.\d+\.\d+\.mjs$/.test(f)).map((f) => f.replace(/\.mjs$/, '')).filter((v) => cmp(v, have) > 0 && cmp(v, want) <= 0).sort(cmp) : [];
    console.log(`installed ${have}, available ${want}${cmp(want, have) === 0 ? ' (same version: files are refreshed)' : ''}; migrations to run: ${migs.length ? migs.join(', ') : 'none'}`);
    if (cmp(want, have) < 0 && !a.force) die('the kit is OLDER than the installed version. Use --force only if you mean it.');
    if (a.check) return;
    if (!a.yes) { console.log(`Nothing changed. Run again with --yes to upgrade ${ROOT}.`); return; }
    const before = snapshot(ASD);
    backup(before);
    const ins = spawnSync(process.execPath, [path.join(kit, 'install.mjs'), ROOT, '--quiet'], { encoding: 'utf8' });
    if (ins.status) die('installer failed:\n' + ((ins.stdout || '') + (ins.stderr || '')).trim().split('\n').slice(-6).join('\n'));
    for (const v of migs) {
      const m = await import(pathToFileURL(path.join(migDir, v + '.mjs')).href);
      await m.migrate({ root: ROOT, from: have, to: v, log: (x) => console.log(`  [${v}] ${x}`) });
    }
    regen();
    const after = snapshot(ASD);
    const changed = [...after].filter(([f, h]) => before.get(f) !== h).map(([f]) => (before.has(f) ? 'changed ' : 'added ') + f).concat([...before.keys()].filter((f) => !after.has(f)).map((f) => 'removed ' + f));
    console.log(`kit files: ${changed.length} added, changed or removed${changed.slice(0, 20).map((c) => '\n  ' + c).join('')}${changed.length > 20 ? '\n  ...' : ''}`);
    console.log('previous kit kept: node .niyamsutra/scripts/niyamsutra.mjs upgrade --rollback --yes');
    console.log(`upgraded ${have} -> ${read(path.join(ASD, 'VERSION')).trim()}. Check *.kit-new files (your edits were kept), then: gate, commit.`);
}
