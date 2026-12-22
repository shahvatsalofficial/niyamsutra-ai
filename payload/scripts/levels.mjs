// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The prompt for every level item (1A..3C): what to tell ANY agent. One source for the exported prompt pack (md/yaml/json).
// {task} = ticket id or short description. Each prompt names the skill, the command that proves it, and the evidence the gate needs.
export const LEVELS = [
  { id: '1A', level: 1, name: 'Constitution', skill: 'niyamsutra-constitution', command: 'gate',
    what: 'Rules the project follows: architecture, code standards, security, testing, workflow.',
    prompt: 'Use niyamsutra-constitution. I am about to work on: {task}. List which rules in .niyamsutra/src/constitution apply and wait for me. After the change, create the constitution-check artifact with evidence for all 13 topics. Do not change a rule without a person approving it.',
    evidence: 'constitution-check artifact; gate checks 1A (commit message, branch name, docs, rule files in sync) pass.' },
  { id: '1B', level: 1, name: 'Prompt library and agent roles', skill: 'niyamsutra-steering', command: 'gen',
    what: 'Skills and the six roles exist for the tools the team uses.',
    prompt: 'Use niyamsutra-steering. Run niyamsutra project-review first, then inspect this repository and fill .niyamsutra/src/constitution/00-project-context.md and the commands in .niyamsutra/niyamsutra.config.json. List what you could not find out. Then run niyamsutra gen --check.',
    evidence: 'niyamsutra gen --check says in sync; the project context has no <FILL> left.' },
  { id: '1C', level: 1, name: 'Work artifacts', skill: 'niyamsutra-work-artifact', command: 'artifact',
    what: 'Story, tasks, design, test cases written from templates and valid.',
    prompt: 'Use niyamsutra-work-artifact for {task}. Create the story with acceptance criteria, then the tasks and test cases from the templates. Run niyamsutra artifact lint on each. Stop and ask me before you push anything to the tracker.',
    evidence: 'artifact lint passes; artifacts in .niyamsutra/artifacts.' },
  { id: '2A', level: 2, name: 'Tests with the code', skill: 'niyamsutra-testgen', command: 'gate',
    what: 'Every source change ships with tests; build, lint and tests are green.',
    prompt: 'Use niyamsutra-testgen for the files changed for {task} and the acceptance criteria. Put tests in the same change, copy the style of the nearest existing tests. Run the build, lint and test commands from niyamsutra.config.json, then niyamsutra gate --fast.',
    evidence: 'gate 2A passes (tests changed with source); commands.test is green.' },
  { id: '2B', level: 2, name: 'Secure, small, CI-checked change', skill: 'niyamsutra-pr-ready', command: 'gate',
    what: 'No secrets, small pull request, CI runs the same gate, branch is protected (or the merge workaround is used).',
    prompt: 'Use niyamsutra-pr-ready for {task}. Check size (400 lines / 25 files), secrets, dependencies and the PR template. Run niyamsutra gate and niyamsutra report. Do not use --no-verify. Tell me anything I must do on the platform (branch protection, required checks).',
    evidence: 'gate 2B passes; a fresh report is committed under .niyamsutra/reports/branches.' },
  { id: '2C', level: 2, name: 'Review with a closed ledger', skill: 'niyamsutra-review', command: 'review',
    what: 'Every AI finding is resolved, rejected with a reason or deferred with a ticket.',
    prompt: 'Use niyamsutra-review on this branch, then niyamsutra-review-disposition. Record each finding with niyamsutra review add. Resolve what you fixed. Do NOT run review reject or defer: those are my decisions, list them for me.',
    evidence: 'niyamsutra review list shows no open finding; rejects and defers carry a reason or ticket id.' },
  { id: '3A', level: 3, name: 'Agent roles with a named approver', skill: 'niyamsutra-workflow', command: 'approve',
    what: 'BA, architect, developer, QA and reviewer roles produce artifacts; a named person approves.',
    prompt: 'Use niyamsutra-workflow for {task}. Run the roles in order (business analyst, architect, developer, QA, reviewer). Stop for my approval after the story and after the design. Never run niyamsutra approve; I do that.',
    evidence: 'approvals ledger has a named human entry tied to HEAD; no commit after the approval.' },
  { id: '3B', level: 3, name: 'Human in the loop and guards', skill: 'niyamsutra-hitl', command: 'protect',
    what: 'Push and edit guards, human-only commands, control files protected.',
    prompt: 'Use niyamsutra-hitl. Check that the push guard, the human-only commands and the protected control files (.niyamsutra/scripts, .githooks, workflows) are in place for the tools we use. Report what is missing; do not change control files yourself.',
    evidence: 'doctor is clean; maturity 3B items done.' },
  { id: '3C', level: 3, name: 'Quality of agent work over time', skill: 'niyamsutra-debug', command: 'quality',
    what: 'Escapes found after merge are logged and traced to the change that caused them.',
    prompt: 'Use niyamsutra-debug for {task}: reproduce, write the failing test first, fix the root cause. Then log the escape with niyamsutra quality log --type qa_escape --ref {task} --note "what slipped and why".',
    evidence: 'quality events in the report (section 3C).' },
];

export const levelMd = (l) => `# ${l.id} - ${l.name} (Level ${l.level})\n\n${l.what}\n\n- Skill: \`${l.skill}\`\n- Proving command: \`niyamsutra ${l.command}\`\n\n## Prompt (paste into any agent)\n\n\`\`\`\n${l.prompt}\n\`\`\`\n\n## Evidence the gate / report looks for\n\n${l.evidence}\n`;
export const levelYaml = () => '# NiyamSutra level prompts. {task} = ticket id or short description.\nlevels:\n' + LEVELS.map((l) => ['  - id: ' + JSON.stringify(l.id), '    level: ' + l.level, '    name: ' + JSON.stringify(l.name), '    skill: ' + JSON.stringify(l.skill), '    command: ' + JSON.stringify('niyamsutra ' + l.command), '    what: ' + JSON.stringify(l.what), '    prompt: ' + JSON.stringify(l.prompt), '    evidence: ' + JSON.stringify(l.evidence)].join('\n')).join('\n') + '\n';
