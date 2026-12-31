// Blocking hooks: each agent's recorded payload is denied in its own format, safe calls pass, broken input is refused.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root, fixtureRepo } from './_lib.mjs';
import { agentReason } from '../../payload/scripts/lib.mjs';
import { judgeCommand } from '../../payload/scripts/gate.mjs';
import { ADAPTERS } from '../../payload/scripts/adapters.mjs';
import { fixtures, hookTable } from '../../tools/hook-support.mjs';

const DENIED = {
  cursor: (r) => r.status === 0 && JSON.parse(r.stdout).permission === 'deny',
  codex: (r) => r.status === 2 && /NiyamSutra/.test(r.stderr),
  gemini: (r) => r.status === 0 && JSON.parse(r.stdout).decision === 'deny',
  copilot: (r) => r.status === 0 && JSON.parse(r.stdout).permissionDecision === 'deny',
  antigravity: (r) => r.status === 0 && JSON.parse(r.stdout).decision === 'deny',
};
const ALLOWED = (r) => r.status === 0 && !/deny|"ask"/.test(r.stdout) && !r.stderr;
const r = fixtureRepo(['--tools=cursor,agents,gemini,copilot,antigravity', '--force']);
const mine = { version: 1, hooks: { beforeShellExecution: [{ command: 'my-own-hook' }] } };
try {
  const call = (tool, input) => spawnSync(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', 'hook', 'agent', tool], { cwd: r.dir, encoding: 'utf8', input, env: { ...process.env, CI: '' } });
  for (const [id, a] of Object.entries(ADAPTERS)) {
    const f = fixtures(id), send = (p) => call(id, JSON.stringify(p));
    for (const k of ['deny', 'denyWrite']) { const x = send(planted ? f.safe : f[k]); ok(DENIED[id](x), `${id}: ${k} is refused: ${x.stdout}${x.stderr}`); }
    for (const k of ['safe', 'safeWrite']) { const x = send(f[k]); ok(ALLOWED(x), `${id}: ${k} is allowed: ${x.stdout}${x.stderr}`); }
    ok(DENIED[id](call(id, '{not json')), id + ': a bad payload is refused');
    ok(DENIED[id](call(id, '')), id + ': an empty payload is refused');
    ok(fs.existsSync(path.join(r.dir, a.file)) && fs.readFileSync(path.join(r.dir, a.file), 'utf8').includes('hook agent ' + id), id + ': init wrote ' + a.file);
  }
  // the user's own hooks survive a second install, and ours are not added twice
  r.put('.cursor/hooks.json', JSON.stringify(mine));
  const again = () => r.run(process.execPath, [path.join(root, 'install.mjs'), r.dir, '--tools=cursor', '--no-git-config', '--quiet']);
  again(); again();
  const h = JSON.parse(fs.readFileSync(path.join(r.dir, '.cursor/hooks.json'), 'utf8')).hooks.beforeShellExecution;
  ok(h.length === 2 && h[0].command === 'my-own-hook', 'the user hook is kept and ours is added once: ' + JSON.stringify(h));
} finally { r.remove(); }
ok(fs.readFileSync(path.join(root, 'documents/niyamsutra/11-ai-tools.md'), 'utf8').replace(/\r/g, '').includes(await hookTable()), 'the support table is the one generated from adapter results (run the site builder)');
// who counts as an agent
const who = (o) => agentReason({ env: {}, tty: true, names: () => ['bash'], extra: [], ...o });
ok(who({}) === '' && who({ env: { CODEX_SANDBOX: '1' } }) && who({ env: { MY_BOT: '1' }, extra: ['MY_BOT'] }), 'markers and configured markers mean agent');
ok(who({ tty: false }) && who({ tty: false, env: { NIYAMSUTRA_HUMAN: '1' } }) === '', 'an unknown non-interactive shell is an agent unless a person says otherwise');
ok(who({ tty: false, env: { NIYAMSUTRA_HUMAN: '1', CLAUDECODE: '1' } }), 'the override never lifts a real agent marker');
ok(who({ names: () => ['pwsh.exe', 'codex.exe'] }) && !who({ names: () => ['claude.exe', 'Cursor.exe'] }), 'an agent parent process counts; a desktop app does not');
ok((await judgeCommand('NIYAMSUTRA_HUMAN=1 node .niyamsutra/scripts/niyamsutra.mjs baseline'))?.level === 'deny', 'an agent cannot set the override');
docs('Blocking hooks', '11-ai-tools');
done('native-hooks');
