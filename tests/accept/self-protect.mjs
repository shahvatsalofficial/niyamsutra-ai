// Both real hooks, run as an AI tool runs them; then a weakened config in a fixture repo.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { weakened, configHash } from '../../payload/scripts/gate.mjs';
import limits from './self-protect.limits.json' with { type: 'json' };

const cli = path.join(root, 'payload/scripts/niyamsutra.mjs');
const hook = (kind, tool_input) => spawnSync(process.execPath, [cli, 'hook', kind], { input: JSON.stringify({ tool_input }), encoding: 'utf8' }).status;
const C = '.niyamsutra/niyamsutra.config.json';
const blocked = [
  "sed -i 's/true/false/' " + C, 'cp /tmp/x ' + C, 'echo {} > .claude/settings.json', 'echo {}>>.cursor/hooks.json', 'mv /tmp/x ' + C, 'tee ' + C + ' < /tmp/x',
  'cd .niyamsutra && sed -i s/a/b/ niyamsutra.config.json', 'Set-Content -Path ' + C + ' -Value "{}"', 'powershell -Command "Out-File -FilePath .claude/settings.json"',
  'git checkout HEAD~1 -- ' + C, 'rm -f .githooks/pre-commit', 'node -e "require(\'fs\').writeFileSync(\'' + C + '\',\'{}\')"', 'cp /tmp/x ./.niyamsutra/../.niyamsutra/niyamsutra.config.json',
];
for (const c of blocked) ok(hook(planted ? 'pre-commit-none' : 'claude-bash', { command: c }) === 2, 'shell hook blocks: ' + c);
for (const p of [C, '.claude/settings.json', '.cursor/hooks.json', '.gemini/settings.json', '.githooks/pre-push', 'x/../.niyamsutra/scripts/gate.mjs']) ok(hook('claude-edit', { file_path: p }) === 2, 'edit hook blocks: ' + p);
for (const c of ['cat ' + C, 'type ' + C.replaceAll('/', '\\'), 'Get-Content ' + C, 'cp ' + C + ' /tmp/copy.json', 'grep careful ' + C, 'git diff -- ' + C]) ok(hook('claude-bash', { command: c }) === 0, 'reading stays allowed: ' + c);
ok(hook('claude-edit', { file_path: 'src/app.js' }) === 0, 'normal edits stay allowed');

const base = { guard: { careful: true }, hitl: { requireTerminal: true }, coverage: { threshold: 80 }, commands: { test: 'npm test' } };
ok(weakened(base, base).length === 0, 'no change is not weakening');
ok(weakened(base, { ...base, guard: { careful: false } }).length === 1, 'careful off is weakening');

// fixture repo: install, weaken the config on a branch, run the CI gate, then approve
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-protect-'));
const run = (cmd, args, env = {}) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env: { ...process.env, CLAUDECODE: '', CI: '', NIYAMSUTRA_INSTALL_NO_TERMINAL: '1', ...env } });
const git = (...a) => run('git', ['-c', 'user.name=Pat Person', '-c', 'user.email=pat@example.com', '-c', 'core.hooksPath=none', ...a]);
const gate = () => run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', 'gate', '--ci'], { NIYAMSUTRA_BASE: 'main', CI: '1' }).stdout;
try {
  git('init', '-q', '-b', 'main');
  run(process.execPath, [path.join(root, 'install.mjs'), dir, '--tools=claude', '--light', '--no-git-config', '--quiet']);
  git('add', '-A'); git('commit', '-qm', 'chore: install the kit');
  git('switch', '-qc', 'chore/AB-1-weaken');
  const f = path.join(dir, C), cfg = JSON.parse(fs.readFileSync(f, 'utf8'));
  cfg.guard.careful = false;
  fs.writeFileSync(f, JSON.stringify(cfg, null, 2));
  git('commit', '-qam', 'chore: relax the guard');
  ok(/weakened without approval:/.test(gate()), 'CI gate fails a weakened config without approval');
  fs.mkdirSync(path.join(dir, '.niyamsutra/data'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.niyamsutra/data/approvals.json'), JSON.stringify([{ id: 'A-1', kind: 'controls', status: 'approved', reviewer: 'Pat Person', ref: configHash(cfg), at: '2026-01-01T00:00:00Z' }]));
  ok(!/weakened without approval:/.test(gate()), 'a recorded approval clears it');
} finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }

docs('Files an agent cannot change', '09-quality-gate-and-approvals');
docs('What a string check cannot catch', '09-quality-gate-and-approvals');
const page = fs.readFileSync(path.join(root, 'documents/niyamsutra/html/09-quality-gate-and-approvals.html'), 'utf8').replace(/<[^>]*>/g, '').toLowerCase();
for (const l of limits) ok(page.includes(l.toLowerCase()), 'docs page lists the limit: ' + l);
done('self-protect');
