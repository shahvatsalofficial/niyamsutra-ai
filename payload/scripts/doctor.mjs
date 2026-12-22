// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Setup health check.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, config, git, read } from './lib.mjs';
import { drift, validateCustom, budget } from './gen.mjs';

const has = (t) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [t], { stdio: 'ignore' }).status === 0;

export async function run() {
  const rows = [];
  const add = (s, n, d = '') => rows.push(`[${s}] ${n}${d ? ' - ' + d : ''}`);
  let cfg = {};
  try { cfg = config(); add('OK', 'niyamsutra.config.json is valid JSON'); } catch (e) { add('BAD', 'niyamsutra.config.json', e.message); }
  add(+process.versions.node.split('.')[0] >= 22 ? 'OK' : 'BAD', 'Node >= 22', process.version);
  const repo = !!git(['rev-parse', '--git-dir']);
  add(repo ? 'OK' : 'BAD', 'Git repository');
  const hp = git(['config', 'core.hooksPath']);
  const top = git(['rev-parse', '--show-toplevel']);
  const hookFile = hp && top ? path.resolve(top, hp, 'pre-push') : '';
  add(hookFile && fs.existsSync(hookFile) ? 'OK' : 'WARN', 'Git hooks active (pre-push found)', hookFile ? hookFile : 'git config core.hooksPath .githooks  (in a sub-folder of a bigger repo: <folder>/.githooks)');
  if (hookFile && fs.existsSync(hookFile) && process.platform !== 'win32') add((fs.statSync(hookFile).mode & 0o111) ? 'OK' : 'BAD', 'Git hooks are executable', 'chmod +x ' + path.dirname(hookFile) + '/*  (zip/copy may drop the exec bit)');
  if (cfg.customTools !== undefined) { const ce = validateCustom(cfg.customTools); add(ce.length ? 'BAD' : 'OK', 'customTools (your own AI tools) are valid', ce.join(' | ')); }
  { let bp = []; try { bp = budget({ dry: true }).problems; } catch (e) { bp = [e.message]; } add(bp.length ? 'WARN' : 'OK', 'Skill size budget (descriptions <= 260 chars, ceilings only shrink)', bp.join(' | ')); }
  const d = drift(cfg);
  add(d.length ? 'WARN' : 'OK', 'Generated tool files in sync', d.length ? 'run gen' : '');
  add(/<FILL/.test(read(path.join(ROOT, '.niyamsutra/src/constitution/00-project-context.md'))) ? 'WARN' : 'OK', 'Project context filled in');
  const cmds = Object.entries(cfg.commands || {});
  add(cmds.filter(([, v]) => v).length >= 5 ? 'OK' : 'WARN', 'Gate commands configured', cmds.filter(([, v]) => !v).map(([k]) => k).join(', ') + ' empty');
  for (const t of ['gitleaks', 'semgrep', 'osv-scanner', 'gh']) add(has(t) ? 'OK' : 'INFO', `tool: ${t}`, has(t) ? '' : 'optional locally, CI installs it (see tools/install-scanners)');
  add(cfg.tracker?.kind !== 'none' && cfg.tracker?.baseUrl ? 'OK' : 'INFO', 'Tracker configured', cfg.tracker?.kind);
  add(process.env.NIYAMSUTRA_TRACKER_TOKEN ? 'OK' : 'INFO', 'NIYAMSUTRA_TRACKER_TOKEN env set', 'only needed for artifact push --yes');
  add(/^[^#\n].*@\S+/m.test(read(path.join(ROOT, '.github/CODEOWNERS'))) ? 'OK' : 'WARN', 'CODEOWNERS has real owners', 'required reviewers need it');
  console.log(rows.join('\n'));
  process.exitCode = rows.some((r) => r.startsWith('[BAD]')) ? 1 : 0;
}
