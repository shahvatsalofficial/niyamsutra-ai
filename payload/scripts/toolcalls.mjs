// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// ONE source for "how do I call an NiyamSutra skill / role in tool X". Used by the maturity report, the installer output,
// the Getting Started page, the user guide and the complete guide (tools/build-tool-docs.mjs), so they cannot disagree.
// {S} = skill or role name, for example niyamsutra-docgen.
const READ = 'Read and follow .niyamsutra/src/skills/{S}/SKILL.md';
export const TOOL_CALLS = {
  claude: { label: 'Claude Code', files: 'CLAUDE.md, .claude/skills, .claude/agents', call: '/{S}', role: '"Use the {S} agent"', tip: 'Open the project folder in Claude Code, type / and pick the skill, or write its name. A push guard hook is installed in .claude/settings.json.' },
  cursor: { label: 'Cursor', files: '.cursor/rules, .cursor/commands, .cursor/skills, .cursor/agents', call: '/{S}', role: '@{S} (subagent) or /{S}', tip: 'Type / in Agent chat to pick a command or skill. Rules in .cursor/rules apply automatically.' },
  kiro: { label: 'Kiro', files: '.kiro/steering, .kiro/skills, .kiro/agents', call: '#{S}', role: '#{S} or the custom agent {S}', tip: 'Constitution is always on. Type # and pick the steering file (manual steering) to include a skill; skills are also in .kiro/skills.' },
  antigravity: { label: 'Antigravity / Gemini CLI', files: 'GEMINI.md, .agents/rules, .agents/skills, .agents/workflows', call: '/{S}', role: '/{S}', tip: 'Workflows run with /name. Gemini CLI reads GEMINI.md.' },
  copilot: { label: 'GitHub Copilot', files: '.github/copilot-instructions.md, .github/prompts, .github/agents, .github/skills', call: '/{S}', role: 'pick the agent {S} in the agent list', tip: 'In VS Code Copilot Chat type / and pick the prompt file. Instructions file is always on; custom agents are in the agent picker.' },
  windsurf: { label: 'Windsurf', files: '.windsurf/rules, .windsurf/workflows, .windsurf/skills', call: '/{S}', role: '/{S}', tip: 'Type / in Cascade to run a workflow. Rules are always on.' },
  cline: { label: 'Cline', files: '.clinerules, .clinerules/workflows', call: '/{S}.md', role: '/{S}.md', tip: 'Constitution is always on; run a workflow with /name.md.' },
  roo: { label: 'Roo Code', files: '.roo/rules, .roo/commands', call: '/{S}', role: '/{S}', tip: 'Type / and pick the command (skills and roles).' },
  continue: { label: 'Continue', files: '.continue/rules (invokable prompts)', call: '/{S}', role: '/{S}', tip: 'Type / in Chat, Plan or Agent mode and pick the prompt.' },
  amazonq: { label: 'Amazon Q Developer', files: '.amazonq/rules, .amazonq/cli-agents', call: READ, role: 'q chat --agent {S}', tip: 'Rules are always on. Roles are Q CLI agents: q chat --agent niyamsutra-qa. Skills are read from the file.' },
  augment: { label: 'Augment', files: '.augment/rules, .augment/commands, .augment/skills', call: '/{S}', role: '/{S}', tip: 'Type / and pick the command.' },
  trae: { label: 'Trae', files: '.trae/rules', call: READ, role: READ.replace('skills', 'agents').replace('/SKILL.md', '.md'), tip: 'No file-based commands in Trae: rules are always on, name the skill file in your prompt.' },
  junie: { label: 'JetBrains Junie', files: '.junie/guidelines.md, .junie/commands, .junie/skills', call: '/{S}', role: '/{S}', tip: 'Guidelines are read automatically; type / for commands.' },
  zed: { label: 'Zed', files: '.rules', call: READ, role: READ.replace('skills', 'agents').replace('/SKILL.md', '.md'), tip: 'The .rules file is added to the context automatically; name the skill file in your prompt.' },
  aider: { label: 'Aider', files: 'CONVENTIONS.md, .aider.conf.yml', call: 'Read and follow .niyamsutra/src/skills/{S}/SKILL.md (add it with /read)', role: '/read .niyamsutra/src/agents/{S}.md', tip: 'Start aider normally; .aider.conf.yml loads CONVENTIONS.md. Add a skill with /read .niyamsutra/src/skills/NAME/SKILL.md' },
  grok: { label: 'Grok Build (xAI)', files: 'AGENTS.md, .grok/skills', call: '/{S}', role: '/{S}', tip: 'Skills in .grok/skills show up as slash commands; AGENTS.md is read from the folder up to the repo root. Run grok inspect to see what it found.' },
  opencode: { label: 'OpenCode', files: 'AGENTS.md, .opencode/agents, .opencode/commands', call: '/{S}', role: '@{S}', tip: 'Commands are slash commands; roles are subagents you can @mention.' },
  gemini: { label: 'Gemini CLI', files: 'GEMINI.md, .gemini/commands/*.toml', call: '/{S} <task>', role: '/{S} <task>', tip: 'Run /commands reload after changing files. {{args}} is the text after the command name.' },
  goose: { label: 'Goose', files: '.goosehints, .goose/recipes/*.yaml', call: 'goose run --recipe .goose/recipes/{S}.yaml --params task=ABC-123', role: 'goose run --recipe .goose/recipes/{S}.yaml --params task=ABC-123', tip: 'Recipes are YAML; .goosehints holds the always-on rules.' },
  kirocrew: { label: 'Kiro Crew', files: 'AGENTS.md, .kiro/steering, .kiro/skills, .kiro/agents; Crew skills in ~/.kiro/crew/skills', call: '#{S}', role: 'ask the agent to use the skill {S}', tip: 'Crew keeps its skills in your home folder: niyamsutra export --target=kirocrew --install --yes (your own terminal). Steering is added in the Crew dashboard.' },
  crewai: { label: 'CrewAI (YAML)', files: 'niyamsutra-crew/config/agents.yaml, tasks.yaml', call: 'crew.kickoff(inputs={"task": "ABC-123"})  # task key: {S_}', role: 'agent key: {S_}', tip: 'Copy the two YAML files into src/<package>/config. Task and agent keys use underscores (niyamsutra_codegen).' },
  factory: { label: 'Factory Droid', files: 'AGENTS.md, .factory/droids, .factory/commands', call: '/{S}', role: 'use the droid {S}', tip: 'Custom droids are in .factory/droids; slash commands in .factory/commands.' },
  agents: { label: 'Codex / Jules / Devin / other AGENTS.md tools', files: 'AGENTS.md, .agents/skills', call: READ, role: READ.replace('skills', 'agents').replace('/SKILL.md', '.md'), tip: 'Any tool that reads AGENTS.md gets the rules (Codex also reads .agents/skills); name the skill in your prompt.' },
};
export const TOOL_ORDER = ['claude', 'cursor', 'kiro', 'antigravity', 'copilot', 'windsurf', 'cline', 'roo', 'continue', 'amazonq', 'augment', 'trae', 'junie', 'zed', 'aider', 'grok', 'opencode', 'gemini', 'goose', 'kirocrew', 'crewai', 'factory', 'agents'];
const fill = (t, n) => t.split('{S_}').join(n.replace(/-/g, '_')).split('{S}').join(n);
export const callFor = (tool, skill) => (TOOL_CALLS[tool] ? fill(TOOL_CALLS[tool].call, skill) : '');
export const roleFor = (tool, role) => (TOOL_CALLS[tool] ? fill(TOOL_CALLS[tool].role, role) : '');
// the skills a person starts with, in the order of a normal ticket
export const KEY_SKILLS = [
  ['niyamsutra-setup', 'First day: tell the kit where the code is hosted, which tools you use, documents'],
  ['niyamsutra-steering', 'First day: fill the project context from a project review'],
  ['niyamsutra-workflow', 'A whole ticket: BA, architect, developer, QA with approval stops'],
  ['niyamsutra-codegen', 'Write code with tests'],
  ['niyamsutra-testgen', 'Write tests'],
  ['niyamsutra-review', 'Review a branch'],
  ['niyamsutra-pr-ready', 'Prepare the pull request'],
  ['niyamsutra-docgen', 'Technical, Architecture, Functional, Flow ... documents (asks first)'],
  ['niyamsutra-work-artifact', 'Story, tasks, test cases, standup'],
];

// What the kit can vouch for per tool (COMPLETE-GUIDE section 13). No tool is 'certified': none was driven end to end by us.
export const TIER = { claude: 'enforced', cursor: 'generated', kiro: 'generated', antigravity: 'generated', copilot: 'generated', windsurf: 'generated', cline: 'generated', roo: 'generated', continue: 'generated', amazonq: 'generated', augment: 'generated', junie: 'generated', agents: 'generated', grok: 'experimental', opencode: 'experimental', gemini: 'experimental', goose: 'experimental', kirocrew: 'experimental', crewai: 'experimental', factory: 'experimental', trae: 'rules-only', zed: 'rules-only', aider: 'rules-only' };
export const TIER_TEXT = {
  enforced: 'hooks stop the action on the machine (plus rules, skills, agents)',
  generated: 'rules/skills/commands written in the vendor documented layout; advisory in the tool, enforced by git hooks + CI',
  experimental: 'layout follows vendor documentation found by search; not opened in the real tool by us',
  'rules-only': 'the tool has no file-based skills/agents/commands: rules + an index only',
};
