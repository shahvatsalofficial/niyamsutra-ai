// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// niyamsutra setup: tell the kit WHERE the project lives, WHICH IDE/AI tools you use and HOW you want documents.
// Interactive in a terminal; otherwise pass flags (an AI agent must ASK the user first, then run it with flags).
//   setup [--platform=github|gitlab|azure|bitbucket|other|none] [--plan=free|team|enterprise-cloud|enterprise-server|premium|ultimate|self-managed|...]
//         [--ci=repo|central|none] [--declare=branchProtection,secretScanning,...] [--deny=...] [--tools=cursor,claude,...] [--docs=md|md+html] [--docs-dir=docs] [--prune]
import readline from 'node:readline/promises';
import path from 'node:path';
import { ASD, ROOT, config, writeJson, die, humanOnly } from './lib.mjs';
import { ALL, toolIds, generate, prune, detectTools, TOOL_LABEL } from './gen.mjs';
import { writeHooks, removeHooks } from './adapters.mjs';
import { PLATFORMS, FACTS, probe } from './platform.mjs';

const CFG = () => path.join(ASD, 'niyamsutra.config.json');

export function showQuestions(cfg, p) {
  return `Current answers: platform=${cfg.platform?.kind || p.kind + ' (detected)'}  plan=${cfg.platform?.plan || '(not set)'}  ci=${cfg.platform?.ciLocation || '(not set)'}  tools=${(cfg.tools || []).join(',') || '(none)'}  docs=${cfg.docs?.format || 'md'}
ASK THE USER these questions (do not guess), then run niyamsutra setup with flags:
1. Where is the code hosted?  ${Object.entries(PLATFORMS).map(([k, v]) => `${k} (${v.label})`).join(' | ')}      -> --platform=<id>
2. Which plan?  github: free | team | enterprise-cloud | enterprise-server   gitlab: free | premium | ultimate | self-managed      -> --plan=<plan>
3. Where is the CI pipeline defined?  repo (workflow files in this repo) | central (organisation / enterprise templates, required workflows) | none      -> --ci=<where>
4. Which of these does the platform already enforce for this repo (say yes only if you know)?  ${Object.entries(FACTS).map(([k, v]) => `${k} = ${v}`).join(' | ')}      -> --declare=<keys that are ON>  --deny=<keys that are OFF>
5. Which IDEs / AI tools does the team use?  ${ALL.map((t) => `${t} (${TOOL_LABEL[t]})`).join(' | ')}      -> --tools=<ids>   (only these get rule files; add --prune to remove files of tools you do not use)
6. Documents: Markdown only (standard) or Markdown + HTML (uses the project's logo/colours)?      -> --docs=md | md+html   [--docs-dir=<folder>]`;
}

async function ask(rl, q, def = '') { const a = (await rl.question(`${q}${def ? ` [${def}]` : ''}: `)).trim(); return a || def; }

