// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Generates every tool's rule/skill/agent files from .niyamsutra/src (single source of truth).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SRC, ASD, config, read, write, parseFM, humanOnly } from './lib.mjs';

export const ALL = ['claude', 'cursor', 'kiro', 'antigravity', 'copilot', 'windsurf', 'agents', 'cline', 'roo', 'continue', 'amazonq', 'augment', 'trae', 'junie', 'zed', 'aider', 'grok', 'opencode', 'gemini', 'goose', 'kirocrew', 'crewai', 'factory'];
export const TOOL_LABEL = { claude: 'Claude Code', cursor: 'Cursor', kiro: 'Kiro', antigravity: 'Antigravity (Gemini)', copilot: 'GitHub Copilot', windsurf: 'Windsurf', agents: 'AGENTS.md (Codex, Jules, Devin, others)', cline: 'Cline', roo: 'Roo Code', continue: 'Continue', amazonq: 'Amazon Q', augment: 'Augment', trae: 'Trae', junie: 'JetBrains Junie', zed: 'Zed', aider: 'Aider', grok: 'Grok Build (xAI)', opencode: 'OpenCode', gemini: 'Gemini CLI', goose: 'Goose', kirocrew: 'Kiro Crew', crewai: 'CrewAI (YAML)', factory: 'Factory Droid' };
// names people type (and that the README prints) -> the tool id
export const ALIAS = { 'claude-code': 'claude', 'github-copilot': 'copilot', codex: 'agents', 'gemini-cli': 'gemini', 'kiro-crew': 'kirocrew', 'roo-code': 'roo', 'amazon-q': 'amazonq', 'jetbrains-junie': 'junie', 'grok-build': 'grok', 'factory-droid': 'factory' };
export const NAMES = ['Claude Code', 'Cursor', 'GitHub Copilot', 'Codex', 'Antigravity', 'Gemini CLI', 'Kiro', 'Kiro Crew', 'Windsurf', 'Cline', 'Roo Code', 'Continue', 'Amazon Q', 'Augment', 'JetBrains Junie', 'Trae', 'Zed', 'Aider', 'Grok Build', 'OpenCode', 'Goose', 'CrewAI', 'Factory Droid'];
export const slug = (name) => name.toLowerCase().replace(/\s+/g, '-');
const distance = (a, b) => { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; };
// -> { ids, error }: aliases resolved; an unknown name comes back with the closest valid one
export function toolIds(list, extra = []) {
  const ids = [], bad = [];
  for (const raw of list) { const t = slug(String(raw).trim()); const id = ALIAS[t] || t; if (ALL.includes(id) || extra.includes(id)) { if (!ids.includes(id)) ids.push(id); } else bad.push(raw); }
  const near = (w) => [...ALL, ...Object.keys(ALIAS)].sort((a, b) => distance(w, a) - distance(w, b))[0];
  return { ids, error: bad.length ? `unknown tool(s): ${bad.map((w) => `${w} (did you mean ${near(slug(w))}?)`).join(', ')}. Valid: ${ALL.join(', ')}; also: ${Object.keys(ALIAS).join(', ')}` : '' };
}
const BEGIN = '<!-- NIYAMSUTRA:BEGIN generated from .niyamsutra/src - edit there, then run: node .niyamsutra/scripts/niyamsutra.mjs gen -->';
const END = '<!-- NIYAMSUTRA:END -->';
const GEN = '<!-- GENERATED from .niyamsutra/src by NiyamSutra. Do not edit here; edit the source and run: node .niyamsutra/scripts/niyamsutra.mjs gen -->';

