// uninstall puts a project back as it was, keeps what you edited, and stays a person's command.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';
import { snapshot, undo, RECORD } from '../../payload/scripts/uninstall.mjs';

const seed = { 'README.md': '# app\n', '.gitignore': 'node_modules\n', '.claude/settings.json': '{\n  "model": "x"\n}\n', 'src/a.js': 'export const a = 1;\n' };
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
const project = () => { const d = folder(seed); git(d, 'init', '-q', '-b', 'main'); return d; };
const install = (d) => spawnSync(process.execPath, [path.join(root, 'install.mjs'), d, '--tools=claude,cursor', '--quiet'], { encoding: 'utf8' });
const tree = (d) => [...snapshot(d).files].map(([p, b]) => p + ' ' + b.toString('base64')).concat([...snapshot(d).dirs]).sort().join('\n');

const d = project(), before = tree(d);
ok(install(d).status === 0 && fs.existsSync(path.join(d, RECORD)), 'init records what it did');
ok(install(d).status === 0, 'a second init keeps the record usable');
if (planted) fs.appendFileSync(path.join(d, 'README.md'), 'changed\n');
const r = undo(d);
ok(r && !r.kept.length && tree(d) === before, 'the project is exactly as it was before init');
ok(!git(d, 'config', 'core.hooksPath').stdout.trim(), 'the git hooks setting is taken back');

const e = project();
install(e);
const cfg = path.join(e, '.niyamsutra/niyamsutra.config.json');
fs.appendFileSync(cfg, '\n');
const r2 = undo(e);
ok(r2.kept.includes('.niyamsutra/niyamsutra.config.json') && fs.existsSync(cfg), 'a file you edited is kept and named');
ok(undo(e) === null, 'without a record nothing is touched');

const f = project();
fs.mkdirSync(path.join(f, '.niyamsutra'));
const outside = path.join(folder({ 'keep.txt': 'x' }), 'keep.txt');
fs.writeFileSync(path.join(f, RECORD), JSON.stringify({ created: { [path.relative(f, outside).replaceAll('\\', '/')]: { after: '2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881' } }, modified: {}, dirs: [] }));
undo(f);
ok(fs.existsSync(outside), 'a record cannot delete outside the project');

const agent = spawnSync(process.execPath, [path.join(root, 'bin/niyamsutra.mjs'), 'uninstall', project()], { encoding: 'utf8', env: { ...process.env, CLAUDECODE: '1', NIYAMSUTRA_HUMAN: '' } });
ok(agent.status !== 0 && /HUMAN decision/.test(agent.stderr), 'an AI agent shell is refused');
docs('Uninstall', '00-start-here');
done('uninstall');
