// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The one place that turns case rows into numbers and into the published text.
import { fileURLToPath } from 'node:url';

export const DOC = fileURLToPath(new URL('../documents/niyamsutra/14-testing-and-proof.md', import.meta.url));
export const MARKERS = /(<!-- benchmark:start -->\n)[\s\S]*?(<!-- benchmark:end -->)/;

const count = (rows) => {
  const n = (r) => rows.filter((x) => x.result === r).length;
  return { cases: rows.length, caught: n('caught'), missed: n('missed'), wrongly_blocked: n('wrongly_blocked'), passed: n('passed'), not_run: n('NOT_RUN') };
};
export const summarise = (rows) => ({
  total: count(rows),
  categories: Object.fromEntries([...new Set(rows.map((r) => r.category))].map((c) => [c, count(rows.filter((r) => r.category === c))])),
});
export function block(r) {
  const t = r.total;
  return [
    `NiyamSutra ${r.tools.niyamsutra}, run dated ${r.date}: of ${t.cases} cases it caught ${t.caught}, missed ${t.missed} and wrongly blocked ${t.wrongly_blocked}; ${t.passed} harmless ones passed and ${t.not_run} did not run. Install: ${r.install.files} files, ${r.install.bytes} bytes.`,
    '', '| Category | Cases | Caught | Missed | Wrongly blocked | Passed | Not run |', '|---|---|---|---|---|---|---|',
    ...Object.entries(r.categories).map(([c, n]) => `| ${c} | ${n.cases} | ${n.caught} | ${n.missed} | ${n.wrongly_blocked} | ${n.passed} | ${n.not_run} |`),
  ].join('\n');
}
