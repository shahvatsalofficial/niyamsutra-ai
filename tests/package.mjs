// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Tests the thing people actually get from npm: packs the package, installs the tarball into an empty folder,
// then drives the installed `niyamsutra` command. Also checks what the tarball must and must not contain.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Decide here whether a run counts as an AI agent; the shell that started the test must not.
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim();
const made = [];
const tmp = (p) => {
  const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), p)));
  made.push(d);
  return d;
};
let pass = 0, fail = 0;
const ok = (cond, name, detail = '') => {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail ? '\n       ' + String(detail).slice(-600) : '')); }
};
const sh = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', shell: false });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') + (r.error ? r.error.message : '') };
};
// npm is a .cmd file on Windows; run its JavaScript entry with this Node instead of going through a shell.
const npmCli = [
  process.env.npm_execpath,
  path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
  path.join(path.dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js'),
].find((p) => p && fs.existsSync(p));
const npm = (args, cwd) => sh(process.execPath, [npmCli, ...args], cwd);

try {
  ok(!!npmCli, 'npm found');
  const pkg = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
  ok(pkg.version === VERSION, 'package.json version equals payload/VERSION', pkg.version + ' / ' + VERSION);
  ok(!pkg.dependencies && !pkg.devDependencies && !pkg.optionalDependencies, 'no dependencies');

  const out = tmp('niyam-pack-');
  const packed = npm(['pack', '--pack-destination', out, '--json', '--ignore-scripts'], KIT);
  ok(packed.code === 0, 'npm pack', packed.out);
  const info = JSON.parse(packed.out.slice(packed.out.indexOf('[')))[0];
  const files = info.files.map((f) => f.path);
  ok(['bin/niyamsutra.mjs', 'install.mjs', 'scan.mjs', 'one-click.mjs', 'projects.mjs', 'payload/VERSION', 'LICENSE', 'NOTICE', 'README.md', 'PRIVACY.md', 'DISCLAIMER.md'].every((f) => files.includes(f)), 'tarball has the runtime and legal files');
  const banned = files.filter((f) => /^(ready|tests|tools|documents|site|\.github)\/|HANDOFF|\.env|\.pem$|\.key$|node_modules/.test(f));
  ok(banned.length === 0, 'tarball has nothing private or unneeded', banned.join(', '));

  const app = tmp('niyam-app-');
  fs.writeFileSync(path.join(app, 'package.json'), '{"name":"consumer","version":"1.0.0","private":true}\n');
  const inst = npm(['install', path.join(out, info.filename), '--no-audit', '--no-fund', '--ignore-scripts'], app);
  ok(inst.code === 0, 'tarball installs', inst.out);
  const bin = path.join(app, 'node_modules/niyamsutra/bin/niyamsutra.mjs');
  const cli = (args, cwd = app) => sh(process.execPath, [bin, ...args], cwd);

  ok(cli(['--version']).out.trim() === VERSION, '--version prints ' + VERSION);
  const help = cli(['help']);
  ok(help.code === 0 && /init \[folder\]/.test(help.out), 'help');
  ok(cli([]).code === 0, 'no arguments shows help');
  const cmds = cli(['commands']);
  ok(cmds.code === 0 && /gate \[--staged/.test(cmds.out), 'commands lists the full CLI');

  const proj = tmp('niyam-proj-');
  sh('git', ['init', '-q', '-b', 'main'], proj);
  fs.writeFileSync(path.join(proj, 'package.json'), '{"name":"demo","version":"1.0.0"}\n');
  const bare = cli(['gate'], proj);
  ok(bare.code === 1 && /needs a project with the kit installed/.test(bare.out), 'a project command without an install explains itself', bare.out);
  const noUp = cli(['upgrade'], proj);
  ok(noUp.code === 1 && /no installed project/.test(noUp.out), 'upgrade without an install explains itself', noUp.out);

  const scan = cli(['scan', proj, '--no-gh'], proj);
  ok(scan.code === 0 && fs.existsSync(path.join(proj, '.niyamsutra/reports/niyamsutra-maturity.html')), 'scan works without an install', scan.out);

  const typo = cli(['hepl'], proj);
  ok(typo.code === 1 && /unknown command "hepl"/.test(typo.out), 'a typo is reported as unknown, not as a missing install', typo.out);
  for (const c of ['init', 'scan']) ok(cli([c, '--help'], proj).code === 0, c + ' --help prints help');

  const init = cli(['init', proj, '--tools=claude,cursor'], proj);
  ok(init.code === 0 && fs.existsSync(path.join(proj, '.niyamsutra/scripts/niyamsutra.mjs')), 'init installs into a project', init.out);
  ok(fs.existsSync(path.join(proj, 'CLAUDE.md')) && fs.existsSync(path.join(proj, '.cursor')), 'init writes the files of the chosen tools');
  ok(fs.readFileSync(path.join(proj, '.niyamsutra/VERSION'), 'utf8').trim() === VERSION, 'installed version matches');

  const sub = path.join(proj, 'src');
  fs.mkdirSync(sub, { recursive: true });
  const ver = cli(['doctor'], sub);
  ok(ver.code !== null && /Node >= 22/.test(ver.out), 'commands are forwarded from a sub-folder', ver.out);

  const gh = cli(['gate', '--help'], proj);
  ok(gh.code === 0 && !/GATE (PASSED|FAILED)|running test/.test(gh.out), 'gate --help does not run the gate', gh.out);
  const bad = cli(['gaet'], proj);
  ok(bad.code === 1 && /Unknown command "gaet"/.test(bad.out), 'the installed kit names an unknown command', bad.out);
  const re = new RegExp(JSON.parse(fs.readFileSync(path.join(proj, '.niyamsutra/niyamsutra.config.json'), 'utf8')).commits.pattern);
  ok(re.test('feat(ABC-1): add multiply') && !re.test('add multiply'), 'a ticket id is a valid commit scope');

  // Approval needs a person at a terminal on a new install.
  const appr = cli(['approve', 'code', '--reviewer', 'Some Person'], proj);
  const committed = !/no commits yet/.test(appr.out);
  ok(appr.code === 1 && (!committed || /needs a real terminal/.test(appr.out)), 'approve is refused without a terminal', appr.out);
  const { PassThrough } = await import('node:stream');
  const { confirmHuman } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/lib.mjs')).href);
  const tty = () => Object.assign(new PassThrough(), { isTTY: true });
  const input = tty(), output = tty();
  const asked = confirmHuman('abc123', input, output);
  input.write('abc123\n');
  ok(await asked === undefined, 'typing the shown code confirms');

  const light = path.join(proj, '..', 'light-' + path.basename(proj));
  fs.mkdirSync(light, { recursive: true }); made.push(light);
  const li = cli(['init', light, '--tools=claude', '--light'], light);
  const skillsIn = fs.readdirSync(path.join(light, '.claude/skills'));
  ok(li.code === 0 && skillsIn.length === 8, 'init --light puts 8 skills into the AI tool, not 64', String(skillsIn.length) + li.out);

  const up = cli(['upgrade', proj, '--check'], app);
  ok(up.code === 0 && new RegExp('available ' + VERSION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(up.out), 'upgrade --check reads the package version', up.out);

  ok(!JSON.parse(fs.readFileSync(path.join(proj, '.niyamsutra/niyamsutra.config.json'), 'utf8')).commands.deps, 'no lock file: npm audit is not configured');
  for (const c of ['git push --force origin main', 'git push -f', 'git push origin +main']) ok(/force push/.test(cli(['guard', 'check', c], proj).out), 'guard asks before: ' + c);
  ok(!/force push/.test(cli(['guard', 'check', 'git push origin main'], proj).out), 'guard allows a normal push');

  const dry = cli(['one-click', proj, '--dry-run', '--yes'], app);
  ok(dry.code === 0, 'one-click --dry-run', dry.out);
} catch (e) {
  ok(false, 'unexpected error', e.stack || e.message);
} finally {
  for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(`\npackage: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
