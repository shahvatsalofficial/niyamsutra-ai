#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// One-shot maturity scan of ANY project folder, no install needed.
//   node scan.mjs [dir] [--out <dir>] [--no-gh] [--min-level N] [--all | --single] [--depth N]
// One project: writes niyamsutra-maturity.html/.json to <dir>/.niyamsutra/reports/ (nothing else in the project is touched).
// A folder that holds SEVERAL projects (no .git / manifest of its own): every project inside is scanned on its own and one
// overview page is written (<dir>/niyamsutra-all-projects.html + .md, or into --out). Force with --all, or --single to scan the folder itself.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isProject, findProjects } from './projects.mjs';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const VAL = ['out', 'min-level', 'depth'];
const flag = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? undefined : argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true; };
const dir = argv.find((x, i) => !x.startsWith('--') && !(i > 0 && VAL.includes(argv[i - 1].slice(2)) && argv[i - 1].startsWith('--'))) || process.cwd();
const target = fs.existsSync(dir) ? fs.realpathSync.native(path.resolve(dir)) : path.resolve(dir);
if (+process.versions.node.split('.')[0] < 22) { console.error('Node 22+ required'); process.exit(1); }
if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) { console.error('not a folder: ' + target); process.exit(1); }

const depth = Math.min(4, Math.max(1, +flag('depth') || 2));
const multi = flag('all') ? true : flag('single') ? false : !isProject(target) && findProjects(target, depth).length > 0;

