// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The skill catalog grouped by stage. ONE source for the guides; a test fails if a skill is missing from it or listed twice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GROUPS = [
  ['Foundation', ['constitution', 'steering', 'setup', 'workflow', 'upgrade']],
  ['Plan', ['idea-check', 'spec', 'critique-product', 'critique-engineering', 'critique-design', 'critique-devex', 'plan-all', 'estimate', 'work-artifact', 'design-system', 'design-variants', 'question-tuning']],
  ['Build', ['codegen', 'refactor', 'debug', 'testgen', 'migration', 'iac', 'integration', 'deslop', 'design-to-page', 'design-motion']],
  ['Check', ['verify', 'test-audit', 'health', 'qa-explore', 'browse', 'design-review', 'newcomer-test', 'mobile-qa', 'security-audit', 'review', 'review-autofix', 'review-disposition', 'second-opinion', 'eval-plan']],
  ['Ship and operate', ['pr-ready', 'ship', 'release', 'release-notes', 'release-docs', 'merge-train', 'merge-deploy', 'deploy-config', 'canary', 'benchmark', 'modernize']],
  ['Safety, people and memory', ['hitl', 'ask-first', 'edit-scope', 'guard', 'learn', 'context', 'decision', 'retro', 'brain']],
  ['Documents and skills', ['docgen', 'diagram', 'write-skill']],
];
export function skills() {
  const dir = path.join(KIT, 'payload/src/skills');
  return fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'SKILL.md'))).sort().map((d) => {
    const t = fs.readFileSync(path.join(dir, d, 'SKILL.md'), 'utf8');
    return { name: d, short: d.replace(/^niyamsutra-/, ''), desc: (/^description: (.*)$/m.exec(t) || [])[1] || '', manual: /^manual: true$/m.test(t) };
  });
}
export const grouped = () => {
  const all = skills();
  const by = new Map(all.map((s) => [s.short, s]));
  return GROUPS.map(([g, names]) => [g, names.map((n) => by.get(n)).filter(Boolean)]);
};
export const ungrouped = () => { const listed = GROUPS.flatMap(([, n]) => n); return { missing: skills().filter((s) => !listed.includes(s.short)).map((s) => s.short), unknown: listed.filter((n) => !skills().some((s) => s.short === n)), duplicate: listed.filter((n, i) => listed.indexOf(n) !== i) }; };
