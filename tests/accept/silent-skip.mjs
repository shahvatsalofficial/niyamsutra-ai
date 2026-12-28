// A key in dist/, in a big file and across a chunk boundary must be found; an unreadable file must not read as PASS.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-skip-'));
const run = (cmd, args) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', maxBuffer: 64 << 20, env: { ...process.env, CLAUDECODE: '', NIYAMSUTRA_INSTALL_NO_TERMINAL: '1' } });
const git = (...a) => run('git', ['-c', 'user.name=Pat Person', '-c', 'user.email=pat@example.com', '-c', 'core.hooksPath=none', ...a]);
const ns = (...a) => run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', ...a]);
const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
const key = 'AK' + 'IA' + 'IOSFODNN7' + 'EXAMPLE';
try {
  git('init', '-q', '-b', 'main');
  run(process.execPath, [path.join(root, 'install.mjs'), dir, '--tools=claude', '--light', '--no-git-config', '--quiet']);
  put('dist/app.js', planted ? 'const k = 1;\n' : `const k = "${key}";\n`);
  put('src/big.js', '// filler\n'.repeat(70000) + `const k = "${key}";\n`);
  put('src/boundary.js', 'x'.repeat((1 << 20) - 9) + ' ' + key + ' ' + 'y'.repeat(20000) + '\n'); // the key straddles the first chunk
  put('src/locked.js', 'const ok = 1;\n');
  git('add', '-A');
  const r = ns('redact', '--staged');
  for (const f of ['dist/app.js', 'src/big.js', 'src/boundary.js']) ok(new RegExp(f.replaceAll('.', '\\.') + ':\\d+\\s+Secret').test(r.stdout), 'found in ' + f);
  ok(/src\/big\.js:70001 /.test(r.stdout), 'line number is right in a big file');
  ok(/\d+ file\(s\) read, \d+ skipped/.test(r.stdout), 'counts are printed');
  git('commit', '-qm', 'chore: fixtures');
  fs.rmSync(path.join(dir, 'src/locked.js'));
  fs.mkdirSync(path.join(dir, 'src/locked.js')); // a tracked path that cannot be read as a file
  const s = ns('redact', '--all', '--strict');
  ok(/NOT_SCANNED/.test(s.stdout) && s.status !== 0 && /skipped src\/locked\.js/.test(s.stdout), 'unreadable file: NOT_SCANNED, listed, non-zero in strict mode');
  const sec = ns('security', '--fast');
  const report = sec.stdout + (fs.existsSync(path.join(dir, '.niyamsutra/reports')) ? fs.readdirSync(path.join(dir, '.niyamsutra/reports')).filter((f) => /secur.*\.md$/i.test(f)).map((f) => fs.readFileSync(path.join(dir, '.niyamsutra/reports', f), 'utf8')).join('') : '');
  ok(/Files read by the scan[^\n]*NOT_SCANNED[^\n]*\d+ read, \d+ skipped[^\n]*locked\.js/.test(report), 'security report shows counts and the unread file');
  ok(/Secrets in code[^\n]*FAIL[^\n]*dist\/app\.js/.test(report), 'security report finds the key in dist/');
} finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
docs('What the secret scan reads', '10-security-and-privacy');
done('silent-skip');
