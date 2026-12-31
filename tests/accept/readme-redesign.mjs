// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// OSC-1867: README equals its generator, its quick start runs in a clean repository, images and links resolve.
// --planted-bad changes a number, adds a bad image and adds an unknown command.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { render } from '../../tools/build-readme.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const HEADING = 'Try it in one minute';
let readme = read('README.md');
if (planted) readme = readme.replace(/(\d+) skills/, '999 skills').replace('npx niyamsutra gate ', 'npx niyamsutra no-such-command ') + '\n![](documents/img/missing.svg)\n';

ok(readme === await render(), 'README.md equals the generator output, numbers included (node tools/build-readme.mjs)');

// images and local links (the logo's raw GitHub URL maps back to the file here)
const prose = readme.replace(/^```[\s\S]*?^```/gm, '');
const images = [...prose.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)].map((m) => [m[1], m[2]])
  .concat([...prose.matchAll(/<img\b[^>]*>/g)].map((m) => [/alt="([^"]*)"/.exec(m[0])?.[1], /src="([^"]*)"/.exec(m[0])?.[1]]));
ok(images.length > 2, `README has images (${images.length})`);
for (const [alt, src] of images) ok(!!alt?.trim(), `image ${src} has alt text`);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const targets = [...prose.matchAll(/\]\(([^)\s]+)\)/g), ...prose.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]);
for (const href of targets) {
  const local = href.replace('https://raw.githubusercontent.com/shahvatsalofficial/niyamsutra-ai/main/', '');
  if (/^[a-z]+:/i.test(local)) continue;
  const [file, hash] = local.split('#'), full = path.join(root, file || 'README.md');
  if (!fs.existsSync(full)) { ok(false, `link ${href} resolves`); continue; }
  ok(!hash || !file.endsWith('.md') || [...read(file).matchAll(/^#{1,4} (.*)$/gm)].some((h) => slug(h[1]) === hash), `link ${href} has its section`);
}

const rows = (readme.split('## A rules file alone, or with this kit\n')[1] || '').split('\n## ')[0].split('\n').filter((l) => l.startsWith('|')).slice(2);
ok(rows.length >= 4, 'comparison has rows');
for (const r of rows) ok(/\]\([^)]+\)/.test(r) && /\d{4}-\d\d-\d\d/.test(r), `comparison row cites a source link and date: ${r}`);

// the quick start, typed into a clean repository; npx is replaced by this checkout so no network is used
const block = new RegExp(`^## ${HEADING}\\n[\\s\\S]*?^\`\`\`bash\\n([\\s\\S]*?)^\`\`\``, 'm').exec(readme)?.[1] || '';
const commands = block.split('\n').map((l) => l.replace(/\s+#.*$/, '').trim()).filter(Boolean);
ok(commands.length >= 3, `quick start has commands (${commands.length})`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-readme-'));
const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', timeout: 90000, maxBuffer: 64 << 20, env: { ...process.env, CLAUDECODE: '', CI: '', NIYAMSUTRA_OFFLINE: '1', NIYAMSUTRA_INSTALL_NO_TERMINAL: '1' } });
const git = (...a) => run('git', ['-c', 'user.name=Pat Person', '-c', 'user.email=pat@example.com', ...a]);
git('init', '-q', '-b', 'main');
fs.writeFileSync(path.join(dir, 'README.md'), '# demo\n');
git('add', '-A'); git('commit', '-qm', 'chore: init');
for (const c of commands) {
  const [npx, name, ...args] = c.split(/\s+/);
  const r = npx === 'npx' && name === 'niyamsutra' ? run(process.execPath, [path.join(root, 'bin', 'niyamsutra.mjs'), ...args]) : { status: 'not an npx niyamsutra command' };
  ok(r.status === 0, `quick start "${c}" exits 0 (got ${r.status})`);
}
fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });

ok(!!JSON.parse(read('package.json')).scripts['accept:readme-redesign'], 'package.json has accept:readme-redesign');
const ci = read('.github/workflows/ci.yml');
ok(['tests/accept/all.mjs', 'windows-latest', 'ubuntu-latest'].every((s) => ci.includes(s)), 'CI runs the acceptance scripts on Windows and Ubuntu');
for (const f of ['.github/CODEOWNERS', '.github/pull_request_template.md']) ok(read(f).includes('@vatsalshah-ai'), `${f} names @vatsalshah-ai`);
docs(HEADING, '00-start-here');
done('readme-redesign');
