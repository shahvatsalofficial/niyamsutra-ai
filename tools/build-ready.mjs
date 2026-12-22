// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Builds ready/: complete, copy-paste-able folders. Re-run after any change in payload/.
//   ready/all-in-one/      every tool
//   ready/by-tool/<tool>/  only that tool's files + .niyamsutra (scripts, skills, templates)
// Copy the CONTENTS of a folder (including dot-folders) into the root of your project.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['VERSION', 'CHANGELOG.md']) fs.copyFileSync(path.join(KIT, 'payload', f), path.join(KIT, f)); // kit root mirrors the payload version
spawnSync(process.execPath, [path.join(KIT, 'tools/build-tool-docs.mjs')], { stdio: 'inherit' }); // per-tool tables come from payload/scripts/toolcalls.mjs
{ // root copies of the guides, links rewritten to the root file names
  const ver = fs.readFileSync(path.join(KIT, 'payload/VERSION'), 'utf8').trim();
  const links = { 'getting-started.html': 'GETTING-STARTED.html', 'user-guide.html': 'NiyamSutra-Developer-Guide.html', 'audit-report.html': `AUDIT-REPORT-v${ver}.html`, 'scan-guide.html': 'SCAN-GUIDE.html', 'complete-guide.html': 'COMPLETE-GUIDE.html' };
  for (const [src, dst] of Object.entries(links)) {
    let t = fs.readFileSync(path.join(KIT, 'payload/docs', src), 'utf8');
    for (const [s2, d2] of Object.entries(links)) t = t.split(`href="${s2}"`).join(`href="${d2}"`);
    fs.writeFileSync(path.join(KIT, dst), t);
  }
}
fs.copyFileSync(path.join(KIT, 'payload/docs/complete-guide.md'), path.join(KIT, 'COMPLETE-GUIDE.md'));
const READY = path.join(KIT, 'ready');
const TOOLS = {
  claude: 'Claude Code (CLAUDE.md, .claude/skills, .claude/agents, .claude/settings.json push-guard hook)',
  cursor: 'Cursor (.cursor/rules, commands, skills, agents)',
  kiro: 'Kiro (.kiro/steering, skills, agents)',
  antigravity: 'Google Antigravity / Gemini CLI (GEMINI.md, .agents/rules, skills, workflows)',
  copilot: 'GitHub Copilot (.github/copilot-instructions.md, prompts, agents, skills)',
  windsurf: 'Windsurf (.windsurf/rules, workflows, skills)',
  agents: 'Any AGENTS.md-aware tool: OpenAI Codex, Jules, Devin, Zed agent, etc. (AGENTS.md, .agents/skills)',
  cline: 'Cline (.clinerules + workflows)',
  roo: 'Roo Code (.roo/rules + commands)',
  continue: 'Continue (.continue/rules, invokable prompts)',
  amazonq: 'Amazon Q Developer (.amazonq/rules + cli-agents)',
  augment: 'Augment (.augment/rules, commands, skills)',
  trae: 'Trae (.trae/rules)',
  junie: 'JetBrains Junie (.junie/guidelines.md, commands, skills)',
  zed: 'Zed (.rules)',
  aider: 'Aider (CONVENTIONS.md + .aider.conf.yml)',
  grok: 'Grok Build / xAI (AGENTS.md, .grok/skills)',
  opencode: 'OpenCode (AGENTS.md, .opencode/agents, .opencode/commands)',
  gemini: 'Gemini CLI (GEMINI.md, .gemini/commands/*.toml)',
  goose: 'Goose (.goosehints, .goose/recipes/*.yaml)',
  kirocrew: 'Kiro Crew (AGENTS.md, .kiro/*; Crew skills via export --install)',
  crewai: 'CrewAI (niyamsutra-crew/config/agents.yaml + tasks.yaml)',
  factory: 'Factory Droid (AGENTS.md, .factory/droids, .factory/commands)',
};

function install(dest, tools) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const r = spawnSync(process.execPath, [path.join(KIT, 'install.mjs'), dest, `--tools=${tools.join(',')}`, '--no-git-config', '--quiet'], { encoding: 'utf8' });
  if (r.status) throw new Error(`install failed for ${dest}\n${r.stdout}${r.stderr}`);
  // project-specific values must be filled by the user in the target project
  const f = path.join(dest, '.niyamsutra/src/constitution/00-project-context.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^- Name: .*$/m, '- Name: <FILL project name>'));
  const cf = path.join(dest, '.niyamsutra/niyamsutra.config.json');
  const cfg = JSON.parse(fs.readFileSync(cf, 'utf8')); cfg.project.name = ''; fs.writeFileSync(cf, JSON.stringify(cfg, null, 2) + '\n');
  // never ship files a project already owns (copying them over would destroy the user's content)
  for (const p of ['.gitignore', '.gitattributes', '.github/CODEOWNERS', '.niyamsutra/.kit-manifest.json']) fs.rmSync(path.join(dest, p), { force: true });
}

