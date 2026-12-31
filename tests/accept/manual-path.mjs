// The by-hand guide names only scripts that exist, the workflows it starts can be started by hand, and release still refuses a red gate.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '');
const guide = read('documents/maintaining.md') + (planted ? '\nnode tools/no-such-script.mjs\n' : '');
const scripts = [...guide.matchAll(/\bnode ([\w./-]+\.mjs)/g)].map((m) => m[1]);
ok(scripts.length >= 5, 'the guide names the scripts');
for (const s of scripts) ok(fs.existsSync(path.join(root, s)), `${s} exists`);
const npm = JSON.parse(read('package.json')).scripts;
for (const [, s] of guide.matchAll(/\bnpm run ([\w:-]+)/g)) ok(npm[s], `npm run ${s} exists`);
const started = [...guide.matchAll(/gh workflow run ([\w-]+\.yml)/g)].map((m) => m[1]);
for (const f of new Set([...started, 'ci.yml', 'gate.yml', 'pages.yml', 'release.yml', 'security.yml'])) ok(/^ {2}workflow_dispatch:/m.test(read(`.github/workflows/${f}`)), `${f} can be started by hand`);
const rel = read('.github/workflows/release.yml');
const job = rel.slice(rel.indexOf('\n  release:'));
const publish = job.indexOf('npm publish');
ok(publish > 0 && ['node tests/selftest.mjs', 'node tests/package.mjs'].every((s) => job.indexOf(s) > 0 && job.indexOf(s) < publish), 'release tests before it publishes');
ok(/github\.ref == 'refs\/heads\/main'/.test(job) && !/continue-on-error|always\(\)/.test(rel), 'release by hand: main only, and a failed step stops it');
ok(/\n {4}needs: green\r?\n/.test(read('.github/workflows/pages.yml')), 'pages deploys only after a green gate');
done('manual-path');
