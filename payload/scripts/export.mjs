// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// niyamsutra export [--target=cowork,kirocrew,crewai,goose,prompts|all] [--out <dir>] [--install --yes [--force]]
// Packages the kit's skills / roles / level prompts for agent PLATFORMS that do not read files from the project folder.
//   cowork    Claude Cowork / Claude Code plugin folder + .zip   (upload the zip, or --plugin-dir)
//   kirocrew  Kiro Crew skills + steering; --install copies the skills to ~/.kiro/crew/skills (or $KIROCREW_HOME)
//   crewai    config/agents.yaml + config/tasks.yaml
//   goose     recipes (YAML) + .goosehints
//   prompts   the prompt for every level item 1A..3C as md, yaml and json
// Default output: .niyamsutra/exports/<target>/. Nothing outside the project is touched unless you pass --install --yes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, ASD, config, read, write, die, humanOnly, agentShell, safeOut } from './lib.mjs';
import { load, build } from './gen.mjs';
import { LEVELS, levelMd, levelYaml } from './levels.mjs';
import { TOOL_CALLS, TOOL_ORDER, callFor } from './toolcalls.mjs';

export const TARGETS = ['cowork', 'kirocrew', 'crewai', 'goose', 'prompts'];
const GEN = '<!-- GENERATED from .niyamsutra/src by NiyamSutra. Do not edit here; run: node .niyamsutra/scripts/niyamsutra.mjs export -->';
const front = (o) => '---\n' + Object.entries(o).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n---\n';

