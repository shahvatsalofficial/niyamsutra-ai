#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// ONE-CLICK SETUP for any system. Double-click NiyamSutra-Setup.cmd (Windows) / NiyamSutra-Setup.command (macOS) / run ./niyamsutra-setup.sh (Linux),
// or drag a project folder onto it, or: node one-click.mjs [project-or-folder] [--yes] [--tools=a,b] [--dry-run] [--no-open] [--depth N]
// What it does, in order (and shows you the plan first):
//   1 find the project, or every project inside a folder      2 find the AI tools (project files, then this computer)
//   3 install the kit for those tools                         4 project review, generate files, doctor, maturity scan
//   5 export prompts / Cowork plugin / Kiro Crew / CrewAI     6 open the report
// It never pushes, commits, approves or writes outside the project (the Kiro Crew copy into your home folder asks first).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isProject, findProjects, isKit } from './projects.mjs';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const VAL = ['tools', 'depth'];
const flag = (n) => { for (let i = 0; i < argv.length; i++) { const x = argv[i]; if (x === '--' + n) return argv[i + 1] && !argv[i + 1].startsWith('--') && VAL.includes(n) ? argv[i + 1] : true; if (x.startsWith('--' + n + '=')) return x.slice(n.length + 3); } return undefined; };
const pos = argv.filter((x, i) => !x.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && VAL.includes(argv[i - 1].slice(2)) && !argv[i - 1].includes('=')));
const YES = !!flag('yes'), DRY = !!flag('dry-run'), TTY = !!(process.stdin.isTTY && process.stdout.isTTY);
const say = (...x) => console.log(...x);
const die = (m) => { console.error('\nNiyamSutra one-click: ' + m); process.exit(1); };
if (+process.versions.node.split('.')[0] < 22) die('Node 22+ is required: https://nodejs.org');

const rl = TTY ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
const ask = (q, def = '') => (rl && !YES ? new Promise((res) => rl.question(q, (a) => res(a.trim() || def))) : Promise.resolve(def));
const yes = async (q, def = true) => { if (YES) return def; if (!rl) return def; const a = (await ask(`${q} [${def ? 'Y/n' : 'y/N'}] `)).toLowerCase(); return a ? a.startsWith('y') : def; };
const node = (args, cwd) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });

const gen = await import(pathToFileURL(path.join(KIT, 'payload/scripts/gen.mjs')).href);
const { TOOL_CALLS, callFor } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/toolcalls.mjs')).href);
const VERSION = fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim();

say(`\nNiyamSutra kit ${VERSION} - one-click setup\n${'='.repeat(40)}`);

// ---- 1. where ----
let target = pos[0];
if (!target) {
  const here = process.cwd(), d0 = Math.min(4, Math.max(1, +flag('depth') || 2));
  const hereOk = !isKit(here) && (isProject(here) || findProjects(here, d0).length > 0);
  if (!TTY) die('give the project folder: node one-click.mjs <folder> --yes  (or drag the folder onto NiyamSutra-Setup.cmd)');
  target = await ask(hereOk ? `Project folder, or a folder that holds several projects [Enter = ${here}]: ` : 'Project folder, or a folder that holds several projects (full path): ', hereOk ? here : '');
}
target = target.replace(/^"+|"+$/g, '');
if (!target) die('no folder given');
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) die('not a folder: ' + target);
target = fs.realpathSync.native(path.resolve(target));
if (isKit(target)) die('that is the kit folder itself. Give YOUR project folder.');

const depth = Math.min(4, Math.max(1, +flag('depth') || 2));
const kids = isProject(target) ? [] : findProjects(target, depth);
const projects = kids.length ? kids : [target];
say(kids.length ? `Folder with ${kids.length} projects:\n${kids.map((p) => '  - ' + path.relative(target, p).split(path.sep).join('/')).join('\n')}` : `Project: ${target}`);

