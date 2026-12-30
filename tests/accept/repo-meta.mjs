#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// OSC-1925: README, package.json and repo-meta.json agree; topics follow GitHub's rules; a release needs a CHANGELOG entry.
// --planted-bad drops the main phrase from the README H1. No network: the GitHub answer is a fixture.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, planted, ok, done } from './_lib.mjs';
import { checkMeta, drift } from '../../tools/repo-meta.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const meta = JSON.parse(read('.github/repo-meta.json')), pkg = JSON.parse(read('package.json'));
let readme = read('README.md');
if (planted) readme = readme.replace(/^# .+$/m, '# NiyamSutra AI');
const bad = checkMeta(meta, readme, pkg);
ok(!bad.length, `metadata agrees: ${bad.join('; ')}`);

const good = `# K: ${meta.phrase}\n\nAn ${meta.phrase} kit.\n`;
const catches = (label, m, r, p, want) => ok(checkMeta(m, r, p).some((b) => want.test(b)), `check catches: ${label}`);
catches('H1', meta, good.replace(meta.phrase, 'x'), pkg, /H1/);
catches('first paragraph', meta, `# ${meta.phrase}\n\nx\n`, pkg, /first paragraph/);
catches('package description', meta, good, { ...pkg, description: 'x' }, /package\.json description/);
catches('About text', { ...meta, description: 'x' }, good, pkg, /repo-meta\.json description/);
catches('21 topics', { ...meta, topics: Array.from({ length: 21 }, (_, i) => 't' + i) }, good, pkg, /1 to 20/);
for (const t of ['Upper', '-lead', 'a b', 'a'.repeat(51)]) catches(`topic ${t.slice(0, 8)}`, { ...meta, topics: [t] }, good, pkg, /topic rules/);

ok(!drift(meta, meta).length, 'no drift when GitHub matches');
ok(drift(meta, { description: '', homepage: '', topics: [] }).length === 3, 'drift in all three fields is reported');

const node = (...a) => spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8' });
const notes = node('tools/release-notes.mjs');
ok(notes.status === 0 && /^NiyamSutra AI \d/.test(notes.stdout) && !/^#/.test(notes.stdout), 'release notes for this version start with a plain line');
ok(node('tools/release-notes.mjs', '--version=99.0.0').status === 1, 'a version with no CHANGELOG entry fails');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-meta-'));
fs.writeFileSync(path.join(tmp, 'live.json'), '{"description":null,"homepage":null,"topics":[]}');
const cmp = node('tools/repo-meta.mjs', `--from=${path.join(tmp, 'live.json')}`);
// the script reads the README on disk, so a planted H1 does not reach it
const onDisk = checkMeta(meta, read('README.md'), pkg);
ok(onDisk.length ? cmp.status === 1 : cmp.status === 0 && /DRIFT/.test(cmp.stdout) && /nothing changed/.test(cmp.stdout), 'dry run reports and changes nothing');
fs.rmSync(tmp, { recursive: true, force: true });
done('repo-meta');
