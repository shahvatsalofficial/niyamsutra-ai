// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// One written description per published page, for search results and the docs hub. Whole sentences, each one different.
export const DESCRIPTIONS = {
  '00-start-here': 'Where to begin with NiyamSutra AI: what the kit does, and which chapter to read for your role.',
  '01-executive-overview': 'The problem NiyamSutra AI solves for teams using AI coding tools, and what it does not promise.',
  '02-quick-start': 'Scan a project, install the kit, run the first gate and remove it again, step by step.',
  '03-how-to-use': 'How to use the skills for each stage of work, from the first idea to the release.',
  '04-functional-specification': 'What the kit must do: its goals, users, functions and the rules it enforces.',
  '05-technical-reference': 'Files, data formats and ledgers the kit writes, for people who extend or check it.',
  '06-architecture': 'The layers of NiyamSutra AI, what each one catches and which ones can be skipped.',
  '07-cli-reference': 'Every niyamsutra command and option, generated from the command-line help.',
  '08-configuration': 'Every setting in the configuration file and how to change one safely.',
  '09-quality-gate-and-approvals': 'What the quality gate checks, what the command guard blocks and how a person approves a change.',
  '10-security-and-privacy': 'The protections in the kit, when data leaves your machine and what is not claimed.',
  '11-ai-tools': 'Which AI coding tools are supported, at what level, and which files the kit writes for each.',
  '12-skills-and-roles': 'The list of skills, agent roles and document templates, generated from the source.',
  '13-ci-cd-and-releases': 'Run the gate in CI, protect the main branch and ship a release.',
  '14-testing-and-proof': 'How the kit is tested, how to run the tests yourself and what they do not cover.',
  '15-troubleshooting-faq': 'Fixes for common problems and plain answers to common questions about NiyamSutra AI.',
  '16-limits-and-glossary': 'Known limits, ideas for later and the meaning of the words used in these pages.',
  '17-scenarios': 'Eight everyday moments with AI coding agents and what the kit does in each one.',
  '18-benchmarks': 'What NiyamSutra AI caught, missed and wrongly blocked on its own set of test cases.',
  answers: 'Short answers on AI coding agents: secrets, quality gates, human approval and CI, with steps.',
  '18-error-help': 'Look up a block or gate failure by its id and see how to fix it.',
  '20-remove-it': 'Remove NiyamSutra AI from a project: the commands to run and the files to check by hand.',
  'whats-new': 'What changed in each release of NiyamSutra AI, newest first.',
  contribute: 'How to set up the source, run the tests and send a pull request to NiyamSutra AI.',
  security: 'How to report a vulnerability in NiyamSutra AI privately, and what counts as one.',
  privacy: 'NiyamSutra AI collects nothing. See what stays on your machine and when data leaves it.',
  gaps: 'What NiyamSutra AI does not do yet, with a workaround for each gap, and five flow diagrams.',
  docs: 'Every page of the NiyamSutra AI website in one list, with a plain line about each.',
  'audit-report.html': 'AI-assisted review report of NiyamSutra AI: findings, fixes and what is still open.',
  'complete-guide.html': 'The whole NiyamSutra AI guide on one page, for reading offline or printing.',
  'getting-started.html': 'A first-day walkthrough of installing and using NiyamSutra AI.',
  'scan-guide.html': 'How to run the maturity scan and read its levels and next steps.',
  'user-guide.html': 'Developer guide to daily work with NiyamSutra AI: skills, commands, gate and approvals.',
  'sample-gate-report.html': 'A real gate report from a small demo project, showing each check and its result.',
  'sample-maturity-report.html': 'A real maturity report from a small demo project, showing its level and next steps.',
};

// a chapter nobody has described yet: the whole opening sentences that fit, never a cut one
export function describe(key, title, paragraph = '') {
  if (DESCRIPTIONS[key]) return DESCRIPTIONS[key];
  const text = paragraph.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();
  let out = '';
  for (const s of text.match(/.*?[.!?](?=\s|$)/g) || []) { if ((out + s).length > 160) break; out += s; }
  return out.length >= 40 ? out.trim() : `${title}: a chapter of the NiyamSutra AI documentation.`;
}