// ---- 2. tools ----
const HOME = os.homedir();
const homeHints = {
  claude: path.join(HOME, '.claude'), cursor: path.join(HOME, '.cursor'), kiro: path.join(HOME, '.kiro'),
  kirocrew: process.env.KIROCREW_HOME || path.join(HOME, '.kiro', 'crew'), grok: path.join(HOME, '.grok'), gemini: path.join(HOME, '.gemini'),
  opencode: path.join(HOME, '.config', 'opencode'), goose: path.join(HOME, '.config', 'goose'), windsurf: path.join(HOME, '.codeium', 'windsurf'),
  continue: path.join(HOME, '.continue'), amazonq: path.join(HOME, '.aws', 'amazonq'),
};
const onThisComputer = Object.keys(homeHints).filter((t) => fs.existsSync(homeHints[t]) && gen.ALL.includes(t));
let given = flag('tools');
if (given === true) die('--tools needs a value, for example --tools=claude,cursor');
const bad = given ? String(given).split(',').filter((t) => !gen.ALL.includes(t)) : [];
if (bad.length) die(`unknown tool(s): ${bad.join(', ')}. Valid: ${gen.ALL.join(', ')}`);
const plan = projects.map((p) => {
  const inProject = gen.detectTools(p);
  const cfgTools = (() => { try { return JSON.parse(fs.readFileSync(path.join(p, '.niyamsutra/niyamsutra.config.json'), 'utf8')).tools; } catch { return null; } })();
  const fromCfg = Array.isArray(cfgTools) && cfgTools.length && !(cfgTools.length === 1 && cfgTools[0] === 'agents' && inProject.length) ? cfgTools : null;
  return { p, rel: path.relative(target, p).split(path.sep).join('/') || path.basename(p), tools: given ? String(given).split(',') : fromCfg || (inProject.length ? inProject : null) };
});
let fallback = null;
if (plan.some((x) => !x.tools)) {
  fallback = onThisComputer.length ? onThisComputer : ['agents'];
  say(`\nNo AI tool found in ${plan.filter((x) => !x.tools).length > 1 ? 'some projects' : 'the project'}. ` + (onThisComputer.length ? `Found on this computer: ${onThisComputer.map((t) => TOOL_CALLS[t]?.label || t).join(', ')}.` : 'Nothing found on this computer either: only the shared AGENTS.md will be made.'));
  if (rl && !YES) {
    const a = await ask(`Tools to set up [Enter = ${fallback.join(',')}] (comma list, ids: ${gen.ALL.join(' ')}): `, fallback.join(','));
    const b2 = a.split(',').map((x) => x.trim()).filter(Boolean).filter((t) => !gen.ALL.includes(t));
    if (b2.length) die('unknown tool(s): ' + b2.join(', '));
    fallback = a.split(',').map((x) => x.trim()).filter(Boolean);
  }
  for (const x of plan) if (!x.tools) x.tools = fallback;
}
say('\nPlan:');
for (const x of plan) say(`  ${x.rel}: tools = ${x.tools.map((t) => TOOL_CALLS[t]?.label || t).join(', ')}`);
say('Steps for each project: install -> project review -> generate files -> doctor -> maturity scan -> export prompts' + ' -> open report.\nNothing is committed, pushed or approved.');
if (DRY) { say('\n--dry-run: nothing was changed.'); process.exit(0); }
if (!rl && !YES) { say('\nNot a terminal, so nothing was changed. Add --yes to run it, or --dry-run to only see the plan.'); process.exit(1); }
if (!(await yes('\nGo?', true))) { say('Stopped. Nothing was changed.'); process.exit(0); }

// ---- 3-5. do it ----
const results = [];
for (const x of plan) {
  say(`\n--- ${x.rel} ---`);
  const run = (label, args, cwd = x.p) => { const r = node(args, cwd); const ok = r.status === 0; say(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) say('       ' + ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-3).join('\n       ')); return { ok, r }; };
  const A = (...c) => [path.join(x.p, '.niyamsutra/scripts/niyamsutra.mjs'), ...c];
  const res = { rel: x.rel, tools: x.tools, steps: {} };
  res.steps.install = run('install the kit', [path.join(KIT, 'install.mjs'), x.p, '--tools=' + x.tools.join(','), '--quiet']).ok;
  if (res.steps.install) {
    { // install keeps the tools of an existing config; make the config match the plan
      let now = null; try { now = JSON.parse(fs.readFileSync(path.join(x.p, '.niyamsutra/niyamsutra.config.json'), 'utf8')).tools; } catch { /* none */ }
      if (JSON.stringify(now) !== JSON.stringify(x.tools)) res.steps.tools = run('apply tools ' + x.tools.join(','), A('setup', '--tools=' + x.tools.join(','))).ok;
    }
    res.steps.review = run('project review (read-only)', A('project-review')).ok;
    res.steps.gen = run('generate rule / skill / agent files', A('gen')).ok;
    { const d = node(A('doctor'), x.p); const lines = ((d.stdout || '') + (d.stderr || '')).split('\n').map((l) => l.trim()); res.bad = lines.filter((l) => l.startsWith('[BAD]')); res.warn = lines.filter((l) => l.startsWith('[WARN]')).length; say(`  ${res.bad.length ? 'todo' : 'ok  '} doctor: ${res.bad.length} to fix now, ${res.warn} to look at later`); for (const l of res.bad) say('       ' + l); }
    res.steps.maturity = run('maturity scan', A('maturity', '--no-gh')).ok;
    const targets = ['prompts', ...(x.tools.includes('claude') ? ['cowork'] : []), ...(x.tools.includes('kirocrew') ? ['kirocrew'] : []), ...(x.tools.includes('crewai') ? ['crewai'] : []), ...(x.tools.includes('goose') ? ['goose'] : [])];
    res.steps.export = run('export ' + targets.join(', '), A('export', '--target=' + targets.join(','))).ok;
    res.report = path.join(x.p, '.niyamsutra/reports/niyamsutra-maturity.html');
    res.kirocrew = x.tools.includes('kirocrew');
  }
  results.push(res);
}

