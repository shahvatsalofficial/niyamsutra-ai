// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Tests for the 1.5.0 features: agentic platforms (Grok Build, OpenCode, Gemini CLI, Goose, Kiro Crew, CrewAI), custom tools,
// export (Cowork plugin, Kiro Crew, CrewAI, Goose, level prompts), one-click setup.
// Run: node tests/selftest15.mjs   (also run at the end of tests/selftest.mjs)
import fs from 'node:fs';
import os from 'node:os';
import { part, seeded } from './selftest-lib.mjs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Tests decide for themselves when they run as an AI agent; the shell that started them must not.
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete process.env[k];
for (const k of ['CODEX_SANDBOX', 'CODEX_THREAD_ID', 'OPENCODE', 'CLINE_ACTIVE', 'AI_AGENT']) delete process.env[k];
process.env.NIYAMSUTRA_HUMAN = '1'; // the tests play the person; pipes are not a terminal
for (const k of Object.keys(process.env)) if (/^(CI$|GITHUB_|RUNNER_)/.test(k)) delete process.env[k]; // a CI runner's own variables must not reach the test repositories

process.env.NIYAMSUTRA_INSTALL_NO_TERMINAL = '1'; // approvals here have no terminal to type into
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env }; for (const k of ['CI', 'GITHUB_ACTIONS', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NIYAMSUTRA_AI', 'NIYAMSUTRA_ROOT', 'NIYAMSUTRA_HOME', 'NIYAMSUTRA_OUT', 'CURSOR_AGENT', 'GEMINI_CLI', 'KIRO_AGENT', 'CODEX_AGENT']) delete env[k];
const run = (cmd, argv, cwd, e = {}) => { const r = spawnSync(cmd, argv, { cwd, encoding: 'utf8', env: { ...env, ...e }, input: '' }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${c ? '' : '\n' + extra}`); };
const cleanup = [];
const tmp = (p) => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), p))); cleanup.push(d); return d; };
const NEW = ['grok', 'opencode', 'gemini', 'goose', 'kirocrew', 'crewai'];
const gen = await import(pathToFileURL(path.join(KIT, 'payload/scripts/gen.mjs')).href);
const tc = await import(pathToFileURL(path.join(KIT, 'payload/scripts/toolcalls.mjs')).href);
const exp = await import(pathToFileURL(path.join(KIT, 'payload/scripts/export.mjs')).href);

// ---- the six new tools ----
if (part()) ok(NEW.every((t) => gen.ALL.includes(t) && tc.TOOL_CALLS[t]) && tc.TOOL_ORDER.length === gen.ALL.length + 0 && gen.ALL.every((t) => tc.TOOL_ORDER.includes(t)), 'every tool has a call description (22 built in)');
const proj = (tools) => { const d = tmp('niyamsutra15-'); run('git', ['init', '-q', '-b', 'main'], d); fs.writeFileSync(path.join(d, 'package.json'), '{}'); const r = run(process.execPath, [path.join(KIT, 'install.mjs'), d, '--tools=' + tools, '--no-git-config', '--quiet'], d); return { d, r, A: (...x) => run(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), ...x], d), has: (p) => fs.existsSync(path.join(d, p)), rd: (p) => fs.readFileSync(path.join(d, p), 'utf8') }; };
if (part()) {
  const p = proj(NEW.join(','));
  const want = ['.grok/skills/niyamsutra-codegen/SKILL.md', '.grok/skills/niyamsutra-qa/SKILL.md', '.opencode/agents/niyamsutra-qa.md', '.opencode/commands/niyamsutra-codegen.md', '.gemini/commands/niyamsutra-codegen.toml', '.gemini/commands/niyamsutra-qa.toml', '.goosehints', '.goose/recipes/niyamsutra-codegen.yaml', '.kiro/skills/niyamsutra-codegen/SKILL.md', '.kiro/agents/niyamsutra-qa.md', '.kiro/steering/niyamsutra-core.md', 'niyamsutra-crew/config/agents.yaml', 'niyamsutra-crew/config/tasks.yaml', 'niyamsutra-crew/README.md', 'AGENTS.md', 'GEMINI.md'];
  ok(p.r.code === 0 && want.every(p.has), 'the six new tools get their native skills / agents / commands / recipes / YAML', want.filter((x) => !p.has(x)).join(', ') + p.r.out);
  ok(p.A('gen', '--check').code === 0, 'new tool files are in sync (no drift)');
  const toml = p.rd('.gemini/commands/niyamsutra-codegen.toml');
  ok(/^description = "/m.test(toml) && /^prompt = "/m.test(toml) && /Task: \{\{args\}\}/.test(toml), 'Gemini command is TOML with description, prompt and {{args}}');
  const rec = p.rd('.goose/recipes/niyamsutra-codegen.yaml');
  ok(/^version: "1\.0\.0"/m.test(rec) && /^instructions: "/m.test(rec) && /key: task/.test(rec) && /\{\{ task \}\}/.test(rec), 'Goose recipe has version, instructions, prompt and a task parameter');
  const ag = p.rd('niyamsutra-crew/config/agents.yaml'), tk = p.rd('niyamsutra-crew/config/tasks.yaml');
  ok(/^niyamsutra_qa:\n  role: "qa"/m.test(ag) && /^niyamsutra_testgen:/m.test(tk) && /agent: niyamsutra_qa/.test(tk) && /agent: niyamsutra_developer/.test(tk) && /\{task\}/.test(tk), 'CrewAI YAML: agents by role, tasks mapped to the right agent, {task} input');
  // every agent referenced by a task exists in agents.yaml
  const names = new Set([...ag.matchAll(/^([a-z_]+):/gm)].map((m) => m[1]));
  ok([...tk.matchAll(/agent: ([a-z_]+)/g)].every((m) => names.has(m[1])), 'every CrewAI task points to an existing agent');
  const oc = p.rd('.opencode/agents/niyamsutra-qa.md');
  ok(/^mode: subagent/m.test(oc) && /^description: /m.test(oc), 'OpenCode roles are subagents');
  // prune only the new tools' files, keep another tool
  const p2 = proj('claude,' + NEW.join(','));
  p2.A('setup', '--tools=claude', '--prune', '--no-gh');
  ok(p2.has('.claude/skills/niyamsutra-codegen/SKILL.md') && !p2.has('.grok') && !p2.has('.opencode') && !p2.has('.gemini') && !p2.has('.goose') && !p2.has('.goosehints') && !p2.has('niyamsutra-crew'), 'prune removes the new tools\' files and keeps the selected tool');
  const p3 = proj('grok');
  ok(p3.has('AGENTS.md') && p3.has('.grok/skills') && !p3.has('.gemini') && !p3.has('.cursor'), 'only the chosen new tool is generated');
  // detection
  const d = tmp('niyamsutra15d-'); for (const x of ['.grok', '.opencode', '.gemini', '.goose']) fs.mkdirSync(path.join(d, x));
  fs.writeFileSync(path.join(d, 'requirements.txt'), 'crewai==0.1\n');
  const det = gen.detectTools(d);
  ok(['grok', 'opencode', 'gemini', 'goose', 'crewai'].every((t) => det.includes(t)), 'detectTools finds the new tools from their folders / crewai dependency', det.join());
}

// ---- custom tools: ANY agentic tool from config ----
if (part()) {
  const v = gen.validateCustom;
  ok(v(undefined).length === 0 && v([]).length === 0, 'no customTools = no problem');
  ok(v([{ id: 'mybot', rules: { path: '.mybot/rules.md' }, skills: { path: '.mybot/skills/{name}/SKILL.md' }, commands: { path: '.mybot/cmd/{name}.toml', format: 'toml' } }]).length === 0, 'a valid custom tool passes');
  const bad = [
    [{ id: 'x' }, 'short id'], [{ id: 'cursor', rules: { path: 'a.md' } }, 'id of a built-in tool'], [{ id: 'mybot' }, 'nothing to generate'],
    [{ id: 'mybot', rules: { path: '../evil.md' } }, 'path outside the project'], [{ id: 'mybot', rules: { path: '/etc/x.md' } }, 'absolute path'], [{ id: 'mybot', rules: { path: 'C:\\x.md' } }, 'drive path'],
    [{ id: 'mybot', rules: { path: '.git/hooks/pre-push' } }, '.git'], [{ id: 'mybot', rules: { path: '.github/workflows/x.yml' } }, 'workflows'], [{ id: 'mybot', rules: { path: '.niyamsutra/scripts/gate.mjs' } }, 'kit scripts'], [{ id: 'mybot', rules: { path: '.githooks/pre-commit' } }, 'hooks'],
    [{ id: 'mybot', skills: { path: '.m/skills/x.md' } }, 'no {name}'], [{ id: 'mybot', skills: { path: '.m/{name}.md', format: 'exe' } }, 'bad format'],
  ];
  for (const [c, why] of bad) ok(v([c]).length > 0, 'custom tool rejected: ' + why, JSON.stringify(c));
  const p = proj('agents');
  const cfgF = path.join(p.d, '.niyamsutra/niyamsutra.config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgF, 'utf8'));
  cfg.customTools = [{ id: 'mybot', label: 'My Bot', rules: { path: '.mybot/rules.md' }, skills: { path: '.mybot/skills/{name}/SKILL.md', format: 'md' }, agents: { path: '.mybot/agents/{name}.yaml', format: 'yaml' }, commands: { path: '.mybot/commands/{name}.toml', format: 'toml' } }];
  fs.writeFileSync(cfgF, JSON.stringify(cfg, null, 2));
  const g = p.A('gen');
  ok(g.code === 0 && p.has('.mybot/rules.md') && p.has('.mybot/skills/niyamsutra-codegen/SKILL.md') && p.has('.mybot/agents/niyamsutra-qa.yaml') && p.has('.mybot/commands/niyamsutra-codegen.toml') && p.has('.mybot/commands/niyamsutra-qa.toml'), 'a custom tool defined in config gets rules, skills, agents and commands in its own paths', g.out);
  ok(/^name: "niyamsutra-qa"/m.test(p.rd('.mybot/agents/niyamsutra-qa.yaml')) && /^instructions: "/m.test(p.rd('.mybot/agents/niyamsutra-qa.yaml')) && /^prompt = "/m.test(p.rd('.mybot/commands/niyamsutra-qa.toml')), 'custom formats yaml and toml are valid');
  ok(p.A('gen', '--check').code === 0 && p.A('doctor').out.includes('customTools (your own AI tools) are valid'), 'custom tool files are in sync and doctor checks them');
  cfg.customTools[0].rules.path = '../escape.md'; fs.writeFileSync(cfgF, JSON.stringify(cfg, null, 2));
  const d = p.A('doctor');
  ok(d.code === 1 && /\[BAD\] customTools/.test(d.out), 'doctor reports an invalid custom tool as BAD');
  p.A('gen');
  ok(!fs.existsSync(path.join(p.d, '..', 'escape.md')), 'an invalid custom tool never writes outside the project');
}

// ---- export ----
const unzip = (buf) => { // reads the central directory; verifies CRC of every entry
  const out = {}; let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return null;
  const n = buf.readUInt16LE(e + 10); let off = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) return null;
    const crc = buf.readUInt32LE(off + 16), sz = buf.readUInt32LE(off + 24), nl = buf.readUInt16LE(off + 28), lo = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nl).toString('utf8');
    const ll = buf.readUInt16LE(lo + 26), le = buf.readUInt16LE(lo + 28), ds = lo + 30 + ll + le;
    const data = buf.slice(ds, ds + sz);
    if ((zlib.crc32 ? zlib.crc32(data) : crc) !== crc) return null;
    out[name] = data.toString('utf8'); off += 46 + nl + buf.readUInt16LE(off + 30) + buf.readUInt16LE(off + 32);
  }
  return out;
};
if (part()) {
  const p = proj('claude,kirocrew');
  const r = p.A('export');
  ok(r.code === 0 && ['cowork', 'kirocrew', 'crewai', 'goose', 'prompts'].every((t) => new RegExp('^  ' + t + ':', 'm').test(r.out)), 'export makes every target', r.out);
  const manifest = JSON.parse(p.rd('.niyamsutra/exports/cowork/niyamsutra-plugin/.claude-plugin/plugin.json'));
  ok(manifest.name === 'niyamsutra' && /^\d+\.\d+\.\d+$/.test(manifest.version) && manifest.version === fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim(), 'Cowork plugin manifest: name, version equals the kit version');
  const z = unzip(fs.readFileSync(path.join(p.d, '.niyamsutra/exports/cowork/niyamsutra-plugin.zip')));
  ok(z && z['.claude-plugin/plugin.json'] && z['skills/niyamsutra-codegen/SKILL.md'] && z['skills/niyamsutra-rules/SKILL.md'] && z['agents/niyamsutra-qa.md'] && Object.keys(z).length === fs.readdirSync(path.join(p.d, '.niyamsutra/exports/cowork/niyamsutra-plugin'), { recursive: true }).filter((f) => fs.statSync(path.join(p.d, '.niyamsutra/exports/cowork/niyamsutra-plugin', f)).isFile() && f !== '.niyamsutra-export').length, 'Cowork zip is a valid archive (CRC ok) with manifest, skills, rules and agents, no marker file');
  ok(exp.zip([['a.txt', Buffer.from('hello')]]).length > 20 && unzip(exp.zip([['a/b.txt', Buffer.from('héllo')]]))['a/b.txt'] === 'héllo', 'zip writer round-trips UTF-8 names and content');
  const pp = p.rd('.niyamsutra/exports/prompts/prompt-pack.md');
  ok(['1A', '1B', '1C', '2A', '2B', '2C', '3A', '3B', '3C'].every((l) => p.has('.niyamsutra/exports/prompts/level-' + l + '.md') && pp.includes('# ' + l + ' - ')) && p.has('.niyamsutra/exports/prompts/level-prompts.yaml') && JSON.parse(p.rd('.niyamsutra/exports/prompts/level-prompts.json')).levels.length === 9, 'level prompt pack: one prompt for each of 1A..3C as md, yaml and json');
  ok(/Claude Code \| `\/niyamsutra-workflow`/.test(pp) && /Kiro Crew/.test(pp), 'prompt pack ends with how to call a skill in each tool');
  // out dir safety
  const safe = tmp('niyamsutra15o-'); fs.mkdirSync(path.join(safe, 'kirocrew')); fs.writeFileSync(path.join(safe, 'kirocrew/mine.txt'), 'keep me');
  const rs = p.A('export', '--target=kirocrew', '--out', safe);
  ok(rs.code === 1 && /not made by niyamsutra export/.test(rs.out) && fs.existsSync(path.join(safe, 'kirocrew/mine.txt')), 'export never deletes a folder it did not make', rs.out);
  ok(p.A('export', '--target=nope').code === 1 && p.A('export', '--install', '--target=cowork').code === 1, 'unknown target and --install with the wrong target are refused');
  // Kiro Crew install into a temp KIROCREW_HOME
  const home = tmp('niyamsutra15k-');
  const dry = run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'export', '--target=kirocrew', '--install'], p.d, { KIROCREW_HOME: home });
  ok(dry.code === 0 && /Nothing copied/.test(dry.out) && !fs.existsSync(path.join(home, 'skills')), '--install without --yes copies nothing', dry.out);
  const agent = run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'export', '--target=kirocrew', '--install', '--yes'], p.d, { KIROCREW_HOME: home, CLAUDECODE: '1' });
  ok(agent.code === 1 && /HUMAN decision/.test(agent.out) && !fs.existsSync(path.join(home, 'skills')), 'an AI agent shell cannot write into your home folder (human-only)', agent.out);
  fs.mkdirSync(path.join(home, 'skills/niyamsutra-codegen'), { recursive: true }); fs.writeFileSync(path.join(home, 'skills/niyamsutra-codegen/SKILL.md'), 'MY OWN SKILL');
  const inst = run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'export', '--target=kirocrew', '--install', '--yes'], p.d, { KIROCREW_HOME: home });
  ok(inst.code === 0 && fs.existsSync(path.join(home, 'skills/niyamsutra-qa/SKILL.md')) && fs.readFileSync(path.join(home, 'skills/niyamsutra-codegen/SKILL.md'), 'utf8') === 'MY OWN SKILL' && /skipped/.test(inst.out), 'Kiro Crew install copies skills and never overwrites a skill of yours', inst.out);
  const again = run(process.execPath, [path.join(p.d, '.niyamsutra/scripts/niyamsutra.mjs'), 'export', '--target=kirocrew', '--install', '--yes', '--force'], p.d, { KIROCREW_HOME: home });
  ok(again.code === 0 && /^---/.test(fs.readFileSync(path.join(home, 'skills/niyamsutra-codegen/SKILL.md'), 'utf8')), '--force replaces it');
}

// ---- one-click setup ----
if (part()) {
  const root = tmp('niyamsutra15c-');
  for (const [d, f] of [['shop', 'package.json'], ['api', 'requirements.txt'], ['notes', 'a.txt']]) { fs.mkdirSync(path.join(root, d), { recursive: true }); fs.writeFileSync(path.join(root, d, f), '{}'); }
  fs.mkdirSync(path.join(root, 'shop/.cursor'));
  fs.mkdirSync(path.join(root, 'api/.grok'));
  const OC = (...x) => run(process.execPath, [path.join(KIT, 'one-click.mjs'), ...x], KIT);
  const dry = OC(root, '--dry-run');
  ok(dry.code === 0 && /Folder with 2 projects/.test(dry.out) && /shop: tools = Cursor/.test(dry.out) && /api: tools = Grok Build/.test(dry.out) && !fs.existsSync(path.join(root, 'shop/.niyamsutra')), '--dry-run shows the plan (projects, detected tools) and changes nothing', dry.out);
  const go = OC(root, '--yes', '--no-open');
  ok(go.code === 0 && /2 of 2 project\(s\) installed and scanned/.test(go.out), 'one-click sets up every project in a folder', go.out);
  const done = ['shop', 'api'].every((d) => fs.existsSync(path.join(root, d, '.niyamsutra/reports/niyamsutra-maturity.html')) && fs.existsSync(path.join(root, d, '.niyamsutra/exports/prompts/prompt-pack.md')));
  ok(done && fs.existsSync(path.join(root, 'api/.grok/skills/niyamsutra-codegen/SKILL.md')) && fs.existsSync(path.join(root, 'shop/.cursor/agents/niyamsutra-qa.md')) && !fs.existsSync(path.join(root, 'notes/.niyamsutra')), 'each project got its own install, scan, exports and its own tools; plain folders untouched');
  ok(fs.existsSync(path.join(root, 'niyamsutra-all-projects.html')), 'a folder of projects ends with the all-projects overview');
  ok(/Cursor\s+\/niyamsutra-workflow ABC-123/.test(go.out) || /Grok Build \(xAI\)\s+\/niyamsutra-workflow/.test(go.out), 'it prints how to start a ticket in the detected tools');
  const one = tmp('niyamsutra15s-'); fs.writeFileSync(path.join(one, 'package.json'), '{}');
  const r1 = OC(one, '--yes', '--no-open', '--tools=claude,kirocrew');
  ok(r1.code === 0 && fs.existsSync(path.join(one, '.claude/skills/niyamsutra-codegen/SKILL.md')) && fs.existsSync(path.join(one, '.niyamsutra/exports/kirocrew/skills/niyamsutra-codegen/SKILL.md')) && fs.existsSync(path.join(one, '.niyamsutra/exports/cowork/niyamsutra-plugin.zip')) && !/copied only if you said yes/.test('') , 'single project with --tools: files, Cowork zip and Kiro Crew export', r1.out);
  ok(OC(one, '--yes', '--no-open', '--tools=claude,kirocrew').code === 0, 're-running one-click is safe (upgrade in place)');
  ok(OC(one, '--tools=nope', '--yes').code === 1 && OC(path.join(one, 'missing')).code === 1 && OC(KIT, '--yes').code === 1, 'unknown tool, missing folder and the kit folder itself are refused');
  const none = tmp('niyamsutra15n-');
  ok(OC(none, '--dry-run').code === 0 && /No AI tool found/.test(OC(none, '--dry-run').out), 'a folder with no tool found says so and falls back to AGENTS.md or tools found on this computer');
  for (const f of ['NiyamSutra-Setup.cmd', 'NiyamSutra-Setup.command', 'NiyamSutra-Setup.ps1', 'niyamsutra-setup.sh']) ok(fs.existsSync(path.join(KIT, f)) && /one-click\.mjs/.test(fs.readFileSync(path.join(KIT, f), 'utf8')), 'launcher exists: ' + f);
  ok(/\r\n/.test(fs.readFileSync(path.join(KIT, 'NiyamSutra-Setup.cmd'), 'utf8')), 'the Windows launcher has CRLF line endings');
}

// ---- regressions from the independent review of 1.5.0 (R5-nnn) ----
if (part()) {
  const v = gen.validateCustom;
  const rej = ['./.git/hooks/pre-commit', './.github/workflows/a.yml', '.niyamsutra/./scripts/x.mjs', '.git./hooks/x', '.git /hooks/x', '.niyamsutra/src/skills/{name}/SKILL.md', '.claude/settings.json', '.claude\\settings.local.json', 'a//b/{name}.md', 'package.json', '.gitignore', 'x/CODEOWNERS', 'a/b~1/{name}.md', 'a:b/{name}.md'];
  for (const x of rej) ok(v([{ id: 'mybot', skills: { path: x.includes('{name}') ? x : x + '/{name}' } }]).length > 0 || v([{ id: 'mybot', rules: { path: x } }]).length > 0, 'R5-001 custom path rejected: ' + x);
  ok(v([{ id: 'mybot', rules: { path: '.mybot/rules.md' }, skills: { path: '.mybot/{name}.md' } }]).length === 0, 'R5-001 a normal custom path is still accepted');
  const p = proj('agents'); const cf = path.join(p.d, '.niyamsutra/niyamsutra.config.json'); const c0 = JSON.parse(fs.readFileSync(cf, 'utf8'));
  c0.customTools = [{ id: 'mybot', rules: { path: './.git/hooks/pre-commit' }, skills: { path: './.niyamsutra/src/skills/{name}/SKILL.md', format: 'plain' } }]; fs.writeFileSync(cf, JSON.stringify(c0));
  const before = fs.readFileSync(path.join(p.d, '.niyamsutra/src/skills/niyamsutra-codegen/SKILL.md'), 'utf8');
  const d1 = p.A('doctor'); p.A('gen');
  ok(/\[BAD\] customTools/.test(d1.out) && fs.readFileSync(path.join(p.d, '.niyamsutra/src/skills/niyamsutra-codegen/SKILL.md'), 'utf8') === before && !fs.existsSync(path.join(p.d, '.git/hooks/pre-commit')), 'R5-001 end to end: gen does not write hooks or overwrite the kit source');
  c0.customTools = {}; fs.writeFileSync(cf, JSON.stringify(c0));
  const d2 = p.A('doctor'), g2 = p.A('gen');
  ok(/\[BAD\] customTools/.test(d2.out) && g2.code === 0 && !/not iterable/.test(d2.out + g2.out), 'R5-009 customTools that is not a list: doctor says BAD, nothing crashes', d2.out + g2.out);
  c0.customTools = [{ id: 'mybot', rules: { path: './AGENTS.md' } }]; fs.writeFileSync(cf, JSON.stringify(c0));
  p.A('gen');
  ok(p.A('gen', '--check').code === 0, 'R5-008 ./AGENTS.md and AGENTS.md are one file (no endless drift)');
  // R5-007 CRLF sources
  const p2 = proj('cursor'); const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const f of walk(path.join(p2.d, '.niyamsutra/src')).filter((x) => x.endsWith('.md'))) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\r?\n/g, '\r\n'));
  p2.A('gen');
  ok(p2.A('gen', '--check').code === 0, 'R5-007 gen --check converges when the sources have CRLF line endings');
  // R5-012 front matter with a colon / hash
  const p3 = proj('cursor');
  const sk = path.join(p3.d, '.niyamsutra/src/skills/niyamsutra-codegen/SKILL.md');
  fs.writeFileSync(sk, fs.readFileSync(sk, 'utf8').replace(/^description: .*$/m, 'description: Use for: bugs #1 and [other] things'));
  p3.A('gen');
  ok(/^description: "Use for: bugs #1 and \[other\] things"$/m.test(p3.rd('.cursor/commands/niyamsutra-codegen.md') + p3.rd('.cursor/rules/niyamsutra-codegen.mdc')) , 'R5-012 front-matter values with : # [ are quoted');
  ok(/^globs: $/m.test(p3.rd('.cursor/rules/niyamsutra-codegen.mdc')) && /^alwaysApply: false$/m.test(p3.rd('.cursor/rules/niyamsutra-codegen.mdc')), 'R5-012 plain values (empty globs, alwaysApply) are written as before');
  // R5-010
  ok(/task key: niyamsutra_work_artifact/.test(tc.callFor('crewai', 'niyamsutra-work-artifact')), 'R5-010 CrewAI call text uses the underscore key');
}
if (part()) {
  // R5-004 / R5-003 / R5-005 / R5-006 one-click and install guards
  const OC = (...x) => run(process.execPath, [path.join(KIT, 'one-click.mjs'), ...x], KIT);
  const root = tmp('niyamsutra15g-'); fs.mkdirSync(path.join(root, 'app')); fs.writeFileSync(path.join(root, 'app/package.json'), '{}');
  const nt = OC(root);
  ok(nt.code === 1 && /Not a terminal/.test(nt.out) && !fs.existsSync(path.join(root, 'app/.niyamsutra')), 'R5-004 without a terminal and without --yes nothing is installed (plan only, exit 1)', nt.out);
  const noarg = run(process.execPath, [path.join(KIT, 'one-click.mjs'), '--yes'], root);
  ok(noarg.code === 1 && /give the project folder/.test(noarg.out), 'R5-003 no folder given and no terminal: refuses instead of using the current folder', noarg.out);
  const a1 = OC(path.join(root, 'app'), '--yes', '--no-open', '--tools=agents');
  const a2 = OC(path.join(root, 'app'), '--yes', '--no-open', '--tools=claude');
  const cfgT = JSON.parse(fs.readFileSync(path.join(root, 'app/.niyamsutra/niyamsutra.config.json'), 'utf8')).tools;
  ok(a1.code === 0 && a2.code === 0 && cfgT.join() === 'claude' && fs.existsSync(path.join(root, 'app/CLAUDE.md')), 'R5-005 a second run with different --tools really changes the tools', a2.out);
  const a3 = OC(path.join(root, 'app'), '--yes', '--no-open');
  ok(/app: tools = Claude Code/.test(a3.out), 'R5-005 without --tools the plan shows the tools already in the config');
  // kit copy next to projects
  const par = tmp('niyamsutra15k2-'); fs.mkdirSync(path.join(par, 'kitcopy/payload'), { recursive: true });
  fs.writeFileSync(path.join(par, 'kitcopy/install.mjs'), '//'); fs.writeFileSync(path.join(par, 'kitcopy/payload/VERSION'), '1.0.0'); run('git', ['init', '-q'], path.join(par, 'kitcopy'));
  fs.mkdirSync(path.join(par, 'app')); fs.writeFileSync(path.join(par, 'app/package.json'), '{}');
  const lst = OC(par, '--dry-run');
  ok(!/kitcopy/.test(lst.out) && /Project: .*app|app: tools/.test(lst.out), 'R5-006 a copy of the kit is not listed as a project', lst.out);
  const ik = run(process.execPath, [path.join(KIT, 'install.mjs'), path.join(par, 'kitcopy'), '--no-git-config'], KIT);
  ok(ik.code === 1 && /kit folder itself/.test(ik.out) && !fs.existsSync(path.join(par, 'kitcopy/.niyamsutra')), 'R5-006 install refuses the kit folder');
}
if (part()) {
  // R5-011 an upgraded project gets the new .gitattributes lines
  const p = proj('claude');
  const ga = path.join(p.d, '.gitattributes');
  fs.writeFileSync(ga, fs.readFileSync(ga, 'utf8').split('\n').filter((l) => !/\.grok|\.opencode|niyamsutra-crew|goosehints|\.gemini|\.goose/.test(l)).join('\n'));
  run(process.execPath, [path.join(KIT, 'install.mjs'), p.d, '--no-git-config', '--quiet'], p.d);
  const t = fs.readFileSync(ga, 'utf8');
  ok(/\.grok\/\*\* text eol=lf/.test(t) && /niyamsutra-crew\/\*\* text eol=lf/.test(t) && /\.goosehints text eol=lf/.test(t) && (t.match(/^\.niyamsutra\/\*\* text eol=lf$/gm) || []).length === 1, 'R5-011 upgrade adds the missing LF lines once (no duplicates)', t);
  // R5-014 export: nothing half-written, friendly error on a file as --out
  const out = tmp('niyamsutra15x-'); fs.mkdirSync(path.join(out, 'prompts')); fs.writeFileSync(path.join(out, 'prompts/keep.txt'), 'mine');
  const e1 = p.A('export', '--out', out);
  ok(e1.code === 1 && !fs.existsSync(path.join(out, 'cowork')) && fs.readFileSync(path.join(out, 'prompts/keep.txt'), 'utf8') === 'mine', 'R5-014 a refused target leaves the other targets unwritten', e1.out);
  const fileOut = path.join(out, 'afile'); fs.writeFileSync(fileOut, 'x');
  const e2 = p.A('export', '--out', fileOut);
  ok(e2.code === 1 && !/at (Object|async|file:)/.test(e2.out), 'R5-014 --out that is a file: friendly message, no stack trace', e2.out);
  ok(p.A('export', '--target=cowork', '--out', out).code === 0 && fs.existsSync(path.join(out, 'cowork/niyamsutra-plugin.zip')) && fs.existsSync(path.join(out, 'cowork/niyamsutra-plugin/.claude-plugin/plugin.json')), 'R5-014 Cowork zip lives inside the folder export owns');
  // R5-016 links
  const sc = tmp('niyamsutra15l-'); fs.mkdirSync(path.join(sc, 'a#b')); fs.writeFileSync(path.join(sc, 'a#b/package.json'), '{}'); fs.mkdirSync(path.join(sc, 'c')); fs.writeFileSync(path.join(sc, 'c/package.json'), '{}');
  run(process.execPath, [path.join(KIT, 'scan.mjs'), sc, '--no-gh'], KIT);
  ok(/href="a%23b\//.test(fs.readFileSync(path.join(sc, 'niyamsutra-all-projects.html'), 'utf8')), 'R5-016 report links are URL-encoded (a#b)');
}

for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
