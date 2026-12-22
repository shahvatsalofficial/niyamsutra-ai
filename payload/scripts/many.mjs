// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// retro --folder <dir> / health --folder <dir>: the same report for every project in a folder that has the kit installed (one overview).
// Each project is asked through its OWN installed kit (its own config, its own commands), so numbers are comparable but never mixed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, die, today, safeOut, humanOnly } from './lib.mjs';

const SKIP = /^(node_modules|dist|build|vendor|coverage|\.git|\.niyamsutra|ready)$/;
function projects(root, depth = 2) {
  const out = [];
  const walk = (d, l) => {
    let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!e.isDirectory() || e.isSymbolicLink() || SKIP.test(e.name) || e.name.startsWith('.')) continue;
      const p = path.join(d, e.name);
      if (fs.existsSync(path.join(p, '.git'))) out.push(p); else if (l < depth) walk(p, l + 1);
    }
  };
  walk(root, 1);
  return out;
}
export async function many(kind, a) {
  const dir = path.resolve(String(a.folder));
  if (!a.yes) die(`${kind} --folder RUNS the installed kit scripts and the configured commands of EVERY project inside ${dir}. Look at the projects first, then add --yes (a person only) to allow it.`);
  humanOnly(`${kind} --folder`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) die('not a folder: ' + a.folder);
  const ps = projects(dir, Math.min(4, Math.max(1, +a.depth || 2)));
  if (!ps.length) die('no git project found inside ' + dir);
  const rows = [];
  for (const p of ps) {
    const name = path.relative(dir, p).split(path.sep).join('/');
    const cli = path.join(p, '.niyamsutra', 'scripts', 'niyamsutra.mjs');
    if (!fs.existsSync(cli)) { rows.push([name, 'kit not installed', '', '', '']); continue; }
    const args = kind === 'retro' ? ['retro', '--days', String(+a.days || 7)] : ['health', ...(a.fast ? ['--fast'] : [])];
    const r = spawnSync(process.execPath, [cli, ...args], { cwd: p, encoding: 'utf8', timeout: 20 * 60000, maxBuffer: 20 * 1024 * 1024 });
    const t = (r.stdout || '') + (r.stderr || '');
    if (kind === 'retro') {
      const m = /(\d+) commits by (\d+) author/.exec(t), ai = /AI-assisted commits: (\d+) of (\d+) \((\d+%|-)\)/.exec(t), tr = /Test lines per code line: ([\d.-]+)/.exec(t);
      rows.push([name, m ? m[1] : 'no commits', m ? m[2] : '', ai ? ai[3] : '', tr ? tr[1] : '']);
    } else {
      const m = /Code health [\d-]+: ([\d.]+) \/ 10 \(([^)]*)\)/.exec(t), f = (t.match(/\| FAIL/g) || []).length;
      rows.push([name, m ? m[1] + ' / 10' : (/nothing to measure/.test(t) ? 'no commands configured' : 'failed to run'), m ? m[2] : '', String(f), '']);
    }
  }
  const head = kind === 'retro' ? ['Project', 'Commits', 'Authors', 'AI-assisted', 'Test lines per code line'] : ['Project', 'Score', 'Trend', 'Failed checks', ''];
  const md = `# ${kind === 'retro' ? 'Retro' : 'Code health'} for ${ps.length} project(s), ${today()}\n\n| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => '| ' + r.join(' | ') + ' |').join('\n')}\n\nEach row comes from that project's own installed kit. Projects without the kit are listed but not measured.\n`;
  const out = a.out && a.out !== true ? safeOut(a.out) : path.join(ROOT, '.niyamsutra', 'reports', `niyamsutra-${kind}-all.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, md);
  console.log(md + 'saved: ' + out);
}
