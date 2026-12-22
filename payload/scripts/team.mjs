// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// team init required|optional | team status
// Make sure every teammate (and every agent session) has the hooks on, without anyone reading a manual.
//   required: a Claude Code SessionStart hook prints exactly what is missing and the one command to fix it.
//   optional: the same hint, shorter, and only the first time per day.
// The decision is in the config (reviewed in a PR). Other AI tools: the git hooks and CI still apply.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ASD, config, read, write, writeJson, git, die, humanOnly } from './lib.mjs';

const cmpv = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; return 0; };
export function sessionStart() { // called by the Claude Code SessionStart hook; prints context for the session
  const cfg = config();
  const mode = cfg.team?.mode;
  if (!mode) return;
  const msgs = [];
  const hp = git(['config', 'core.hooksPath']);
  if (!hp || !fs.existsSync(path.join(ROOT, hp, 'pre-push'))) msgs.push('git hooks are OFF in this clone. Run once: git config core.hooksPath .githooks');
  const want = read(path.join(ASD, 'VERSION')).trim();
  if (cfg.team?.minVersion && want && cmpv(want, cfg.team.minVersion) < 0) msgs.push(`kit ${want} is older than the team minimum ${cfg.team.minVersion}. Run: node .niyamsutra/scripts/niyamsutra.mjs upgrade --kit <kit folder> --yes`);
  if (!msgs.length) return;
  console.log(`NiyamSutra (${mode}): ${msgs.join(' | ')}${mode === 'required' ? '\nDo not push until this is fixed: the push guard and CI will refuse it anyway.' : ''}`);
}
export async function run(a) {
  const sub = a._[0] || 'status';
  const cfg = config();
  if (sub === 'status') { console.log(`team mode: ${cfg.team?.mode || 'off'}${cfg.team?.minVersion ? `, minimum kit ${cfg.team.minVersion}` : ''}`); return; }
  if (sub !== 'init' || !['required', 'optional', 'off'].includes(a._[1])) die('usage: team init required|optional|off [--min-version X.Y.Z] | team status');
  humanOnly('team init');
  if (a['min-version'] !== undefined && !/^\d+\.\d+\.\d+$/.test(String(a['min-version']))) die('--min-version must look like 1.6.0');
  const p = path.join(ASD, 'niyamsutra.config.json');
  const j = JSON.parse(read(p) || '{}');
  if (a._[1] === 'off') delete j.team; else j.team = { mode: a._[1], ...(a['min-version'] && a['min-version'] !== true ? { minVersion: String(a['min-version']) } : {}) };
  writeJson(p, j);
  const sp = path.join(ROOT, '.claude', 'settings.json');
  let s = {};
  try { s = JSON.parse(read(sp) || '{}'); } catch { console.log('.claude/settings.json is not plain JSON: add a SessionStart hook by hand: node "$CLAUDE_PROJECT_DIR/.niyamsutra/scripts/niyamsutra.mjs" hook session-start'); return; }
  s.hooks ||= {}; s.hooks.SessionStart ||= [];
  const has = JSON.stringify(s.hooks.SessionStart).includes('session-start');
  if (a._[1] !== 'off' && !has) { s.hooks.SessionStart.push({ hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.niyamsutra/scripts/niyamsutra.mjs" hook session-start' }] }); write(sp, JSON.stringify(s, null, 2) + '\n'); }
  console.log(`team mode ${a._[1]}. Commit .niyamsutra/niyamsutra.config.json${a._[1] !== 'off' ? ' and .claude/settings.json' : ''}.`);
}