if (!multi) {
  process.env.NIYAMSUTRA_ROOT = target;
  process.env.NIYAMSUTRA_HOME = path.join(target, '.niyamsutra'); // an installed kit's config is honoured; none installed = kit checks show MISSING
  if (flag('out')) process.env.NIYAMSUTRA_OUT = path.resolve(flag('out'));
  const m = await import(path.join(KIT, 'payload/scripts/maturity.mjs').replace(/\\/g, '/').replace(/^([A-Za-z]):/, 'file:///$1:'));
  await m.run({ _: [], 'no-gh': !!flag('no-gh'), ...(flag('min-level') ? { 'min-level': flag('min-level') } : {}) });
} else {
  const projects = findProjects(target, depth);
  if (!projects.length) { console.error('no project found inside ' + target + ' (looked for .git or a manifest such as package.json, pom.xml, go.mod ... up to ' + depth + ' levels deep)'); process.exit(1); }
  const outBase = flag('out') ? path.resolve(flag('out')) : null;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  console.log(`NiyamSutra scan: ${projects.length} projects found in ${target}`);
  const rows = [];
  let bad = 0;
  for (const p of projects) {
    const name = path.relative(target, p).split(path.sep).join('/');
    const outDir = outBase ? path.join(outBase, name.replace(/[\\/]/g, '__')) : path.join(p, '.niyamsutra', 'reports');
    const args = [path.join(KIT, 'scan.mjs'), p, '--single', '--out', outDir, ...(flag('no-gh') ? ['--no-gh'] : []), ...(flag('min-level') ? ['--min-level', String(flag('min-level'))] : [])];
    const env = { ...process.env }; for (const k of ['NIYAMSUTRA_ROOT', 'NIYAMSUTRA_HOME', 'NIYAMSUTRA_OUT']) delete env[k];
    const r = spawnSync(process.execPath, args, { encoding: 'utf8', env });
    const jf = path.join(outDir, 'niyamsutra-maturity.json');
    let d = null;
    try { d = JSON.parse(fs.readFileSync(jf, 'utf8')); } catch { /* scan failed */ }
    if (!d) { bad++; rows.push({ name, error: ((r.stderr || r.stdout || '').trim().split('\n').pop() || 'scan failed').slice(0, 200) }); console.log(`  FAILED  ${name}`); continue; }
    if (r.status) bad++;
    const c = (s) => d.items.filter((i) => i.state === s).length;
    rows.push({ name, level: d.reached, sc: d.sc, done: c('done'), partial: c('partial'), missing: c('missing'), unknown: c('unknown'), na: c('na'), installed: d.installed, tools: d.tools || [], platform: `${d.platform.kind || d.platform.host}${d.platform.planLabel ? ' / ' + d.platform.planLabel : ''}`, report: path.relative(outBase || target, path.join(outDir, 'niyamsutra-maturity.html')).split(path.sep).join('/'), next: d.next.slice(0, 3).map((i) => `[${i.area}] ${i.title}`), belowMin: !!r.status });
    console.log(`  Level ${d.reached}  L1 ${Math.round(d.sc[1] * 100)}% L2 ${Math.round(d.sc[2] * 100)}% L3 ${Math.round(d.sc[3] * 100)}%  ${name}`);
  }
  const ok = rows.filter((r) => !r.error);
  const avg = (l) => (ok.length ? Math.round((ok.reduce((s, r) => s + r.sc[l], 0) / ok.length) * 100) : 0);
  const at = new Date().toISOString().slice(0, 16).replace('T', ' ') + 'Z';
  const base = outBase || target;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NiyamSutra All Projects</title><style>
:root{--bg:#f6f7f9;--fg:#15171a;--card:#fff;--mut:#5b6470;--line:#e3e6ea;--acc:#2457d6;--ok:#0a7d3b;--warn:#a15c00;--bad:#c4261d}
@media(prefers-color-scheme:dark){:root{--bg:#0f1115;--fg:#e8eaed;--card:#171a20;--mut:#9aa3af;--line:#262b33;--acc:#7da2ff;--ok:#3ddc84;--warn:#f5b041;--bad:#ff6b61}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,Segoe UI,sans-serif}main{max-width:1200px;margin:0 auto;padding:24px 16px 60px}.mut{color:var(--mut)}
.kpis{display:flex;flex-wrap:wrap;gap:12px;margin:14px 0}.kpi{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 16px;min-width:130px}.kpi b{font-size:24px;display:block}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);display:block;overflow-x:auto}th,td{padding:7px 10px;border-top:1px solid var(--line);text-align:left;vertical-align:top;font-size:14px}th{background:var(--bg)}
a{color:var(--acc)}.l0{color:var(--bad)}.l1,.l2{color:var(--warn)}.l3{color:var(--ok)}ul{margin:0;padding-left:16px}</style></head><body><main>
<h1>NiyamSutra maturity - all projects</h1><p class="mut">Folder <code>${esc(target)}</code> · ${at} · ${rows.length} projects · each row links to that project's own detailed report. Re-scan: <code>node scan.mjs "${esc(target)}"</code></p>
<div class="kpis"><div class="kpi"><b>${rows.length}</b>projects</div><div class="kpi"><b>${avg(1)}%</b>avg Level 1</div><div class="kpi"><b>${avg(2)}%</b>avg Level 2</div><div class="kpi"><b>${avg(3)}%</b>avg Level 3</div><div class="kpi"><b>${ok.filter((r) => r.level === 0).length}</b>at Level 0</div></div>
<table><tr><th>Project</th><th>Level</th><th>L1</th><th>L2</th><th>L3</th><th>Done</th><th>Partial</th><th>Missing</th><th>Unknown</th><th>Tools</th><th>Platform</th><th>Top next actions</th></tr>
${rows.map((r) => r.error ? `<tr><td>${esc(r.name)}</td><td colspan="11" class="l0">scan failed: ${esc(r.error)}</td></tr>` : `<tr><td><a href="${esc(r.report.split('/').map(encodeURIComponent).join('/'))}">${esc(r.name)}</a>${r.installed ? '' : '<br><span class="mut">kit not installed</span>'}</td><td class="l${r.level}"><b>${r.level}</b></td><td>${Math.round(r.sc[1] * 100)}%</td><td>${Math.round(r.sc[2] * 100)}%</td><td>${Math.round(r.sc[3] * 100)}%</td><td>${r.done}</td><td>${r.partial}</td><td>${r.missing}</td><td>${r.unknown}</td><td>${esc((r.tools || []).join(', ') || 'none chosen')}</td><td>${esc(r.platform)}</td><td><ul>${r.next.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></td></tr>`).join('\n')}</table>
${''}<div class="kpi" style="display:block;max-width:none;margin:14px 0"><b style="font-size:17px">Commands for these projects</b><p>Install the kit in every project above (run from the kit folder; without <code>--tools</code> each project keeps the tools it already uses):<br><code>node install.mjs "${esc(target)}" --all --tools=claude,cursor</code></p><p>Install in ONE project: <code>node install.mjs "&lt;project&gt;" --tools=claude,cursor</code> &middot; then inside it: <code>node .niyamsutra/scripts/niyamsutra.mjs setup</code>, <code>project-review</code>, <code>gate</code>.</p><p>Scan again (all): <code>node scan.mjs "${esc(target)}"</code> &middot; one project: <code>node scan.mjs "&lt;project&gt;"</code> &middot; only a level check for CI: add <code>--min-level 2</code>.</p><p>How to run the skills in each tool is in every project's own report (section "Run the skills in YOUR tools") and in <code>COMPLETE-GUIDE.html</code> section 13.</p></div>
<p class="mut">UNKNOWN = the repository alone cannot answer (platform settings). Install the kit in a project and run <code>niyamsutra setup</code> there to answer. Scores exclude UNKNOWN. Each project is scanned independently with its own git history, config and remote.</p></main></body></html>`;
  fs.mkdirSync(base, { recursive: true });
  fs.writeFileSync(path.join(base, 'niyamsutra-all-projects.html'), html);
  fs.writeFileSync(path.join(base, 'niyamsutra-all-projects.md'), `# NiyamSutra maturity - all projects\n\nFolder: ${target} (${at})\n\n| Project | Level | L1 | L2 | L3 | Done | Partial | Missing | Unknown | Tools | Platform | Report |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n${rows.map((r) => r.error ? `| ${r.name} | scan failed | | | | | | | | | | ${r.error} |` : `| ${r.name} | ${r.level} | ${Math.round(r.sc[1] * 100)}% | ${Math.round(r.sc[2] * 100)}% | ${Math.round(r.sc[3] * 100)}% | ${r.done} | ${r.partial} | ${r.missing} | ${r.unknown} | ${(r.tools || []).join(', ') || 'none chosen'} | ${r.platform} | ${r.report} |`).join('\n')}\n## Commands for these projects\n\n- Install the kit in every project above (from the kit folder): \`node install.mjs "${target}" --all --tools=claude,cursor\`\n- Install in one project: \`node install.mjs "<project>" --tools=claude,cursor\`, then inside it: \`node .niyamsutra/scripts/niyamsutra.mjs setup\`, \`project-review\`, \`gate\`\n- Scan again: \`node scan.mjs "${target}"\` (all) or \`node scan.mjs "<project>"\` (one); add \`--min-level 2\` for CI\n- Skills in each tool: see each project's report or COMPLETE-GUIDE.html section 13\n`);
  fs.writeFileSync(path.join(base, 'niyamsutra-all-projects.json'), JSON.stringify({ at, folder: target, projects: rows }, null, 2) + '\n');
  console.log('Overview: ' + path.join(base, 'niyamsutra-all-projects.html'));
  if (bad && flag('min-level')) process.exitCode = 1;
}