fs.rmSync(READY, { recursive: true, force: true });
install(path.join(READY, 'all-in-one'), Object.keys(TOOLS));
for (const t of Object.keys(TOOLS)) install(path.join(READY, 'by-tool', t), [t]);
// regenerate after the Name edit so nothing drifts
for (const d of [path.join(READY, 'all-in-one'), ...Object.keys(TOOLS).map((t) => path.join(READY, 'by-tool', t))]) {
  spawnSync(process.execPath, [path.join(d, '.niyamsutra/scripts/niyamsutra.mjs'), 'gen'], { encoding: 'utf8' });
}

const rows = Object.entries(TOOLS).map(([t, d]) => `| \`by-tool/${t}/\` | ${d} |`).join('\n');
fs.writeFileSync(path.join(READY, 'README.md'), `# ready/ - copy and paste into your project

Dot-folders are hidden by default: turn on "show hidden files" (Windows Explorer: View > Show > Hidden items).

## Fastest: everything
Copy **all contents** of \`all-in-one/\` into the root of your project (merge folders). Then:
\`\`\`
node .niyamsutra/scripts/niyamsutra.mjs doctor
git config core.hooksPath .githooks
\`\`\`

## Only your IDE/tool
Copy the contents of one folder into your project root. Each contains \`.niyamsutra/\` (scripts, skills, templates, config) plus that tool's own files.

| Folder | Tool |
|---|---|
${rows}

## Files you may already have (merge by hand, never overwrite)
\`CLAUDE.md\`, \`AGENTS.md\`, \`GEMINI.md\`, \`CONVENTIONS.md\`, \`.rules\`, \`.github/copilot-instructions.md\`, \`.junie/guidelines.md\` (paste only the \`NIYAMSUTRA:BEGIN ... NIYAMSUTRA:END\` block), \`.claude/settings.json\` (add the \`hooks\` entry), \`.github/pull_request_template.md\`, \`.aider.conf.yml\`.
Not included on purpose (yours): \`.gitignore\`, \`.gitattributes\`, \`.github/CODEOWNERS\`. Add these three lines to your \`.gitignore\`: \`.niyamsutra/data/last-gate.json\`, \`.niyamsutra/reports/niyamsutra-report.html\`, \`.niyamsutra/reports/niyamsutra-report.json\` (the per-branch reports under \`.niyamsutra/reports/branches/\` are the ones you commit); and to \`.gitattributes\`: \`.niyamsutra/** text eol=lf\` and \`.githooks/* text eol=lf\` (Windows needs it); create \`.github/CODEOWNERS\` with real owners.

## CI and branch rules are NOT in the folders (they live in the repo root, and you may have your own)
Copy \`.niyamsutra/ci/github-niyamsutra.yml\` to \`.github/workflows/niyamsutra.yml\` (and \`github-niyamsutra-main-watch.yml\`, \`pull_request_template.md\`), add the setup step for YOUR language where it says \`NIYAMSUTRA:TOOLCHAIN\`, create \`.github/CODEOWNERS\` with real owners, then run \`node .niyamsutra/scripts/niyamsutra.mjs protect\`. GitLab / Azure DevOps files are in the same folder. The installer does all of this for you and generates the toolchain steps from your stack.
On macOS/Linux a zip or copy can drop the executable bit: run \`chmod +x .githooks/*\` (\`doctor\` checks it).

## After copying (2 minutes)
1. Edit \`.niyamsutra/src/constitution/00-project-context.md\` (project name, purpose, stack) and \`.niyamsutra/niyamsutra.config.json\` -> \`commands\` (build, test, lint ... for YOUR stack).
2. \`node .niyamsutra/scripts/niyamsutra.mjs gen\` then \`doctor\`, then \`gate\`, commit \`.niyamsutra/reports\`.
3. Tell the kit where the code is hosted (GitHub Free / Enterprise, GitLab ...), where CI is defined and which IDEs you use, then let it review the project: \`node .niyamsutra/scripts/niyamsutra.mjs setup\` and \`node .niyamsutra/scripts/niyamsutra.mjs project-review\`. Copied \`all-in-one/\` and use only some tools? \`setup --tools=cursor,claude --prune\` removes the files of the others. What every check looks at: \`SCAN-GUIDE.html\` (in the kit folder) or \`.niyamsutra/docs/scan-guide.html\`.
4. Existing \`CLAUDE.md\` / \`AGENTS.md\` / \`GEMINI.md\` in your project? Paste only the block between \`NIYAMSUTRA:BEGIN\` and \`NIYAMSUTRA:END\` into yours. Existing \`.claude/settings.json\`? Merge the \`hooks\` entry by hand.

Prefer automation? \`install.cmd <project>\` or \`./install.sh <project>\` does all of this, merges existing files safely and auto-detects your stack. A folder with SEVERAL projects: \`node install.mjs <folder> --all\` (each project gets its own copy), scan them all with \`node scan.mjs <folder>\`. The maturity report of each project lists the exact commands for the tools you chose.
These folders are generated by \`node tools/build-ready.mjs\`; do not edit them, edit \`payload/\` and rebuild.
`);
console.log(`ready/ built: all-in-one + ${Object.keys(TOOLS).length} by-tool folders`);
