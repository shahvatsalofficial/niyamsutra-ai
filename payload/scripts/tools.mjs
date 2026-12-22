// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// tools [status|list]: which AI tools does this project support, which are selected, which have their files, how far the kit can vouch for each.
// Tiers (see COMPLETE-GUIDE section 13):
//   enforced      hooks stop the action on the machine (Claude Code), plus rules/skills
//   generated     rules/skills/commands are written in the vendor's documented layout; advisory
//   experimental  the layout follows vendor documentation found by search; not opened in the real tool by us
//   rules-only    the tool has no file-based skills/agents/commands: rules + an index only
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, config, git } from './lib.mjs';
import { ALL, TOOL_LABEL, build } from './gen.mjs';
import { TIER, TIER_TEXT } from './toolcalls.mjs';

export async function run(a) {
  const cfg = config();
  const sel = new Set(cfg.tools && cfg.tools.length ? cfg.tools : ['agents']);
  const rows = ALL.map((t) => {
    const files = build({ ...cfg, tools: [t], customTools: [] }).map((e) => e[0]);
    const present = files.filter((f) => fs.existsSync(path.join(ROOT, f))).length;
    return { t, label: TOOL_LABEL[t] || t, tier: TIER[t] || 'generated', selected: sel.has(t), files: files.length, present };
  });
  const cust = (Array.isArray(cfg.customTools) ? cfg.customTools : []).map((c) => c.id);
  if (a._[0] === 'list') { for (const r of rows) console.log(r.t); return; }
  console.log(`Tools (${rows.length} built in${cust.length ? ' + ' + cust.length + ' custom' : ''}); selected: ${[...sel].join(', ')}\n`);
  console.log('id'.padEnd(12) + 'tool'.padEnd(36) + 'tier'.padEnd(14) + 'selected'.padEnd(10) + 'files');
  for (const r of rows) console.log(r.t.padEnd(12) + r.label.padEnd(36) + r.tier.padEnd(14) + (r.selected ? 'yes' : '-').padEnd(10) + (r.selected ? `${r.present}/${r.files}` + (r.present < r.files ? '  <- run gen' : '') : (r.present ? `${r.present} left over (setup --prune)` : '')));
  for (const c of cust) console.log(c.padEnd(12) + '(custom, from config)'.padEnd(36) + 'custom'.padEnd(14) + 'yes');
  console.log('\n' + Object.entries(TIER_TEXT).map(([k, v]) => `${k}: ${v}`).join('\n') + '\nChange the selection: node .niyamsutra/scripts/niyamsutra.mjs setup --tools=claude,cursor [--prune]');
}