const norm = (s) => (s == null ? s : s.replace(/\r\n/g, '\n')); // Windows autocrlf must not count as drift
const merge = (existing, block) => {
  const b = `${BEGIN}\n${block}\n${END}`;
  if (!existing) return b + '\n';
  const re = /<!-- NIYAMSUTRA:BEGIN[\s\S]*?<!-- NIYAMSUTRA:END -->/;
  return re.test(existing) ? existing.replace(re, () => b) : existing.replace(/\s*$/, '\n\n') + b + '\n';
};
const yv = (v) => { const t = String(v); if (/^'.*'$|^".*"$/.test(t)) return t; return /[:#\n\r]|^[\[\]{}>|*&!%@`'",?-]|^\s|\s$/.test(t) ? JSON.stringify(t) : t; };
const front = (o) => '---\n' + Object.entries(o).map(([k, v]) => `${k}: ${yv(v)}`).join('\n') + '\n---\n';
const toml = (o) => Object.entries(o).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join('\n') + '\n'; // JSON strings are valid TOML basic strings
const snake = (n) => n.replace(/-/g, '_');
const ykey = (n) => (/^[a-z][a-z0-9_]*$/.test(snake(n)) && !/^(y|n|yes|no|on|off|true|false|null)$/.test(snake(n)) ? snake(n) : JSON.stringify(snake(n)));
// which role (agent) performs which skill, for CrewAI tasks and other task-to-agent tools
const TASK_ROLE = { 'niyamsutra-testgen': 'niyamsutra-qa', 'niyamsutra-review': 'niyamsutra-reviewer', 'niyamsutra-review-disposition': 'niyamsutra-reviewer', 'niyamsutra-pr-ready': 'niyamsutra-reviewer', 'niyamsutra-docgen': 'niyamsutra-documentation', 'niyamsutra-release-notes': 'niyamsutra-documentation', 'niyamsutra-steering': 'niyamsutra-documentation', 'niyamsutra-setup': 'niyamsutra-documentation', 'niyamsutra-constitution': 'niyamsutra-architect', 'niyamsutra-estimate': 'niyamsutra-architect', 'niyamsutra-iac': 'niyamsutra-architect', 'niyamsutra-integration': 'niyamsutra-architect', 'niyamsutra-work-artifact': 'niyamsutra-business-analyst', 'niyamsutra-hitl': 'niyamsutra-business-analyst' };
const DENY_ROOTS = /^(\.git|\.githooks|\.github|\.niyamsutra|node_modules)$/i; // never a place for a custom tool
const DENY_FILES = /^(\.gitignore|\.gitattributes|\.gitmodules|package(-lock)?\.json|makefile|dockerfile|codeowners|\.env.*)$/i;
const SAFE_CUSTOM_PATH = (p) => {
  if (typeof p !== 'string' || !p || p.length > 200 || /[\u0000-\u001f:~*?"<>|]/.test(p)) return false;
  const segs = p.replace(/\\/g, '/').split('/');
  if (p.startsWith('/') || p.startsWith('\\') || segs.some((x) => x === '' || x === '.' || x === '..' || /[. ]$/.test(x))) return false; // ./x, a//b, trailing dot/space (Windows)
  if (DENY_ROOTS.test(segs[0]) || DENY_FILES.test(segs[segs.length - 1])) return false;
  if (/^\.claude$/i.test(segs[0]) && /^settings/i.test(segs[1] || '')) return false; // the push-guard hook file
  return true;
};
export const CUSTOM_FORMATS = ['md', 'plain', 'mdc', 'toml', 'yaml', 'json'];
// customTools: [{id, label, rules?:{path}, skills?:{path,format}, agents?:{path,format}, commands?:{path,format}}] - lets ANY agentic tool be supported from config alone.
export function validateCustom(list) {
  const errs = [];
  if (list == null) return errs;
  if (!Array.isArray(list)) return ['customTools must be a list'];
  const ids = new Set();
  list.forEach((c, i) => {
    const w = `customTools[${i}]`;
    if (!c || typeof c !== 'object') return errs.push(w + ': must be an object');
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(c.id || '')) errs.push(w + ': id must be 2-31 chars of a-z 0-9 - (starting with a letter)');
    else if (ALL.includes(c.id) || ids.has(c.id)) errs.push(w + `: id "${c.id}" is already used`); else ids.add(c.id);
    if (!c.rules && !c.skills && !c.agents && !c.commands) errs.push(w + ': give at least one of rules, skills, agents, commands');
    for (const k of ['rules', 'skills', 'agents', 'commands']) {
      if (c[k] == null) continue;
      const e = c[k];
      if (typeof e !== 'object' || !SAFE_CUSTOM_PATH(e.path)) { errs.push(`${w}.${k}.path: a relative path inside the project (no .., no absolute path, not .git / .githooks / workflows / kit scripts)`); continue; }
      if (k !== 'rules' && !e.path.includes('{name}')) errs.push(`${w}.${k}.path must contain {name}`);
      if (k !== 'rules' && e.format != null && !CUSTOM_FORMATS.includes(e.format)) errs.push(`${w}.${k}.format must be one of ${CUSTOM_FORMATS.join(', ')}`);
    }
  });
  return errs;
}
// a small install keeps only its own constitution; the rest comes from the engine
const dirOf = (d) => (fs.existsSync(path.join(ASD, 'src', d)) ? path.join(ASD, 'src', d) : path.join(SRC, d));
const ls = (d) => (fs.existsSync(dirOf(d)) ? fs.readdirSync(dirOf(d)).sort() : []);

// --light / skillSet "core": only these go into the AI tools' folders (all stay readable in .niyamsutra/src/skills).
export const SMALL_SKILLS = ['workflow', 'spec', 'testgen', 'verify', 'review'].map((n) => 'niyamsutra-' + n); // init --small
export const CORE_SKILLS = ['workflow', 'spec', 'testgen', 'debug', 'verify', 'review', 'review-disposition', 'pr-ready'].map((n) => 'niyamsutra-' + n);

export function load() {
  const cons = ls('constitution').filter((f) => f.endsWith('.md')).map((f) => ({ file: f, name: f.replace(/\.md$/, ''), ...parseFM(read(path.join(dirOf('constitution'), f))) }));
  const agents = ls('agents').filter((f) => f.endsWith('.md')).map((f) => ({ name: f.replace(/\.md$/, ''), ...parseFM(read(path.join(SRC, 'agents', f))) }));
  const skills = ls('skills').filter((d) => fs.existsSync(path.join(SRC, 'skills', d, 'SKILL.md'))).map((d) => ({ name: d, ...parseFM(read(path.join(SRC, 'skills', d, 'SKILL.md'))) }));
  const clash = skills.filter((x) => agents.some((r) => r.name === x.name)).map((x) => x.name);
  if (clash.length) throw new Error('a skill and a role may not share a name (their generated files would overwrite each other): ' + clash.join(', '));
  return { cons, agents, skills, rules: read(path.join(SRC, 'core-rules.md')) };
}

export function build(cfg = config()) {
  const { cons, agents: everyRole, skills: library, rules } = load();
  const small = cfg.skillSet === 'small'; // init --small: five skills, no role agents, one Cursor copy of each skill
  const agents = small ? [] : everyRole;
  const only = { core: CORE_SKILLS, small: SMALL_SKILLS }[cfg.skillSet];
  const skills = only ? library.filter((s) => only.includes(s.name)) : library;
  const tools = cfg.tools && cfg.tools.length ? cfg.tools : ['agents']; // only the tools the team uses; never all 16 by default
  const has = (t) => tools.includes(t);
  const out = [];
  const seen = new Set(), seenM = new Set();
  const key = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  const own = (p, s) => { if (!seen.has(key(p)) && !seenM.has(key(p))) { seen.add(key(p)); out.push([p.replace(/\\/g, '/').replace(/^\.\//, ''), s, 'own']); } }; // two tools may share a path (.agents/skills): one entry
  const mrg = (p, s) => { if (!seenM.has(key(p)) && !seen.has(key(p))) { seenM.add(key(p)); out.push([p.replace(/\\/g, '/').replace(/^\.\//, ''), s, 'merge']); } };
  const d = (x) => x.fm.description || x.name;

  const more = skills.length < library.length ? cfg.skillSet === 'small' ? `\n\n${library.length - skills.length} more skills: switch all on with \`niyamsutra config set skillSet all\` then \`niyamsutra gen\`.` : `\n\n${library.length - skills.length} more skills: read \`.niyamsutra/src/skills/<name>/SKILL.md\` when a task needs one, or switch all on with \`niyamsutra config set skillSet all\` then \`niyamsutra gen\`.` : '';
  const list = skills.map((s) => `- \`${s.name}\` - ${d(s)}`).join('\n') + more;
  const roles = agents.map((a) => `- \`${a.name}\` - ${d(a)}`).join('\n');
  const cli = '## NiyamSutra commands\n`niyamsutra <cmd>` means `node .niyamsutra/scripts/niyamsutra.mjs <cmd>` (wrappers: `.niyamsutra\\niyamsutra.cmd` on Windows, `.niyamsutra/niyamsutra.sh` elsewhere). Commands: gen, gate, artifact, review, approve, quality, report, docs, maturity, merge, feedback, version, doctor, protect. Run `gate` before every push. Human-only (never run by an agent): approve, review reject|defer, maturity mark.';
  const files = cons.map((c) => `.niyamsutra/src/constitution/${c.file}`);
  const withImports = (p) => `# NiyamSutra - Agentic SDLC rules\n\n${rules}\n## Constitution (always follow)\n${files.map((f) => `@${p}${f}`).join('\n')}\n\n## Skills (prompt library)\n${list}\n\n${roles ? `## Agent roles\n${roles}\n\n` : ''}${cli}\n`;
  const pointers = `# NiyamSutra - Agentic SDLC rules\n\n${rules}\n## Read before you write code\n${files.map((f) => `- \`${f}\``).join('\n')}\n\n${small ? 'Skills are in your AI tool\'s skill folder.' : 'Skills live in \`.niyamsutra/src/skills/<name>/SKILL.md\`; roles in \`.niyamsutra/src/agents/\`; templates in \`.niyamsutra/src/templates/\`.'}\n\n## Skills (prompt library)\n${list}\n\n## Agent roles\n${roles}\n\n${cli}\n`;

  const skillDirs = (dir) => { for (const s of skills) own(`${dir}/${s.name}/SKILL.md`, front({ name: s.name, description: d(s) }) + GEN + '\n' + s.body); };
  const cmdFiles = (dir, fm = (x) => front({ description: d(x) })) => { for (const x of [...skills, ...agents]) own(`${dir}/${x.name}.md`, fm(x) + GEN + '\n' + x.body); }; // skills AND roles as slash commands
  if (has('claude')) {
    mrg('CLAUDE.md', withImports(''));
    for (const s of skills) own(`.claude/skills/${s.name}/SKILL.md`, front({ name: s.name, description: d(s), ...(String(s.fm.manual) === 'true' ? { 'disable-model-invocation': 'true' } : {}) }) + GEN + '\n' + s.body);
    for (const a of agents) own(`.claude/agents/${a.name}.md`, front({ name: a.name, description: d(a), ...(a.fm.tools ? { tools: a.fm.tools } : {}) }) + GEN + '\n' + a.body);
  }
  if (has('cursor')) {
    for (const c of cons) own(`.cursor/rules/niyamsutra-const-${c.name}.mdc`, front({ description: d(c), globs: '', alwaysApply: 'true' }) + GEN + '\n' + c.body);
    own('.cursor/rules/niyamsutra-core.mdc', front({ description: 'NiyamSutra core rules', globs: '', alwaysApply: 'true' }) + GEN + '\n' + rules);
    for (const s of small ? [] : skills) {
      own(`.cursor/rules/${s.name}.mdc`, front({ description: d(s), globs: '', alwaysApply: 'false' }) + GEN + '\n' + s.body);
      own(`.cursor/commands/${s.name}.md`, GEN + '\n' + s.body);
    }
    for (const a of agents) {
      own(`.cursor/rules/${a.name}.mdc`, front({ description: d(a), globs: '', alwaysApply: 'false' }) + GEN + '\n' + a.body);
      own(`.cursor/agents/${a.name}.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body); // subagent
    }
    skillDirs('.cursor/skills');
  }
  if (has('kiro')) {
    for (const c of cons) own(`.kiro/steering/niyamsutra-const-${c.name}.md`, front({ inclusion: 'always' }) + GEN + '\n' + c.body);
    own('.kiro/steering/niyamsutra-core.md', front({ inclusion: 'always' }) + GEN + '\n' + rules);
    for (const s of skills) own(`.kiro/steering/${s.name}.md`, front({ inclusion: 'manual' }) + GEN + `\n# ${s.name}\n${d(s)}\n\n` + s.body);
    for (const a of agents) {
      own(`.kiro/steering/${a.name}.md`, front({ inclusion: 'manual' }) + GEN + `\n# ${a.name}\n${d(a)}\n\n` + a.body);
      own(`.kiro/agents/${a.name}.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body); // custom agent
    }
    skillDirs('.kiro/skills');
  }
  if (has('antigravity')) {
    mrg('GEMINI.md', withImports('./'));
    for (const c of cons) own(`.agents/rules/niyamsutra-const-${c.name}.md`, GEN + '\n' + c.body);
    own('.agents/rules/niyamsutra-core.md', GEN + '\n' + rules);
    for (const s of skills) {
      own(`.agents/skills/${s.name}/SKILL.md`, front({ name: s.name, description: d(s) }) + GEN + '\n' + s.body);
      own(`.agents/workflows/${s.name}.md`, front({ description: d(s) }) + GEN + '\n' + s.body);
    }
    for (const a of agents) own(`.agents/skills/${a.name}/SKILL.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body);
  }
  if (has('copilot')) {
    mrg('.github/copilot-instructions.md', pointers);
    for (const s of skills) own(`.github/prompts/${s.name}.prompt.md`, front({ mode: 'agent', description: d(s) }) + GEN + '\n' + s.body);
    for (const a of agents) own(`.github/agents/${a.name}.agent.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body); // custom agent
    skillDirs('.github/skills');
  }
  if (has('windsurf')) {
    for (const c of cons) own(`.windsurf/rules/niyamsutra-const-${c.name}.md`, front({ trigger: 'always_on', description: d(c) }) + GEN + '\n' + c.body);
    own('.windsurf/rules/niyamsutra-core.md', front({ trigger: 'always_on', description: 'NiyamSutra core rules' }) + GEN + '\n' + rules);
    own('.windsurf/rules/niyamsutra-skills-index.md', front({ trigger: 'always_on', description: 'NiyamSutra skills and roles index' }) + GEN + '\n' + pointers);
    cmdFiles('.windsurf/workflows', (x) => front({ description: d(x) })); // /name workflows (skills and roles)
    skillDirs('.windsurf/skills');
  }
  if (has('agents')) { // Codex, Junie, Cursor also read .agents/skills
    mrg('AGENTS.md', pointers);
    skillDirs('.agents/skills');
    for (const a of agents) own(`.agents/skills/${a.name}/SKILL.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body);
  } // Codex, Jules, Cursor, Copilot agent, Devin, Zed, etc.

  // Other IDEs/tools: always-on constitution + a pointer index to skills/roles (keeps their context small).
  const index = `# NiyamSutra skills and agent roles\nBefore doing a task, read the matching file and follow it.\n\n## Skills\n${skills.map((s) => `- \`${s.name}\` - ${d(s)} -> \`.niyamsutra/src/skills/${s.name}/SKILL.md\``).join('\n')}\n\n${agents.length ? `## Agent roles\n${agents.map((a) => `- \`${a.name}\` - ${d(a)} -> \`.niyamsutra/src/agents/${a.name}.md\``).join('\n')}` : ''}\n\n${cli}\n`;
  const inline = `# NiyamSutra - Agentic SDLC rules\n\n${rules}\n${cons.map((c) => c.body).join('\n')}\n${index}`;
  const dirTool = (dir, fm = '') => {
    for (const c of cons) own(`${dir}/niyamsutra-const-${c.name}.md`, fm + GEN + '\n' + c.body);
    own(`${dir}/niyamsutra-core.md`, fm + GEN + '\n' + rules);
    own(`${dir}/niyamsutra-skills-index.md`, fm + GEN + '\n' + index);
  };
  if (has('cline')) { dirTool('.clinerules'); cmdFiles('.clinerules/workflows', () => ''); } // workflows, run as /name.md
  if (has('roo')) { dirTool('.roo/rules'); cmdFiles('.roo/commands'); }
  if (has('continue')) { // invokable prompts (/name), not always on
    dirTool('.continue/rules');
    cmdFiles('.continue/rules', (x) => front({ name: x.name, description: d(x), alwaysApply: 'false', invokable: 'true' }));
  }
  if (has('amazonq')) { // Q CLI custom agents (roles)
    dirTool('.amazonq/rules');
    for (const a of agents) own(`.amazonq/cli-agents/${a.name}.json`, JSON.stringify({ name: a.name, description: d(a), prompt: a.body.trim(), tools: ['fs_read', 'fs_write', 'execute_bash'], resources: ['file://.niyamsutra/src/constitution/*.md'] }, null, 2) + '\n');
  }
  if (has('augment')) { dirTool('.augment/rules', '---\ntype: always_apply\n---\n'); cmdFiles('.augment/commands'); skillDirs('.augment/skills'); }
  if (has('trae')) dirTool('.trae/rules');
  if (has('junie')) { mrg('.junie/guidelines.md', inline); cmdFiles('.junie/commands'); skillDirs('.junie/skills'); }
  if (has('zed')) mrg('.rules', inline);
  if (has('aider')) mrg('CONVENTIONS.md', inline); // aider --read CONVENTIONS.md (installer adds .aider.conf.yml if missing)
  // Agentic platforms (1.5.0). Paths follow each vendor's published layout; see COMPLETE-GUIDE section 13.
  if (has('grok')) { // Grok Build (xAI): reads AGENTS.md and .grok/skills (and CLAUDE.md / .claude if present)
    mrg('AGENTS.md', pointers);
    skillDirs('.grok/skills');
    for (const a of agents) own(`.grok/skills/${a.name}/SKILL.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body);
  }
  if (has('opencode')) { // OpenCode: AGENTS.md, .opencode/agents (subagents), .opencode/commands
    mrg('AGENTS.md', pointers);
    for (const a of agents) own(`.opencode/agents/${a.name}.md`, front({ description: d(a), mode: 'subagent' }) + GEN + '\n' + a.body);
    for (const x of skills) own(`.opencode/commands/${x.name}.md`, front({ description: d(x) }) + GEN + '\n' + x.body);
  }
  if (has('factory')) { // Factory Droid: AGENTS.md, .factory/droids (custom droids), .factory/commands
    mrg('AGENTS.md', pointers);
    for (const a of agents) own(`.factory/droids/${a.name}.md`, front({ name: a.name, description: d(a), model: 'inherit' }) + GEN + '\n' + a.body);
    for (const x of skills) own(`.factory/commands/${x.name}.md`, front({ description: d(x) }) + GEN + '\n' + x.body);
  }
  if (has('gemini')) { // Gemini CLI: GEMINI.md + .gemini/commands/<name>.toml (/name)
    mrg('GEMINI.md', withImports('./'));
    for (const x of [...skills, ...agents]) own(`.gemini/commands/${x.name}.toml`, '# GENERATED from .niyamsutra/src by NiyamSutra. Do not edit here; run: node .niyamsutra/scripts/niyamsutra.mjs gen\n' + toml({ description: d(x), prompt: x.body.trim() + '\n\nTask: {{args}}' }));
  }
  if (has('goose')) { // Goose: .goosehints (rules) + recipes (YAML)
    mrg('.goosehints', inline);
    for (const x of [...skills, ...agents]) own(`.goose/recipes/${x.name}.yaml`, ['# GENERATED from .niyamsutra/src by NiyamSutra. Do not edit here; run: node .niyamsutra/scripts/niyamsutra.mjs gen', 'version: "1.0.0"', `title: ${JSON.stringify(x.name)}`, `description: ${JSON.stringify(d(x))}`, `instructions: ${JSON.stringify(x.body.trim())}`, 'prompt: "Do this now: {{ task }}"', 'parameters:', '  - key: task', '    input_type: string', '    requirement: required', '    description: "The ticket id or a short description of the work"', ''].join('\n'));
  }
  if (has('kirocrew')) { // Kiro Crew: Kiro layout in the project (AGENTS.md, steering, skills, agents) + `niyamsutra export --target=kirocrew --install` for ~/.kiro/crew/skills
    mrg('AGENTS.md', pointers);
    for (const c of cons) own(`.kiro/steering/niyamsutra-const-${c.name}.md`, front({ inclusion: 'always' }) + GEN + '\n' + c.body);
    own('.kiro/steering/niyamsutra-core.md', front({ inclusion: 'always' }) + GEN + '\n' + rules);
    for (const s of skills) own(`.kiro/steering/${s.name}.md`, front({ inclusion: 'manual' }) + GEN + `\n# ${s.name}\n${d(s)}\n\n` + s.body);
    for (const a of agents) { own(`.kiro/steering/${a.name}.md`, front({ inclusion: 'manual' }) + GEN + `\n# ${a.name}\n${d(a)}\n\n` + a.body); own(`.kiro/agents/${a.name}.md`, front({ name: a.name, description: d(a) }) + GEN + '\n' + a.body); }
    skillDirs('.kiro/skills');
  }
  if (has('crewai')) { // CrewAI: config/agents.yaml + config/tasks.yaml (copy into src/<package>/config)
    const y = JSON.stringify;
    own('niyamsutra-crew/config/agents.yaml', '# GENERATED from .niyamsutra/src by NiyamSutra. Do not edit here; run: node .niyamsutra/scripts/niyamsutra.mjs gen\n' + agents.map((a) => `${ykey(a.name)}:\n  role: ${y(a.name.replace(/^niyamsutra-/, '').replace(/-/g, ' '))}\n  goal: ${y(d(a))}\n  backstory: ${y('Follow .niyamsutra/src/agents/' + a.name + '.md and the rules in .niyamsutra/src/constitution. ' + d(a))}\n`).join('\n'));
    own('niyamsutra-crew/config/tasks.yaml', '# GENERATED from .niyamsutra/src by NiyamSutra. Do not edit here; run: node .niyamsutra/scripts/niyamsutra.mjs gen\n' + skills.map((x) => `${ykey(x.name)}:\n  description: ${y(d(x) + ' Follow .niyamsutra/src/skills/' + x.name + '/SKILL.md. Task: {task}')}\n  expected_output: ${y('The result described in the skill, with the evidence the NiyamSutra gate needs.')}\n  agent: ${snake(TASK_ROLE[x.name] || 'niyamsutra-developer')}\n`).join('\n'));
    own('niyamsutra-crew/README.md', GEN + '\n# NiyamSutra for CrewAI\n\nCopy `config/agents.yaml` and `config/tasks.yaml` into `src/<your_package>/config/` (or point `agents_config` / `tasks_config` at them). Pass `{task}` in `crew.kickoff(inputs={"task": "ABC-123"})`. Give the agents a file-read tool so they can open the `.niyamsutra/src/...` files named in each task. A person approves with `niyamsutra approve`; agents never do.\n');
  }
  for (const c of (Array.isArray(cfg.customTools) ? cfg.customTools : [])) { // any other agentic tool, defined in niyamsutra.config.json (customTools)
    if (validateCustom([c]).length) continue; // reported by doctor/setup
    if (c.rules) mrg(c.rules.path.replace(/\\/g, '/'), inline);
    const fm = (fmt, x) => (fmt === 'toml' ? null : fmt === 'plain' ? '' : fmt === 'yaml' || fmt === 'json' ? null : fmt === 'mdc' ? front({ description: d(x), globs: '', alwaysApply: 'false' }) : front({ name: x.name, description: d(x) }));
    const render = (fmt, x) => (fmt === 'toml' ? '# GENERATED from .niyamsutra/src by NiyamSutra\n' + toml({ description: d(x), prompt: x.body.trim() })
      : fmt === 'yaml' ? ['# GENERATED from .niyamsutra/src by NiyamSutra', `name: ${JSON.stringify(x.name)}`, `description: ${JSON.stringify(d(x))}`, `instructions: ${JSON.stringify(x.body.trim())}`, ''].join('\n')
      : fmt === 'json' ? JSON.stringify({ name: x.name, description: d(x), instructions: x.body.trim() }, null, 2) + '\n'
      : fm(fmt, x) + GEN + '\n' + x.body);
    const put = (k, items) => { const e = c[k]; if (e) for (const x of items) own(e.path.replace(/\\/g, '/').split('{name}').join(x.name), render(e.format || 'md', x)); };
    put('skills', skills); put('agents', agents); put('commands', [...skills, ...agents]);
  }
  return out;
}

// Which AI tools does this repo already use? (folders/files they leave behind + VS Code extension hints)
export function detectTools(root = ROOT) {
  const has = (p) => fs.existsSync(path.join(root, p));
  let ext = '';
  try { ext = fs.readFileSync(path.join(root, '.vscode/extensions.json'), 'utf8').toLowerCase(); } catch { /* none */ }
  const t = [];
  if (has('.claude') || has('CLAUDE.md')) t.push('claude');
  if (has('.cursor') || has('.cursorrules')) t.push('cursor');
  if (has('.kiro')) t.push('kiro');
  if (has('.agents/workflows') || has('.agents/rules') || has('GEMINI.md')) t.push('antigravity');
  if (has('.github/copilot-instructions.md') || /github\.copilot/.test(ext)) t.push('copilot');
  if (has('.windsurf') || has('.windsurfrules')) t.push('windsurf');
  if (has('.clinerules') || /saoudrizwan\.claude-dev/.test(ext)) t.push('cline');
  if (has('.roo') || has('.roorules') || /rooveterinaryinc/.test(ext)) t.push('roo');
  if (has('.continue') || /continue\.continue/.test(ext)) t.push('continue');
  if (has('.amazonq')) t.push('amazonq');
  if (has('.augment')) t.push('augment');
  if (has('.trae')) t.push('trae');
  if (has('.junie')) t.push('junie');
  if (has('.rules') || has('.zed')) t.push('zed');
  if (has('.aider.conf.yml') || has('CONVENTIONS.md')) t.push('aider');
  if (has('.factory')) t.push('factory');
  if (has('.grok')) t.push('grok');
  if (has('.opencode') || has('opencode.json') || has('opencode.jsonc')) t.push('opencode');
  if (has('.gemini')) t.push('gemini');
  if (has('.goose') || has('.goosehints')) t.push('goose');
  if (has('niyamsutra-crew') || (has('config/agents.yaml') && has('config/tasks.yaml')) || /crewai/i.test(['requirements.txt', 'pyproject.toml'].map((f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } }).join('\n'))) t.push('crewai');
  if (has('AGENTS.md') && !t.includes('agents')) t.push('agents');
  return t;
}

// Remove ONLY files this kit generated for tools that are not selected: own files must carry our banner; shared files lose just our marker block.
const rmEmpty = (abs) => { // remove folders our files left empty, never above the project root
  for (let d = path.dirname(abs); d.startsWith(ROOT + path.sep); d = path.dirname(d)) { try { if (fs.readdirSync(d).length) break; fs.rmdirSync(d); } catch { break; } }
};
export function prune(cfg = config()) {
  const keep = new Set(build(cfg).map((e) => e[0]));
  const others = ALL.filter((t) => !(cfg.tools || []).includes(t));
  const removed = [];
  removed.skipped = [];
  for (const [p, content, mode] of build({ ...cfg, tools: others })) {
    if (keep.has(p)) continue;
    const abs = path.join(ROOT, p);
    const txt = read(abs, null);
    if (txt == null) continue;
    if (mode === 'own') { if (norm(txt) === norm(content)) { fs.rmSync(abs); rmEmpty(abs); removed.push(p); } else removed.skipped.push(p); } // an edited file is yours: never deleted
    else {
      const left = txt.replace(/\s*<!-- NIYAMSUTRA:BEGIN[\s\S]*?<!-- NIYAMSUTRA:END -->\s*/, '\n').trim();
      if (left === txt.trim()) continue;
      if (left) write(abs, left + '\n'); else { fs.rmSync(abs); rmEmpty(abs); }
      removed.push(p);
    }
  }
  return removed;
}

let ROOT_REAL = null; const dirOk = new Map(); // realpath is slow on Windows: once for the root, once per folder
const insideRoot = (abs) => { try { if (!ROOT_REAL) ROOT_REAL = fs.realpathSync.native(ROOT); const d0 = path.dirname(abs); if (dirOk.has(d0)) return dirOk.get(d0); let d = d0; while (!fs.existsSync(d)) d = path.dirname(d); const r = fs.realpathSync.native(d); const ok = r === ROOT_REAL || r.startsWith(ROOT_REAL + path.sep); dirOk.set(d0, ok); return ok; } catch { return false; } };
function target(entry) {
  const [p, content, mode] = entry;
  const abs = path.join(ROOT, p);
  return { abs, p, text: norm(mode === 'merge' ? merge(norm(read(abs, '')), content.trimEnd()) : content) };
}

export function drift(cfg = config()) {
  dirOk.clear();
  return build(cfg).map(target).filter((t) => insideRoot(t.abs)).filter((t) => norm(read(t.abs, null)) !== t.text).map((t) => t.p);
}

// Writes what changed and returns those paths. dry=true: return every generated path, write nothing.
export function generate(cfg = config(), dry = false) {
  dirOk.clear();
  const out = [];
  for (const t of build(cfg).map(target)) {
    if (!insideRoot(t.abs)) { console.error('NiyamSutra gen: skipped (resolves outside the project): ' + t.p); continue; }
    if (dry) out.push(t.p);
    else if (norm(read(t.abs, null)) !== t.text) { write(t.abs, t.text); out.push(t.p); }
  }
  return out;
}

// gen --budget: skills must stay small. Description <= 260 chars (it is loaded into every chat); body and the whole catalog may only SHRINK
// against .niyamsutra/budget.json (a ratchet). --update lowers the ceilings (human); raising one is a visible edit of that file in a PR.
export function budget(a = {}) {
  const { agents, skills } = load();
  const items = [...skills.map((x) => ({ name: x.name, kind: 'skill', desc: x.fm.description || '', body: Buffer.byteLength(x.body) })), ...agents.map((x) => ({ name: x.name, kind: 'role', desc: x.fm.description || '', body: Buffer.byteLength(x.body) }))];
  const catalog = Math.ceil(items.reduce((n, x) => n + x.desc.length, 0) / 4);
  const f = path.join(ASD, 'budget.json');
  const cur = (() => { try { return JSON.parse(read(f)); } catch { return fs.existsSync(f) ? 'corrupt' : null; } })();
  const next = { maxDescription: 260, catalogTokens: catalog, bodyBytes: Object.fromEntries(items.map((x) => [x.name, x.body])) };
  const problems = [];
  for (const x of items) if (x.desc.length > 260) problems.push(`${x.name}: description is ${x.desc.length} chars (limit 260)`);
  if (cur === 'corrupt') return { problems: ['.niyamsutra/budget.json is not valid JSON: restore it from git (the ceilings are not reset silently)', ...problems], catalog, items: items.length };
  if (!cur) { if (!a.dry) write(f, JSON.stringify(next, null, 2) + '\n'); return { problems, created: !a.dry, catalog, items: items.length }; }
  for (const x of items) { const c = cur.bodyBytes?.[x.name]; if (c === undefined) problems.push(`${x.name}: no budget yet (run: gen --budget --update)`); else if (x.body > c) problems.push(`${x.name}: ${x.body} bytes is over its ceiling ${c}`); }
  if (catalog > cur.catalogTokens) problems.push(`skill catalog is ~${catalog} tokens, over the ceiling ${cur.catalogTokens}`);
  if (a.update) {
    humanOnly('gen --budget --update');
    const lowered = { maxDescription: 260, catalogTokens: Math.min(cur.catalogTokens, catalog), bodyBytes: Object.fromEntries(items.map((x) => [x.name, cur.bodyBytes?.[x.name] === undefined ? x.body : Math.min(cur.bodyBytes[x.name], x.body)])) };
    write(f, JSON.stringify(lowered, null, 2) + '\n');
    return { problems: problems.filter((p) => !/no budget yet/.test(p)), updated: true, catalog, items: items.length };
  }
  return { problems, catalog, items: items.length };
}

export async function run(a) {
  if (a.budget) { const r = budget(a); console.log(r.created && !r.problems.length ? `budget created: ${r.items} skills/roles, catalog ~${r.catalog} tokens. Ceilings may only shrink from here.` : r.problems.length ? 'BUDGET exceeded:\n  ' + r.problems.join('\n  ') : `budget ok: ${r.items} skills/roles, catalog ~${r.catalog} tokens${r.updated ? ' (ceilings lowered)' : ''}`); process.exitCode = r.problems.length ? 1 : 0; return; }
  const cfg = config();
  if (a.check) {
    const long = budget({ dry: true }).problems.filter((p) => /description is/.test(p));
    if (long.length) { console.log('SKILL TOO LONG:\n  ' + long.join('\n  ')); process.exitCode = 1; }
    const d = drift(cfg);
    console.log(d.length ? `DRIFT in ${d.length} file(s):\n  ` + d.join('\n  ') + '\nFix: node .niyamsutra/scripts/niyamsutra.mjs gen' : 'NiyamSutra generated files are in sync.');
    process.exitCode = d.length ? 1 : 0;
    return;
  }
  console.log(`NiyamSutra gen: ${generate(cfg).length} file(s) written for [${((cfg.tools && cfg.tools.length) ? cfg.tools : ['agents']).join(', ')}].`);
}
