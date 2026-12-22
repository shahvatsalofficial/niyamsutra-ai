// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Release notes without merge conflicts: every branch writes ONE small fragment file; a person stamps the release at merge time.
//   release fragment [--bump patch|minor|major] [--note "text"] [--name n] [--force]   write changelog.d/<branch>.md (from your commits if no --note)
//   release plan                       fragments waiting, the bump they ask for, the next version
//   release stamp [--version X.Y.Z] [--yes]   HUMAN-ONLY. Folds fragments into CHANGELOG.md, bumps VERSION (or package.json), removes the fragments. Dry run without --yes.
// Version policy: patch unless a fragment asks for more. Version lives in VERSION (first line) or package.json "version".
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, config, git, read, write, die, humanOnly, slug, currentBranch, me, today, parseFM } from './lib.mjs';

const dir = () => path.join(ROOT, 'changelog.d');
const SECTIONS = ['Added', 'Changed', 'Fixed', 'Security', 'Removed'];
const parse = (v) => { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v).trim()); return m ? [+m[1], +m[2], +m[3]] : null; };
export function currentVersion() {
  const vf = read(path.join(ROOT, 'VERSION')).split(/\r?\n/)[0].trim();
  if (vf && !parse(vf)) die(`VERSION contains "${vf}", which is not X.Y.Z. Fix it by hand; release will not guess.`);
  const v = vf;
  if (parse(v)) return { v, file: 'VERSION' };
  try { const j = JSON.parse(read(path.join(ROOT, 'package.json'))); if (parse(j.version)) return { v: j.version, file: 'package.json' }; } catch { /* none */ }
  return { v: '0.0.0', file: 'VERSION' };
}
export const bump = (v, kind) => { const [a, b, c] = parse(v); return kind === 'major' ? `${a + 1}.0.0` : kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`; };
const RANK = { patch: 0, minor: 1, major: 2 };
function fragments() {
  if (!fs.existsSync(dir())) return [];
  return fs.readdirSync(dir()).filter((f) => f.endsWith('.md') && !/^readme/i.test(f)).sort().map((f) => {
    const { fm, body } = parseFM(read(path.join(dir(), f)));
    const kind = fm.bump && RANK[fm.bump] !== undefined ? fm.bump : 'patch';
    const groups = {};
    let cur = 'Changed';
    for (const l of body.split(/\r?\n/)) {
      const h = /^###\s+(\w+)/.exec(l);
      if (h) { cur = SECTIONS.find((s) => s.toLowerCase() === h[1].toLowerCase()) || 'Changed'; continue; }
      if (/^\s*[-*]\s+\S/.test(l)) (groups[cur] ||= []).push(l.replace(/^\s*[-*]\s+/, '').trim() + (fm.by ? ` (@${String(fm.by).replace(/^@/, '')})` : ''));
    }
    return { file: f, kind, groups };
  });
}
function fromCommits() {
  const base = config().branches?.protected?.[0] || 'main';
  const log = git(['log', '--format=%s', `${base}..HEAD`]) || git(['log', '-10', '--format=%s']);
  const g = {};
  for (const s of log.split('\n').filter(Boolean)) {
    const m = /^(\w+)(?:\([^)]*\))?(!)?:\s*(.+)$/.exec(s);
    if (!m || /^(docs|chore|test|ci|build|style)$/.test(m[1]) || /niyamsutra report|maturity scan/i.test(m[3])) continue;
    (g[m[1] === 'feat' ? 'Added' : m[1] === 'fix' ? 'Fixed' : 'Changed'] ||= []).push(m[3]);
  }
  return g;
}

export async function run(a) {
  const sub = a._[0] || 'plan';
  if (sub === 'fragment') {
    const branch = currentBranch();
    const name = slug(a.name && a.name !== true ? a.name : branch) || 'change';
    const f = path.join(dir(), name + '.md');
    if (fs.existsSync(f) && !a.force) die(`changelog.d/${name}.md exists (edit it, or --force)`);
    const kind = a.bump && a.bump !== true ? String(a.bump) : 'patch';
    if (RANK[kind] === undefined) die('--bump must be patch, minor or major');
    let body;
    if (a.note && a.note !== true) body = `### Changed\n- ${String(a.note).trim()}\n`;
    else { const g = fromCommits(); body = Object.keys(g).length ? SECTIONS.filter((s) => g[s]).map((s) => `### ${s}\n${g[s].map((x) => '- ' + x).join('\n')}\n`).join('\n') : '### Changed\n- <describe the change for a user of this project>\n'; }
    write(f, `---\nbump: ${kind}\nby: ${me().replace(/\s+/g, '')}\n---\n${body}`);
    console.log(`written changelog.d/${name}.md (bump ${kind}). Edit the text for your users, commit it with the branch. Never edit CHANGELOG.md or VERSION on a branch.`);
    return;
  }
  const fr = fragments();
  const cur = currentVersion();
  if (sub === 'stamp' && fr.some((x) => Object.values(x.groups).flat().some((l) => /<describe/.test(l)))) die('a fragment still has the placeholder text "<describe ...>". Write the real note first.');
  const top = fr.reduce((m, x) => (RANK[x.kind] > RANK[m] ? x.kind : m), 'patch');
  const next = bump(cur.v, top);
  if (sub === 'plan') {
    console.log(`current ${cur.v} (${cur.file}); ${fr.length} fragment(s); bump ${top} -> ${fr.length ? next : '(nothing to release)'}`);
    for (const x of fr) console.log(`  changelog.d/${x.file}  [${x.kind}]  ${Object.values(x.groups).flat().length} line(s)`);
    return;
  }
  if (sub !== 'stamp') die('usage: release fragment | plan | stamp');
  humanOnly('release stamp');
  if (!fr.length) die('no fragments in changelog.d: nothing to release');
  const version = a.version && a.version !== true ? String(a.version) : next;
  if (!parse(version)) die('--version must look like 1.2.3');
  const all = {};
  for (const x of fr) for (const [k, v] of Object.entries(x.groups)) (all[k] ||= []).push(...v);
  const section = `## [${version}] - ${today()}\n${SECTIONS.filter((s) => all[s]).map((s) => `\n### ${s}\n${all[s].map((x) => '- ' + x).join('\n')}`).join('\n')}\n`;
  console.log(section);
  if (!a.yes) { console.log(`Dry run. ${cur.v} -> ${version}. Add --yes to write CHANGELOG.md, ${cur.file} and remove ${fr.length} fragment(s).`); return; }
  const cl = path.join(ROOT, 'CHANGELOG.md');
  const old0 = read(cl) || '# Changelog\n';
  const crlf = old0.includes('\r\n'), old = old0.replace(/\r\n/g, '\n');
  const i = old.search(/^## (?!\[Unreleased\])/mi); // after an [Unreleased] heading, before the newest release
  const out2 = i < 0 ? old.replace(/\s*$/, '\n\n') + section : old.slice(0, i) + section + '\n' + old.slice(i);
  write(cl, crlf ? out2.replace(/\n/g, '\r\n') : out2);
  if (cur.file === 'package.json') { const p = path.join(ROOT, 'package.json'); write(p, read(p).replace(/("version"\s*:\s*")[^"]+(")/, (m, x, y) => x + version + y)); } else write(path.join(ROOT, 'VERSION'), version + '\n');
  for (const x of fr) fs.rmSync(path.join(dir(), x.file));
  console.log(`released ${version}. Commit CHANGELOG.md, ${cur.file} and the removed fragments, then tag: git tag v${version}`);
}
