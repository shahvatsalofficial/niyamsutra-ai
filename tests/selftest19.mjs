// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Tests for the 1.9.0 level-row commands: canary paths, retro hotspots, health max-drop, context diff, deploy check, doc drift, tune stale,
// docx contents list, linkcheck, design contrast, brain pack/unpack. Run: node tests/selftest19.mjs (also run at the end of tests/selftest.mjs)
import fs from 'node:fs';
import os from 'node:os';
import { part, seeded } from './selftest-lib.mjs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Tests decide for themselves when they run as an AI agent; the shell that started them must not.
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal
for (const k of Object.keys(process.env)) if (/^(CI$|GITHUB_|RUNNER_)/.test(k)) delete process.env[k]; // a CI runner's own variables must not reach the test repositories

process.env.NIYAMSUTRA_INSTALL_NO_TERMINAL = '1'; // approvals here have no terminal to type into
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env }; for (const k of ['CI', 'GITHUB_ACTIONS', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'NIYAMSUTRA_ROOT', 'NIYAMSUTRA_HOME', 'NIYAMSUTRA_OUT', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT', 'NIYAMSUTRA_KIT', 'NIYAMSUTRA_GH_JS']) delete env[k];
const run = (cmd, argv, cwd, e = {}) => { const r = spawnSync(cmd, argv, { cwd, encoding: 'utf8', env: { ...env, ...e }, timeout: 240000 }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${c ? '' : '\n' + String(extra).slice(0, 900)}`); };
const cleanup = [];
const tmp = (p) => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), p))); cleanup.push(d); return d; };

function proj() {
  const d = tmp('niyamsutra19-');
  const g = (...x) => run('git', x, d);
  seeded('proj-claude', d, () => {
    g('init', '-q', '-b', 'main'); g('config', 'user.email', 'dev@example.com'); g('config', 'user.name', 'Dev One');
    fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'demo', version: '1.2.3' }, null, 2) + '\n'); fs.writeFileSync(path.join(d, 'README.md'), '# demo\n');
    g('add', '-A'); g('commit', '-qm', 'chore: init', '--no-verify');
    run(process.execPath, [path.join(KIT, 'install.mjs'), d, '--tools=claude', '--no-git-config', '--quiet'], d);
    g('add', '-A'); g('commit', '-qm', 'chore: install kit', '--no-verify');
  });
  const A = (...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d);
  const AE = (e, ...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d, e);
  return { d, g, A, AE, has: (p) => fs.existsSync(path.join(d, p)), rd: (p) => fs.readFileSync(path.join(d, p), 'utf8'), wr: (p, t) => { fs.mkdirSync(path.dirname(path.join(d, p)), { recursive: true }); fs.writeFileSync(path.join(d, p), t); } };
}

// a tiny site in a child process (spawnSync would starve an in-process server)
async function site(routes) {
  const code = `const r=${JSON.stringify(routes)};const s=require('http').createServer((q,x)=>{const v=r[q.url.split('?')[0]];if(v===undefined){x.statusCode=404;return x.end('no')}x.setHeader('content-type','text/html');x.end(v)}).listen(0,'127.0.0.1',()=>console.log(s.address().port))`;
  const sv = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'ignore'] });
  const port = await new Promise((r) => sv.stdout.once('data', (d) => r(String(d).trim())));
  return { url: 'http://127.0.0.1:' + port + '/', stop: () => sv.kill() };
}

// ---- canary: several pages, and the page must contain a text ----
if (part()) {
  const p = proj();
  const s = await site({ '/': '<h1>hello world</h1>', '/bad': '<h1>Oops, error</h1>' });
  const good = p.A('canary', '--url', s.url, '--paths', '/', '--contains', 'hello', '--minutes', '0.1');
  ok(good.code === 0, 'canary passes when the page holds the text', good.out);
  const bad = p.A('canary', '--url', s.url, '--paths', '/,/bad', '--contains', 'hello', '--minutes', '0.1');
  ok(bad.code === 1 && /does not contain "hello"/.test(bad.out) && /\/bad/.test(bad.out), 'canary fails when one page returns 200 but lacks the text', bad.out);
  const miss = p.A('canary', '--url', s.url, '--paths', '/nope', '--minutes', '0.1');
  ok(miss.code === 1, 'canary fails on a page that answers 404', miss.out);
  s.stop();
}

// ---- retro hotspots and the period before ----
if (part()) {
  const p = proj();
  for (let i = 0; i < 3; i++) { p.wr('src/hot.js', 'export const a = ' + i + ';\n'); p.g('add', '-A'); p.g('commit', '-qm', 'fix: tweak ' + i, '--no-verify'); }
  const r = p.A('retro', '--days', '7');
  ok(r.code === 0 && /Hotspots[^\n]*src\/hot\.js \(3\)/.test(r.out), 'retro names the file changed most often', r.out);
  ok(/Compared with the \d+ day\(s\) before/.test(r.out), 'retro compares with the period before', r.out);
}

// ---- health: a falling score fails with --max-drop ----
if (part()) {
  const p = proj();
  p.A('config', 'set', 'commands.test', 'node -e "process.exit(0)"'); p.A('config', 'set', 'commands.lint', 'node -e "process.exit(0)"');
  const first = p.A('health', '--fast');
  ok(/slowest check/.test(first.out), 'health names the slowest check', first.out);
  p.A('config', 'set', 'commands.test', 'node -e "process.exit(1)"');
  const second = p.A('health', '--fast', '--max-drop', '1');
  ok(second.code === 1 && /score fell/.test(second.out), 'health fails when the score fell more than --max-drop', second.out);
}

// ---- context diff: what happened since I stopped ----
if (part()) {
  const p = proj();
  p.A('context', 'save', '--name', 'work', '--note', 'next: write the parser');
  p.wr('a.txt', 'x\n'); p.g('add', '-A'); p.g('commit', '-qm', 'feat: add a', '--no-verify');
  const r = p.A('context', 'diff', 'work');
  ok(r.code === 0 && /1 new commit/.test(r.out) && /feat: add a/.test(r.out) && /next: write the parser/.test(r.out), 'context diff shows commits since the save and the old note', r.out);
  ok(p.A('context', 'diff', 'nothing').code === 1, 'context diff on an unknown name fails');
}

// ---- deploy check ----
if (part()) {
  const p = proj();
  const none = p.A('deploy', 'check');
  ok(none.code === 1 && /FAIL deploy\.command is set/.test(none.out), 'deploy check fails on an empty setup', none.out);
  p.A('config', 'set', 'deploy.command', 'deploy --key AKIAIOSFODNN7EXAMPLE'); p.A('config', 'set', 'deploy.healthUrl', 'http://insecure.example.com');
  const sec = p.A('deploy', 'check');
  ok(/FAIL deploy\.command holds no secret value/.test(sec.out) && /FAIL deploy\.healthUrl is an https URL/.test(sec.out), 'deploy check flags a secret in the command and a non-https health URL', sec.out);
  p.A('config', 'set', 'deploy.command', 'npm run release'); p.A('config', 'set', 'deploy.healthUrl', 'https://example.com/health');
  p.A('artifact', 'new', '--type', 'deploy-plan', '--title', 'Deploy plan');
  const unfilled = p.A('deploy', 'check', '--strict');
  ok(unfilled.code === 1 && /not run|TBD|rollback/i.test(unfilled.out), 'deploy check --strict does not accept a plan that is not filled in', unfilled.out);
}

// ---- doc drift ----
if (part()) {
  const p = proj();
  p.wr('src/app.js', 'export const a = 1;\n'); p.g('add', '-A'); p.g('commit', '-qm', 'feat: app', '--no-verify');
  p.wr('src/app.js', 'export const a = 2;\n');
  const d1 = p.A('doc', 'drift', '--base', 'HEAD~1');
  ok(d1.code === 1 && /no document changed/.test(d1.out), 'doc drift: code changed and no document did', d1.out);
  p.wr('README.md', '# demo\n\nSee [guide](docs/missing.md).\n');
  const d2 = p.A('doc', 'drift', '--base', 'HEAD~1');
  ok(/points at nothing/.test(d2.out), 'doc drift lists a broken link between Markdown files', d2.out);
  p.wr('docs/missing.md', '# guide\n');
  p.wr('CHANGELOG.md', '# Changelog\n\n## 1.0.0\n- start\n'); p.wr('VERSION', '2.0.0\n');
  const d3 = p.A('doc', 'drift', '--base', 'HEAD~1');
  ok(/version 2\.0\.0 is not in CHANGELOG/.test(d3.out) && !/points at nothing/.test(d3.out), 'doc drift: version missing from CHANGELOG, link now fine', d3.out);
}

// ---- tune stale ----
if (part()) {
  const p = proj();
  p.A('tune', 'set', 'test-style', 'arrange-act-assert'); p.A('tune', 'set', 'naming-case', 'camelCase');
  const f = path.join(p.d, '.niyamsutra/data/tune.json'); const db = JSON.parse(fs.readFileSync(f, 'utf8')); db['test-style'].date = '2024-01-01'; fs.writeFileSync(f, JSON.stringify(db));
  const r = p.A('tune', 'stale', '--days', '180');
  ok(r.code === 0 && /test-style/.test(r.out) && !/naming-case/.test(r.out), 'tune stale lists only the old answer', r.out);
}

// ---- docx contents list ----
if (part()) {
  const lv = await import(pathToFileURL(path.join(KIT, 'payload/scripts/levelup.mjs')).href);
  const md = '# Title\n\nintro\n\n## One\n\ntext\n\n## Two\n\ntext\n\n### Two A\n\ntext\n';
  const t = lv.withToc(md);
  ok(/## Contents\n\n- One\n- Two\n {2}- Two A/.test(t) && t.indexOf('## Contents') < t.indexOf('## One'), 'the contents list sits under the title and lists headings');
  ok(lv.withToc('# T\n\n## A\n') === '# T\n\n## A\n', 'a short document gets no contents list');
  const p = proj(); p.wr('docs/x.md', md);
  const r = p.A('doc', 'docx', 'docs/x.md', '--force', '--toc');
  ok(r.code === 0 && p.has('docs/x.docx'), 'doc docx --toc writes the file', r.out);
}

// ---- linkcheck ----
if (part()) {
  const p = proj();
  const s = await site({ '/': '<a href="/ok">ok</a> <a href="/gone">gone</a> <a href="https://other.example/">x</a> <a href="#top">t</a>', '/ok': 'fine' });
  const r = p.A('linkcheck', '--url', s.url);
  ok(r.code === 1 && /2 same-origin link\(s\) requested, 1 broken, 1 link\(s\) to other sites not requested/.test(r.out) && /BROKEN 404\s+http:\/\/127\.0\.0\.1:\d+\/gone/.test(r.out), 'linkcheck finds the one broken link and does not call other sites', r.out);
  const clean = await site({ '/': '<a href="/ok">ok</a>', '/ok': 'fine' });
  ok(p.A('linkcheck', '--url', clean.url).code === 0, 'linkcheck passes when every link works');
  ok(p.A('linkcheck', '--url', 'https://example.com/').code === 1, 'linkcheck on another site needs --yes');
  s.stop(); clean.stop();
}

// ---- design contrast ----
if (part()) {
  const lv = await import(pathToFileURL(path.join(KIT, 'payload/scripts/levelup.mjs')).href);
  ok(Math.abs(lv.ratio('000000', 'ffffff') - 21) < 0.01, 'contrast: black on white is 21');
  const p = proj();
  p.wr('DESIGN.md', '# Design\n\n- Text: #777777\n- Background: #ffffff\n');
  const a = p.A('design', 'contrast');
  ok(a.code === 1 && /FAIL\s+4\.48/.test(a.out), 'design contrast fails grey #777 on white (4.48)', a.out);
  p.wr('DESIGN.md', '# Design\n\n- Text: #595959\n- Background: #ffffff\n');
  const b = p.A('design', 'contrast');
  ok(b.code === 0 && /ok\s+7\.0/.test(b.out), 'design contrast passes #595959 on white', b.out);
  p.wr('DESIGN.md', '# Design\n\n- Primary: #123456\n');
  ok(p.A('design', 'contrast').code === 1, 'design contrast asks for a text and a background colour');
}

// ---- brain pack / unpack ----
if (part()) {
  const a = proj(), b = proj();
  a.A('decision', 'add', '--title', 'Use PostgreSQL', '--why', 'we need transactions and the team already runs it in production');
  const pk = a.A('brain', 'pack', '--out', 'pack.json');
  ok(pk.code === 0 && /packed 1 decision/.test(pk.out), 'brain pack writes the decisions', pk.out);
  fs.copyFileSync(path.join(a.d, 'pack.json'), path.join(b.d, 'pack.json'));
  const dry = b.A('brain', 'unpack', 'pack.json');
  ok(dry.code === 0 && /would add 1 decision/.test(dry.out) && !/PostgreSQL/.test(b.A('decision', 'list').out), 'brain unpack without --yes only reports', dry.out);
  const real = b.A('brain', 'unpack', 'pack.json', '--yes');
  ok(real.code === 0 && /PostgreSQL/.test(b.A('decision', 'list').out), 'brain unpack --yes imports it', real.out);
  const again = b.A('brain', 'unpack', 'pack.json');
  ok(/would add 0 decision/.test(again.out), 'importing twice adds nothing', again.out);
  fs.writeFileSync(path.join(b.d, 'bad.json'), JSON.stringify({ kind: 'niyamsutra-brain-pack', decisions: [{ id: 'D-9999', title: 'k', why: 'password = AKIAIOSFODNN7EXAMPLE' }], learnings: [] }));
  ok(b.A('brain', 'unpack', 'bad.json', '--yes').code === 1, 'brain unpack refuses a pack that holds a secret');
}

// ---- documentation and version ----
if (part()) {
  const g = fs.readFileSync(path.join(KIT, 'payload/docs/complete-guide.md'), 'utf8');
  const cmds = ['canary --url', '--contains', 'retro', 'hotspots', 'health --max-drop', 'context diff', 'deploy check', 'doc drift', 'tune stale', 'doc docx', '--toc', 'linkcheck', 'design contrast', 'brain pack', 'brain unpack'];
  const mc = cmds.filter((c) => !g.includes(c)); ok(mc.length === 0, 'new commands are documented', mc.join(', '));
  const released = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8')).version;
  ok(fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim() === released && fs.readFileSync(path.join(KIT, 'payload/CHANGELOG.md'), 'utf8').includes('[' + released + ']'), 'the released version has a changelog entry');
}

for (const d of cleanup) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* a file may still be held for a moment */ } }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
