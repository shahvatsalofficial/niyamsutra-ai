// A project without its own engine runs the pinned one from the per-user cache, and blocks (exit 2) when it is not there.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const version = read('payload/VERSION').trim();
const engines = folder({ 'keep.txt': '' });
const dir = folder({ '.niyamsutra/VERSION': version, '.niyamsutra/loader.mjs': read('payload/loader.mjs'), '.niyamsutra/niyamsutra.config.json': read('payload/niyamsutra.config.json') });
const env = { ...process.env, NIYAMSUTRA_ENGINES: engines };
delete env.NIYAMSUTRA_HOME; delete env.NIYAMSUTRA_ROOT;
const node = (args, input = '') => spawnSync(process.execPath, args, { cwd: dir, env, input, encoding: 'utf8', timeout: 60_000 });
const load = (...a) => node([path.join(dir, '.niyamsutra/loader.mjs'), ...a.slice(0, -1)], a.at(-1));
const hook = (command) => load('hook', 'claude-bash', JSON.stringify({ tool_input: { command } }));
const install = () => node([path.join(root, 'bin/niyamsutra.mjs'), 'engine']);

if (planted) install();
const missing = hook('git status');
ok(missing.status === 2 && /BLOCKED/.test(missing.stderr) && missing.stderr.includes(`npx niyamsutra@${version} engine`), 'no engine: blocked, with the one command that fixes it');
ok(install().status === 0, 'the engine command fills the cache');
const safe = hook('git status');
ok(safe.status === 0, 'a safe command runs: ' + safe.stderr);
ok(hook('git push --force origin main').status === 2, 'a dangerous command is still blocked');
ok(!fs.existsSync(path.join(engines, version, 'artifacts')), 'project data is not written into the shared cache');
fs.writeFileSync(path.join(dir, '.niyamsutra/VERSION'), '../../x');
const bad = hook('git status');
ok(bad.status === 2 && /BLOCKED/.test(bad.stderr), 'a version that is not a version is blocked, never used as a path');
done('engine-loader');