// ---- minimal ZIP writer (stored, no dependencies; opens in Cowork upload, Explorer, unzip) ----
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files) { // files: [[name, Buffer]]
  const parts = [], central = [];
  let off = 0;
  for (const [name, buf] of files) {
    const nb = Buffer.from(name, 'utf8'), crc = crc32(buf);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8); lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(buf.length, 18); lh.writeUInt32LE(buf.length, 22); lh.writeUInt16LE(nb.length, 26);
    parts.push(lh, nb, buf);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(0, 10); ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(buf.length, 20); ch.writeUInt32LE(buf.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    central.push(ch, nb);
    off += 30 + nb.length + buf.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

const version = () => read(path.join(ASD, 'VERSION')).trim() || '0.0.0';
const skillFile = (x) => front({ name: x.name, description: x.fm.description || x.name }) + GEN + '\n' + x.body;

function files(target, cfg) {
  const { cons, agents, skills, rules } = load();
  const out = new Map(); // relative path -> text
  if (target === 'cowork') {
    out.set('.claude-plugin/plugin.json', JSON.stringify({ name: 'niyamsutra', version: version(), description: 'Agentic SDLC kit: constitution, skills, agent roles and the human-approval workflow.', author: { name: 'NiyamSutra kit' }, keywords: ['sdlc', 'governance', 'review', 'agents'] }, null, 2) + '\n');
    for (const s of skills) out.set(`skills/${s.name}/SKILL.md`, skillFile(s));
    out.set('skills/niyamsutra-rules/SKILL.md', front({ name: 'niyamsutra-rules', description: 'The NiyamSutra core rules and constitution. Load before any code or document work in a project that uses NiyamSutra.' }) + GEN + '\n' + rules + '\n' + cons.map((c) => c.body).join('\n'));
    for (const a of agents) out.set(`agents/${a.name}.md`, front({ name: a.name, description: a.fm.description || a.name }) + GEN + '\n' + a.body);
    out.set('README.md', `# NiyamSutra plugin ${version()}\n\nSkills (${skills.length}), roles (${agents.length}) and the rules, for Claude Cowork and Claude Code.\n\n- Cowork: Customize > Plugins > upload \`niyamsutra-plugin.zip\`.\n- Claude Code: \`claude --plugin-dir <this folder>\`.\n\nThe plugin carries the TEXT of the skills. The gate, reports and approvals still run from the project (\`node .niyamsutra/scripts/niyamsutra.mjs ...\`). A person approves with \`niyamsutra approve\`; agents never do.\n`);
  } else if (target === 'kirocrew') {
    for (const s of skills) out.set(`skills/${s.name}/SKILL.md`, skillFile(s));
    for (const a of agents) out.set(`skills/${a.name}/SKILL.md`, skillFile(a));
    out.set('steering/niyamsutra-core.md', front({ inclusion: 'always' }) + GEN + '\n' + rules);
    for (const c of cons) out.set(`steering/niyamsutra-const-${c.name}.md`, front({ inclusion: 'always' }) + GEN + '\n' + c.body);
    out.set('README.md', `# NiyamSutra for Kiro Crew\n\n\`skills/\` -> \`~/.kiro/crew/skills/\` (or \`$KIROCREW_HOME/skills\`); \`niyamsutra export --target=kirocrew --install --yes\` does it. \`steering/\` -> add in the Crew dashboard (Agent Capabilities > Steering). Skills refresh on the next agent call, no restart.\n`);
  } else if (target === 'crewai' || target === 'goose') {
    for (const [p, c] of build({ ...cfg, tools: [target], customTools: [] })) out.set(p, c);
  } else if (target === 'prompts') {
    for (const l of LEVELS) out.set(`level-${l.id}.md`, levelMd(l));
    out.set('level-prompts.yaml', levelYaml());
    out.set('level-prompts.json', JSON.stringify({ version: version(), levels: LEVELS }, null, 2) + '\n');
    out.set('prompt-pack.md', `# NiyamSutra prompt pack ${version()}\n\nOne prompt per level item. Replace {task} with the ticket id. Paste into any agent. How each tool calls a skill: see the table at the end.\n\n${LEVELS.map(levelMd).join('\n---\n\n')}\n## Calling a skill in each tool\n\n| Tool | Call (example: niyamsutra-workflow) |\n|---|---|\n${TOOL_ORDER.map((t) => `| ${TOOL_CALLS[t].label} | \`${callFor(t, 'niyamsutra-workflow')}\` |`).join('\n')}\n`);
  }
  return out;
}

const within = (root, p) => { const r = path.relative(root, p); return r && !r.startsWith('..') && !path.isAbsolute(r); };
const nearest = (p) => { let d = p; while (!fs.existsSync(d)) { const n = path.dirname(d); if (n === d) break; d = n; } return d; };
// a path is only ok if, after following symlinks, it is still under the real folder it should be in
const realWithin = (root, p) => { try { const a = fs.realpathSync.native(nearest(root)), b = fs.realpathSync.native(nearest(path.dirname(p))); return b === a || b.startsWith(a + path.sep); } catch { return false; } };

export async function run(a) {
  try { await main(a); } catch (e) {
    if (e && e.code && /^(ENOTDIR|EEXIST|EACCES|EPERM|ENOENT|EISDIR)$/.test(e.code)) die(`${e.code}: ${e.path || ''}. Choose another --out folder (nothing else was changed by this step).`);
    throw e;
  }
}

async function main(a) {
  const cfg = config();
  const want = a.target === undefined || a.target === true || a.target === 'all' ? TARGETS : String(a.target).split(',').map((x) => x.trim()).filter(Boolean);
  const bad = want.filter((t) => !TARGETS.includes(t));
  if (bad.length || !want.length) die(`unknown --target ${bad.join(',') || '(empty)'}. Valid: ${TARGETS.join(', ')}, all`);
  if (a.install && !want.includes('kirocrew')) die('--install is only for --target=kirocrew (it copies skills into your Kiro Crew folder). Other targets: upload or copy the folder named above.');
  if (a.install) humanOnly('export --install'); // writes OUTSIDE the project, into your home folder; checked before anything is written
  if (a.out && a.out !== true && agentShell()) safeOut(path.join(String(a.out), '_'), '--out (from an AI agent shell)');
  const outRoot = a.out && a.out !== true ? path.resolve(String(a.out)) : path.join(ASD, 'exports');
  // check every target first: one refusal must not leave a half-written export behind
  for (const t of want) {
    const dir = path.join(outRoot, t);
    if (fs.existsSync(dir) && (!fs.statSync(dir).isDirectory() || (fs.readdirSync(dir).length && !fs.existsSync(path.join(dir, '.niyamsutra-export'))))) die(`${dir} already exists and was not made by niyamsutra export. Choose another --out (nothing was written or deleted).`);
  }
  const done = [];
  for (const t of want) {
    const map = files(t, cfg);
    const dir = path.join(outRoot, t), prefix = t === 'cowork' ? 'niyamsutra-plugin/' : '';
    fs.rmSync(dir, { recursive: true, force: true }); // only a folder this command made (marker checked above)
    for (const [p, c] of map) write(path.join(dir, prefix + p), c);
    write(path.join(dir, '.niyamsutra-export'), 'made by niyamsutra export; safe to delete\n');
    let note = `${map.size} files -> ${path.relative(ROOT, dir) || dir}`;
    if (t === 'cowork') {
      fs.writeFileSync(path.join(dir, 'niyamsutra-plugin.zip'), zip([...map].map(([p, c]) => [p, Buffer.from(c, 'utf8')])));
      note += ' (+ niyamsutra-plugin.zip)';
    }
    done.push(`  ${t}: ${note}`);
  }
  console.log('NiyamSutra export:\n' + done.join('\n'));

  if (a.install) {
    const home = process.env.KIROCREW_HOME ? path.resolve(process.env.KIROCREW_HOME) : path.join(os.homedir(), '.kiro', 'crew');
    const skillsDir = path.join(home, 'skills');
    const map = [...files('kirocrew', cfg)].filter(([p]) => p.startsWith('skills/'));
    const plan = map.map(([p, c]) => {
      const dest = path.join(home, p);
      if (!within(skillsDir, dest) || !realWithin(skillsDir, dest)) die('refusing a path outside the Crew skills folder (or through a link): ' + p);
      const cur = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : null;
      const act = cur == null ? 'new' : cur === c ? 'same' : cur.includes('GENERATED from .niyamsutra/src by NiyamSutra') || a.force ? 'update' : 'skip';
      return { p, dest, c, act };
    });
    const cnt = (k) => plan.filter((x) => x.act === k).length;
    console.log(`\nKiro Crew skills folder: ${skillsDir}\n  new ${cnt('new')}, update ${cnt('update')}, unchanged ${cnt('same')}, skipped (a skill of yours with the same name; --force replaces) ${cnt('skip')}`);
    if (!a.yes) { console.log('Nothing copied. Add --yes to copy.'); return; }
    for (const x of plan) if (x.act === 'new' || x.act === 'update') write(x.dest, x.c);
    console.log(`Copied ${cnt('new') + cnt('update')} skill file(s). Crew picks them up on the next agent call.`);
  }
}
