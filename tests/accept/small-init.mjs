// init --small: no engine copy in the project, the hooks still block, and a re-install stays small.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';

const engines = folder({ 'keep.txt': '' });
const dir = folder({ 'package.json': '{"name":"x"}' });
const env = { ...process.env, NIYAMSUTRA_ENGINES: engines, NIYAMSUTRA_INSTALL_NO_TERMINAL: '1' };
delete env.NIYAMSUTRA_HOME; delete env.NIYAMSUTRA_ROOT;
const node = (args, input = '') => spawnSync(process.execPath, args, { cwd: dir, env, input, encoding: 'utf8', timeout: 90_000 });
const install = (...x) => node([path.join(root, 'install.mjs'), dir, '--tools=claude,cursor', '--light', '--quiet', ...x]);
const has = (p) => fs.existsSync(path.join(dir, p));
const hook = (command) => node([path.join(dir, '.niyamsutra/scripts/niyamsutra.mjs'), 'hook', 'claude-bash'], JSON.stringify({ tool_input: { command } }));
spawnSync('git', ['init', '-q'], { cwd: dir });

const r = install(...(planted ? [] : ['--small']));
ok(r.status === 0, 'installs: ' + (r.stderr + r.stdout).slice(-300));
ok(!has('.niyamsutra/scripts/lib.mjs') && !has('.niyamsutra/src/skills'), 'no engine copy in the project');
ok(has('.niyamsutra/src/constitution/00-project-context.md'), 'the project keeps its own constitution');
ok(has('CLAUDE.md') && !fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').includes('{{'), 'rules are generated with no placeholders');
const skills = has('.claude/skills') ? fs.readdirSync(path.join(dir, '.claude/skills')) : [];
ok(skills.length === 5 && skills.includes('niyamsutra-workflow'), 'five core skills, from the cached engine: ' + skills.join(' '));
ok(!has('.claude/agents') && !has('.cursor/agents') && !has('.cursor/commands'), 'no role agents and no Cursor commands');
ok(has('.cursor/skills/niyamsutra-spec/SKILL.md') && !has('.cursor/rules/niyamsutra-spec.mdc'), 'Cursor gets each skill once');
ok(!fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').includes('## Agent roles'), 'no empty roles heading');
ok(!fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').includes('.niyamsutra/src/skills/'), 'the rules do not point at skill files a small project lacks');
const ci = has('.github/workflows/niyamsutra.yml') ? fs.readFileSync(path.join(dir, '.github/workflows/niyamsutra.yml'), 'utf8') : '';
ok(ci.split('npx --yes "niyamsutra@$v" engine').length - 1 === 4, 'CI fetches the pinned engine before every engine call');
ok(ci.includes('-- .niyamsutra/scripts .niyamsutra/VERSION '), 'a PR is judged with the base branch engine version');
ok(hook('git status').status === 0, 'a safe command runs');
ok(hook('git push --force origin main').status === 2, 'a dangerous command is blocked');
ok(install().status === 0 && !has('.niyamsutra/scripts/lib.mjs'), 'installing again without the flag stays small');
fs.rmSync(path.join(engines, fs.readFileSync(path.join(root, 'payload/VERSION'), 'utf8').trim()), { recursive: true, force: true });
ok(hook('git status').status === 2, 'without the engine everything is blocked');
done('small-init');
