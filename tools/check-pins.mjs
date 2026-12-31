// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// dependabot.yml is valid, every action and image is pinned, and every pinned image can be updated by Dependabot.
// Usage: node tools/check-pins.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const bad = [];

// Only the YAML that dependabot.yml needs (maps, lists, scalars, [a, b]); anything else throws, so it fails closed.
function yaml(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  let i = 0;
  const scalar = (s) => {
    if (/^\[.*\]$/.test(s)) return s.slice(1, -1).split(',').map((x) => scalar(x.trim())).filter((x) => x !== '');
    if (/^[[{&*|>]/.test(s)) throw new Error(`unsupported YAML: ${s}`);
    return /^\d+$/.test(s) ? Number(s) : s.replace(/^(["'])(.*)\1$/, '$2');
  };
  const block = (indent) => {
    const out = lines[i].slice(indent).startsWith('- ') ? [] : {};
    while (i < lines.length && lines[i].search(/\S/) === indent) {
      if (Array.isArray(out)) {
        const item = lines[i].slice(indent + 2);
        if (/^[\w-]+:/.test(item)) { lines[i] = ' '.repeat(indent + 2) + item; out.push(block(indent + 2)); }
        else { out.push(scalar(item)); i++; }
        continue;
      }
      const m = lines[i].trim().match(/^([\w-]+):(?:\s+(.*))?$/);
      if (!m || m[1] in out) throw new Error(`bad or repeated line: ${lines[i].trim()}`);
      i++;
      if (m[2]) out[m[1]] = scalar(m[2]);
      else if (i < lines.length && (lines[i].search(/\S/) > indent || (lines[i].search(/\S/) === indent && lines[i].trim().startsWith('- ')))) out[m[1]] = block(lines[i].search(/\S/));
      else throw new Error(`empty key: ${m[1]}`);
    }
    return out;
  };
  const doc = block(0);
  if (i !== lines.length) throw new Error(`bad indentation: ${lines[i].trim()}`);
  return doc;
}

let updates = [];
try {
  const doc = yaml(read('.github/dependabot.yml'));
  if (doc.version !== 2) bad.push('dependabot.yml: version must be 2');
  updates = Array.isArray(doc.updates) ? doc.updates : [];
  if (!updates.length) bad.push('dependabot.yml: updates is empty');
  const known = ['package-ecosystem', 'directory', 'directories', 'schedule', 'cooldown', 'groups', 'commit-message', 'open-pull-requests-limit', 'labels', 'ignore', 'allow'];
  for (const u of updates) {
    const eco = u['package-ecosystem'];
    const at = `dependabot.yml (${eco})`;
    for (const k of Object.keys(u)) if (!known.includes(k)) bad.push(`${at}: unknown key ${k}`);
    if (!['github-actions', 'docker'].includes(eco)) bad.push(`${at}: ecosystem not allowed (no npm while there are no dependencies)`);
    if (!u.directory && !u.directories) bad.push(`${at}: no directory`);
    if (u.schedule?.interval !== 'weekly') bad.push(`${at}: interval must be weekly`);
    if (!(u.cooldown?.['default-days'] >= 7)) bad.push(`${at}: cooldown of 7 days or more is needed`);
    for (const g of Object.values(u.groups || {})) {
      const t = g['update-types'];
      if (!t || t.includes('major')) bad.push(`${at}: a group must list update-types without major`);
    }
    if (eco === 'github-actions' && !Object.values(u.groups || {}).some((g) => ['minor', 'patch'].every((t) => g['update-types']?.includes(t)))) bad.push(`${at}: patch and minor must be grouped`);
  }
  if (!updates.some((u) => u['package-ecosystem'] === 'github-actions')) bad.push('dependabot.yml: github-actions is missing');
} catch (e) { bad.push(`dependabot.yml: ${e.message}`); }

const wf = '.github/workflows';
const files = fs.readdirSync(path.join(root, wf)).filter((f) => /\.ya?ml$/.test(f)).map((f) => `${wf}/${f}`);
if (fs.existsSync(path.join(root, 'action.yml'))) files.push('action.yml');
for (const f of files) {
  const text = read(f).replace(/^\s*#.*$/gm, '');
  for (const [, ref] of text.matchAll(/\buses:\s*["']?([^\s"',}]+)/g)) {
    if (ref.startsWith('docker://')) bad.push(`${f}: ${ref} has no update path; use a Dockerfile`);
    else if (!ref.startsWith('./') && !/@[0-9a-f]{40}$/.test(ref)) bad.push(`${f}: ${ref} is not pinned by full SHA`);
  }
  if (/^\s*(image|container):|sha256:[0-9a-f]{64}|\bdocker (run|pull)\b[^\n]*[\w-]+\/[\w-]+:/m.test(text)) bad.push(`${f}: image in a workflow has no update path; use a Dockerfile`);
}

const dockerDirs = updates.filter((u) => u['package-ecosystem'] === 'docker').flatMap((u) => u.directories || [u.directory]).map((d) => String(d).replace(/^\/|\/$/g, ''));
for (const f of fs.readdirSync(path.join(root, '.github'), { recursive: true }).map((x) => String(x).replace(/\\/g, '/')).filter((x) => /(^|\/)Dockerfile$/.test(x))) {
  const file = `.github/${f}`;
  for (const [, ref] of read(file).matchAll(/^FROM\s+(\S+)/gim)) if (!/:[\w.-]+@sha256:[0-9a-f]{64}$/.test(ref)) bad.push(`${file}: ${ref} needs a tag and a digest`);
  if (!dockerDirs.includes(path.posix.dirname(file))) bad.push(`${file}: no docker entry in dependabot.yml for this folder`);
}

for (const b of bad) console.log(b);
console.log(`pins: ${files.length} files, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
