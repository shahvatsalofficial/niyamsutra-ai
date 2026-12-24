// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Writes the Claude Code plugin and marketplace files (also read by `npx skills add`) from the skill library.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE_SKILLS } from '../payload/scripts/gen.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(KIT, ...p);
const version = fs.readFileSync(at('payload/VERSION'), 'utf8').trim();
const description = 'Core NiyamSutra skills and six agent roles. For the quality gate, human approval and git hooks, also run: npx niyamsutra init --light';
const json = (p, o) => fs.writeFileSync(at(p), JSON.stringify(o, null, 2) + '\n');

fs.mkdirSync(at('.claude-plugin'), { recursive: true });
json('.claude-plugin/plugin.json', {
  name: 'niyamsutra', version, description,
  author: { name: 'Vatsal Shah', url: 'https://shahvatsal.com' },
  homepage: 'https://shahvatsalofficial.github.io/niyamsutra-ai/',
  repository: 'https://github.com/shahvatsalofficial/niyamsutra-ai',
  license: 'Apache-2.0',
  skills: CORE_SKILLS.map((n) => './payload/src/skills/' + n),
});
json('.claude-plugin/marketplace.json', { name: 'niyamsutra', owner: { name: 'Vatsal Shah' }, description, plugins: [{ name: 'niyamsutra', source: './', description }] });

// Claude Code loads plugin roles from the root agents/ folder.
fs.rmSync(at('agents'), { recursive: true, force: true });
fs.mkdirSync(at('agents'));
for (const f of fs.readdirSync(at('payload/src/agents'))) fs.copyFileSync(at('payload/src/agents', f), at('agents', f));
console.log('plugin files written');
