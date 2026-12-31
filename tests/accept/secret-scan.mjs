// A planted fake key anywhere in history fails the secret scan; a clean tree passes; the allow list needs a reason.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';

const key = ['AK', 'IA', 'ZYXWVUTSRQPONMLK'].join(''); // fake, built at run time
const dir = folder({ 'a.txt': 'hello\n' });
const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=none', ...a], { cwd: dir });
const commit = () => { git('add', '-A'); git('commit', '-qm', 'x'); };
const scan = (d = dir) => spawnSync(process.execPath, [path.join(root, 'tools/secret-scan.mjs'), d], { encoding: 'utf8' });
const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
try {
  git('init', '-q', '-b', 'main'); commit();
  if (planted) { put('k.js', `const k = "${key}";\n`); commit(); }
  ok(scan().status === 0, 'a clean history passes');
  put('k.js', `const k = "${key}";\n`); commit();
  fs.rmSync(path.join(dir, 'k.js')); commit();
  const r = scan();
  ok(r.status === 1 && r.stdout.includes('aws-access-key in k.js') && !r.stdout.includes(key), 'a key deleted later is still found, and not printed');
  const id = createHash('sha256').update(key).digest('hex').slice(0, 16);
  put('.github/secret-allow.json', JSON.stringify([{ id, reason: '' }]));
  ok(scan().status === 1, 'an allow entry without a reason does not allow');
  put('.github/secret-allow.json', JSON.stringify([{ id, reason: 'planted test key' }]));
  ok(planted || scan().status === 0, 'an allow entry with a reason allows');
  ok(/NOT_RUN/.test(scan(folder({ 'a': 'b' })).stdout), 'not a repository: NOT_RUN, not a pass');
} finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
const wf = fs.readFileSync(path.join(root, '.github/workflows/security.yml'), 'utf8');
ok(/fetch-depth: 0[\s\S]*node tools\/secret-scan\.mjs/.test(wf) && /pull_request:/.test(wf), 'the security workflow scans the whole history on every PR');
const rel = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8');
ok(/build-release-files\.mjs[\s\S]*npm publish --provenance[\s\S]*niyamsutra\.cdx\.json/.test(rel) && /id-token: write/.test(rel), 'the release has the SBOM and provenance steps');
done('secret-scan');
