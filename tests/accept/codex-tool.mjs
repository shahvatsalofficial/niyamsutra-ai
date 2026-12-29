// Every tool name the README prints works with init --tools; a wrong one suggests the closest.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { ALL, NAMES, slug, toolIds } from '../../payload/scripts/gen.mjs';

const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\r/g, '');
const para = readme.split('## Supported tools\n')[1].split('\n\n').find((p) => p.startsWith('Claude Code'));
const printed = para.replace(/`AGENTS\.md` tools/, '').replace(/ and other /, ', ').replace(/,? and your own through `customTools`\.?/, '').split(',').map((x) => x.trim()).filter(Boolean);
if (planted) printed.push('NotATool');
ok(JSON.stringify([...printed].sort()) === JSON.stringify([...NAMES].sort()), 'README list and installer list are the same: ' + printed.filter((x) => !NAMES.includes(x)).concat(NAMES.filter((x) => !printed.includes(x))).join(', '));
for (const n of printed) ok(!toolIds([slug(n)]).error, 'known: ' + slug(n));
ok(ALL.every((id) => toolIds(NAMES.map(slug)).ids.includes(id)), 'every installer id has a printed name');

const install = (tools) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-tool-')); const r = spawnSync(process.execPath, [path.join(root, 'install.mjs'), dir, '--tools=' + tools, '--no-git-config', '--no-ci', '--light', '--quiet'], { encoding: 'utf8' }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); return r; };
const all = install(printed.filter((n) => NAMES.includes(n)).map(slug).join(','));
ok(all.status === 0, 'init accepts every printed name: ' + all.stderr.slice(0, 200));
ok(install('codex').status === 0, 'init --tools=codex works');
const bad = install('cursr');
ok(bad.status === 1 && /did you mean cursor\?/.test(bad.stderr), 'a wrong name exits 1 and suggests the closest');
docs('Supported tools', '02-quick-start');
done('codex-tool');
