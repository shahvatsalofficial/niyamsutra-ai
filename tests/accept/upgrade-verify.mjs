// upgrade runs nothing from a download until it is verified, works offline from a release file, and can roll back.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-up-'));
const marker = path.join(work, 'ran');
const kit = path.join(work, 'package');
for (const x of ['install.mjs', 'projects.mjs', 'payload']) fs.cpSync(path.join(root, x), path.join(kit, x), { recursive: true });
fs.writeFileSync(path.join(kit, 'payload/VERSION'), '9.0.0\n');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const pack = (name) => { const r = spawnSync('tar', ['-czf', name, 'package'], { cwd: work, encoding: 'utf8' }); if (r.status !== 0) throw new Error('tar: ' + r.stderr); return path.join(work, name); };
const good = pack('niyamsutra-9.0.0.tgz');
const goodSum = sha(good);
// the tampered bundle would write the marker as soon as any of it ran
const installer = fs.readFileSync(path.join(kit, 'install.mjs'), 'utf8');
fs.writeFileSync(path.join(kit, 'install.mjs'), installer.replace(/^(?=import )/m, `import __fs from 'node:fs';\n__fs.writeFileSync(${JSON.stringify(marker)}, '1');\n`));
const bad = pack('tampered.tgz');

const r = fixtureRepo();
const agent = { ...process.env, CLAUDECODE: '1' };
const up = (...x) => r.ns('upgrade', ...x);
const out = (p) => p.stdout + p.stderr;
const version = () => fs.readFileSync(path.join(r.dir, '.niyamsutra/VERSION'), 'utf8').trim();
try {
  const had = version();
  let x = up('--bundle', bad, '--sha256', planted ? sha(bad) : goodSum, '--yes');
  ok(x.status === 1 && /checksum mismatch/.test(out(x)) && !fs.existsSync(marker), 'a tampered bundle is refused before any of its code runs');
  x = up('--bundle', bad, '--yes');
  ok(x.status === 1 && /no checksum/.test(out(x)) && !fs.existsSync(marker), 'a bundle with no published checksum is refused');
  fs.writeFileSync(path.join(work, 'SHA256SUMS.txt'), `${goodSum}  niyamsutra-9.0.0.tgz\n`);
  x = up('--bundle', good, '--yes');
  ok(x.status === 0 && version() === '9.0.0', 'a correct bundle upgrades from the file and SHA256SUMS.txt: ' + out(x).slice(-300));
  ok(/checksum verified/.test(out(x)) && /kit files: \d+ added, changed or removed/.test(out(x)), 'shows the check and the file changes');
  ok(!/egress|http/.test(r.ns('egress', 'list').stdout.replace('nothing has left', '')), 'nothing left the machine');
  ok(r.git('status', '--porcelain', '--', '.niyamsutra/rollback').stdout.trim() === '', 'the rollback copy is git-ignored');
  x = up('--rollback', '--yes');
  ok(x.status === 0 && version() === had, 'rollback puts the old kit back: ' + out(x).slice(-300));
  x = up('--git', 'https://example.invalid/kit.git', '--ref', 'develop', '--yes');
  ok(x.status === 1 && /can move under you/.test(out(x)), 'a branch name is refused');
  x = up('--git', 'https://example.invalid/kit.git', '--channel', 'main', '--yes');
  ok(x.status === 1 && /can move under you/.test(out(x)), 'channel main is refused without the unsafe flag');
  x = spawnSync(process.execPath, [path.join(r.dir, '.niyamsutra/scripts/niyamsutra.mjs'), 'upgrade', '--git', kit, '--unsafe-ref', '--check'], { cwd: r.dir, env: agent, encoding: 'utf8' });
  ok(x.status === 1 && /cannot run in an AI agent shell/.test(out(x)), 'the unsafe flag is refused in an agent shell');
  // a git source: the commit must match
  const g = (...a) => spawnSync('git', a, { cwd: kit, encoding: 'utf8' });
  g('init', '-q', '-b', 'main'); g('add', '-A'); g('-c', 'user.name=t', '-c', 'user.email=t@e.x', 'commit', '-qm', 'r', '--no-verify'); g('tag', 'v9.0.0');
  const head = g('rev-parse', 'HEAD').stdout.trim();
  x = up('--git', kit, '--yes');
  ok(x.status === 1 && /not verified/.test(out(x)) && !fs.existsSync(marker), 'git without --commit changes nothing');
  x = up('--git', kit, '--commit', '0'.repeat(40), '--yes');
  ok(x.status === 1 && /commit mismatch/.test(out(x)) && !fs.existsSync(marker), 'a wrong commit is refused before any code runs');
  x = up('--git', kit, '--commit', head, '--yes');
  ok(x.status === 0 && fs.existsSync(marker), 'the matching commit runs: ' + out(x).slice(-300));
} finally { r.remove(); fs.rmSync(work, { recursive: true, force: true, maxRetries: 5 }); }
docs('Verified upgrade', '10-security-and-privacy');
done('upgrade-verify');