export async function run(a) {
  const cfg = config();
  cfg.platform ||= {};
  cfg.docs ||= {};
  const p = probe({ noCli: true });
  const flags = ['platform', 'plan', 'ci', 'declare', 'deny', 'tools', 'docs', 'docs-dir', 'prune'].some((k) => a[k] !== undefined);
  let ch = false;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  if (['platform', 'plan', 'ci', 'declare', 'deny'].some((k) => a[k] !== undefined)) humanOnly('setup answers about the platform (they change what the scan reports as done)');

  if (!flags) {
    if (!process.stdin.isTTY || a.show || a['no-prompt']) { console.log(showQuestions(cfg, p)); return; }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      console.log('NiyamSutra setup - answer a few questions (Enter keeps the value in brackets).');
      a.platform = await ask(rl, `Where is the code hosted? (${Object.keys(PLATFORMS).join('/')})`, cfg.platform.kind || p.kind);
      const plans = Object.keys(PLATFORMS[a.platform]?.plans || {});
      if (plans.length) a.plan = await ask(rl, `Plan? (${plans.join('/')})`, cfg.platform.plan || '');
      a.ci = await ask(rl, 'Where is CI defined? (repo/central/none)', cfg.platform.ciLocation || (p.facts.ci.value ? 'repo' : ''));
      console.log('Which does the platform ALREADY enforce for this repo? (comma list; Enter = none/unknown)\n  ' + Object.entries(FACTS).map(([k, v]) => `${k}: ${v}`).join('\n  '));
      a.declare = await ask(rl, 'enforced', Object.entries(cfg.platform.declared || {}).filter(([, v]) => v).map(([k]) => k).join(','));
      a.tools = await ask(rl, `IDEs / AI tools used (${ALL.join(',')})`, (cfg.tools || []).join(',') || detectTools().join(','));
      a.docs = await ask(rl, 'Documents: md or md+html?', cfg.docs.format || 'md');
      a.prune = (await ask(rl, 'Remove generated files of tools you do not use? (y/n)', 'n')).toLowerCase().startsWith('y') ? true : undefined;
    } finally { rl.close(); }
  }

  if (a.platform !== undefined) { if (!has(PLATFORMS, a.platform)) die(`--platform must be one of: ${Object.keys(PLATFORMS).join(', ')}`); cfg.platform.kind = a.platform; ch = true; }
  if (a.plan !== undefined && a.plan !== '') { const k = cfg.platform.kind || p.kind; if (has(PLATFORMS, k) && Object.keys(PLATFORMS[k].plans).length && !has(PLATFORMS[k].plans, a.plan)) die(`--plan for ${k} must be one of: ${Object.keys(PLATFORMS[k].plans).join(', ')}`); cfg.platform.plan = a.plan; ch = true; }
  if (a.ci !== undefined && a.ci !== '') { if (!['repo', 'central', 'none'].includes(a.ci)) die('--ci must be repo, central or none'); cfg.platform.ciLocation = a.ci; ch = true; }
  const list = (v) => String(v === true ? '' : v || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const [flag, val] of [['declare', true], ['deny', false]]) for (const k of list(a[flag])) { if (!has(FACTS, k)) die(`unknown fact "${k}". Valid: ${Object.keys(FACTS).join(', ')}`); (cfg.platform.declared ||= {})[k] = val; ch = true; }
  if (a.tools !== undefined) {
    const picked = toolIds(list(a.tools), (cfg.customTools || []).map((x) => x.id || x.name));
    if (picked.error) die(picked.error);
    const t = picked.ids;
    if (!t.length) die('--tools needs at least one tool (use "agents" for the shared AGENTS.md)');
    cfg.tools = t; ch = true;
    writeHooks(ROOT, t, (n) => console.log(n));
  }
  if (a.docs !== undefined) { if (!['md', 'md+html'].includes(a.docs)) die('--docs must be md or md+html'); cfg.docs.format = a.docs; ch = true; }
  if (a['docs-dir'] !== undefined) { const d = String(a['docs-dir']); if (d === 'true' || !d || path.isAbsolute(d) || d.split(/[\\/]/).includes('..') || /^\.(git|niyamsutra)([\\/]|$)/.test(d)) die('--docs-dir needs a folder inside the project, for example docs'); cfg.docs.dir = d; ch = true; }
  if (ch) writeJson(CFG(), cfg);

  const gen = generate(cfg);
  let removed = [];
  if (a.prune) { removed = prune(cfg); removed.push(...removeHooks(ROOT, cfg.tools || [])); }
  if (removed.skipped?.length) console.log(`Kept ${removed.skipped.length} file(s) you edited (not deleted): ${removed.skipped.slice(0, 5).join(', ')}`);
  const { pending } = await import('./scanners.mjs');
  const proposals = pending();
  if (proposals.length) console.log(`Checks with no command yet, proposals: ${proposals.map((x) => `${x.key}: ${x.cmd}`).join(' | ')}. To use them: scanners --write --yes`);
  const p2 = probe({ noCli: true });
  console.log(`NiyamSutra setup saved. platform: ${p2.kindLabel} / ${p2.planLabel}; CI: ${cfg.platform.ciLocation || 'not set'}; tools: ${(cfg.tools || []).join(', ')}; documents: ${cfg.docs.format || 'md'}${cfg.docs.dir ? ' in ' + cfg.docs.dir : ''}.
Rule files: ${gen.length} written/updated${removed.length ? `, ${removed.length} removed (tools you do not use)` : (cfg.tools || []).length < ALL.length && !a.prune ? '. Files of tools you do not use are left alone: add --prune to remove them' : ''}.
Next: node .niyamsutra/scripts/niyamsutra.mjs maturity   (the scan now uses these answers; add the GitHub/GitLab CLI login for live checks)`);
  if (p2.unknown.length && p2.kind !== 'none') console.log('Still unknown (the scan will show UNKNOWN, not MISSING): ' + p2.unknown.join(', '));
}