// ---- Kiro Crew: the one thing that lives outside the project ----
if (results.some((r) => r.kirocrew) && rl && !YES) {
  const first = results.find((r) => r.kirocrew);
  if (await yes(`\nKiro Crew keeps its skills in your home folder (${homeHints.kirocrew}${path.sep}skills). Copy the NiyamSutra skills there now?`, false)) {
    const r = node([path.join(target, results.length > 1 ? first.rel : '', '.niyamsutra/scripts/niyamsutra.mjs'), 'export', '--target=kirocrew', '--install', '--yes'], path.join(target, results.length > 1 ? first.rel : ''));
    say((r.stdout || r.stderr || '').trim().split('\n').slice(-4).join('\n'));
  }
}

// ---- 6. summary and report ----
const bads = results.filter((r) => Object.values(r.steps).some((v) => !v));
for (const r of results) if (r.bad && r.bad.length) say(`\nTo fix in ${r.rel}:\n  ` + r.bad.join('\n  ') + '\n  (details: node .niyamsutra/scripts/niyamsutra.mjs doctor)');
say(`\n${'='.repeat(40)}\nDone: ${results.length - bads.length} of ${results.length} project(s) installed and scanned.${bads.length ? ' Problems in: ' + bads.map((r) => r.rel).join(', ') + ' (see FAIL lines above; re-running is safe).' : ''}`);
const ex = results.find((r) => r.steps.install);
if (ex) {
  say('\nNext, in each project (open it in your tool):');
  for (const t of ex.tools.filter((t) => TOOL_CALLS[t])) say(`  ${TOOL_CALLS[t].label.padEnd(26)} ${callFor(t, 'niyamsutra-workflow')} ABC-123`);
  say('  Tell the kit where the code is hosted and answer the open questions:  node .niyamsutra/scripts/niyamsutra.mjs setup');
  say('  Every change:  node .niyamsutra/scripts/niyamsutra.mjs gate     Level prompts for any agent: .niyamsutra/exports/prompts/prompt-pack.md');
  if (ex.kirocrew) say('  Kiro Crew: skills copied only if you said yes; otherwise later with  node .niyamsutra/scripts/niyamsutra.mjs export --target=kirocrew --install --yes  (run in your own terminal).');
}
let open = null;
if (results.length > 1) {
  const r = node([path.join(KIT, 'scan.mjs'), target, '--no-gh', '--depth', String(depth)], KIT);
  open = path.join(target, 'niyamsutra-all-projects.html');
  say(r.status === 0 || fs.existsSync(open) ? `\nOverview of all projects: ${open}` : '\n(overview not written: ' + (r.stderr || '').trim().split('\n').pop() + ')');
} else if (ex) open = ex.report;
if (open && fs.existsSync(open) && TTY && !flag('no-open')) {
  const opener = process.platform === 'win32' ? ['explorer.exe', [open]] : process.platform === 'darwin' ? ['open', [open]] : ['xdg-open', [open]];
  try { spawnSync(opener[0], opener[1], { stdio: 'ignore', windowsHide: true }); } catch { /* the path was printed above */ }
}
if (rl) rl.close();
process.exitCode = bads.length ? 1 : 0;
