// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Takes the kit out again. install.mjs records what it created and changed; only that is undone,
// and a file edited since then is kept. Usage: npx niyamsutra uninstall [folder]   (a person only)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const RECORD = '.niyamsutra/.install-record.json';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', windowsHide: true });
// where the installer writes: top-level files, dot folders, docs and the crew folder
const OWN = /^(\..*|documents|docs|niyamsutra-crew)$/;

export function snapshot(target) {
  const files = new Map(), dirs = new Set();
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(target, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.name === '.git' || e.name === 'node_modules') continue;
      if (e.isDirectory()) { if (rel || OWN.test(e.name)) { dirs.add(p); walk(p); } }
      else if (e.isFile() && p !== RECORD) files.set(p, fs.readFileSync(path.join(target, p)));
    }
  };
  walk('');
  return { files, dirs };
}

const read = (target) => { try { return JSON.parse(fs.readFileSync(path.join(target, RECORD), 'utf8')); } catch { return null; } };

export function record(target, before, hooksPath) {
  const old = read(target);
  // an install made before records existed: what it created cannot be told apart, so record nothing
  if (!old && before.files.has('.niyamsutra/.kit-manifest.json')) return false;
  const rec = old || { created: {}, modified: {}, dirs: [], hooksPath: null };
  const after = snapshot(target);
  // content of a git-ignored file is never copied into the record: it may hold a secret
  const changed = [...after.files.keys()].filter((p) => before.files.has(p) && !before.files.get(p).equals(after.files.get(p)));
  const ignored = new Set(changed.length ? git(target, 'check-ignore', ...changed).stdout.split('\n').filter(Boolean) : []);
  for (const [p, now] of after.files) {
    const was = before.files.get(p);
    if (was && was.equals(now)) continue;
    const entry = rec.created[p] || rec.modified[p];
    if (entry) { entry.after = was && sha(was) === entry.after ? sha(now) : null; continue; } // null: you edited it, keep it
    if (!was) rec.created[p] = { after: sha(now) };
    else rec.modified[p] = { before: ignored.has(p) ? null : was.toString('base64'), after: sha(now) };
  }
  rec.dirs = [...new Set([...rec.dirs, ...[...after.dirs].filter((d) => !before.dirs.has(d))])];
  rec.hooksPath = hooksPath || rec.hooksPath;
  fs.writeFileSync(path.join(target, RECORD), JSON.stringify(rec, null, 1) + '\n');
  return true;
}

export function undo(target) {
  const rec = read(target);
  if (!rec) return null;
  const inside = (p) => { // the record is a file in the project: never follow it outside
    const full = path.resolve(target, p);
    const rel = path.relative(target, full);
    return rel && !rel.startsWith('..') && !path.isAbsolute(rel) && rel.split(path.sep)[0] !== '.git' ? full : null;
  };
  const kept = [];
  let removed = 0, restored = 0;
  // one open file for the check and the write; a link that leads elsewhere is kept, never followed
  const untouched = (p, e, use) => {
    const f = inside(p);
    if (!f) return;
    let fd;
    try { fd = fs.openSync(f, 'r+'); } catch { return; } // already gone
    try {
      if (fs.realpathSync(f) !== path.join(fs.realpathSync(target), p) || sha(fs.readFileSync(fd)) !== e.after) kept.push(p);
      else use(fd, f);
    } finally { fs.closeSync(fd); }
  };
  for (const [p, e] of Object.entries(rec.modified)) untouched(p, e, (fd) => {
    if (e.before === null) return kept.push(p);
    const old = Buffer.from(e.before, 'base64');
    fs.ftruncateSync(fd, 0);
    fs.writeSync(fd, old, 0, old.length, 0);
    restored++;
  });
  for (const [p, e] of Object.entries(rec.created)) untouched(p, e, (fd, f) => { fs.rmSync(f); removed++; });
  if (rec.hooksPath && git(target, 'config', 'core.hooksPath').stdout.trim() === rec.hooksPath) git(target, 'config', '--unset', 'core.hooksPath');
  fs.rmSync(path.join(target, RECORD));
  for (const d of [...rec.dirs].sort((a, b) => b.length - a.length)) { const f = inside(d); if (f) try { fs.rmdirSync(f); } catch { /* still holds files */ } }
  return { removed, restored, kept };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const target = path.resolve(process.argv[2] || process.cwd());
  const { humanOnly } = await import(new URL('./lib.mjs', import.meta.url));
  humanOnly('uninstall');
  const r = undo(target);
  if (!r) { console.error(`niyamsutra uninstall: no install record in ${target} (installed by 0.4.0 or older, or not installed). Nothing was changed.`); process.exit(1); }
  console.log(`NiyamSutra removed: ${r.removed} files deleted, ${r.restored} restored.${r.kept.length ? `\nKept because you changed them (check by hand):\n  ${r.kept.join('\n  ')}` : ''}`);
}
