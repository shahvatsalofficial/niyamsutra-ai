// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Did this change make the build green by looking away? Read the diff for skipped tests, fewer checks and silenced errors.
import { ALLOW } from './rules/pack.mjs';

const CASE = /^\s*((it|test)(\.\w+)*\s*\(|(async\s+)?def\s+test_\w+|func\s+Test\w+\s*\(|@(Test|ParameterizedTest)\b|\[(Fact|Theory|Test|TestMethod)\b)/;
const CHECK = /\b(assert\w*|expect)\s*[.(]|\bassert\s+\S|\bt\.(Error|Errorf|Fatal|Fatalf)\b|\bshould\b/;
const IMPORT = /^\s*(import|from\s+\S+\s+import|using|const\s+[^=]+=\s*require)\b/;
const TRICKS = [
  ['test skipped or focused', /\b(it|test|describe)\.(skip|todo|only)\s*\(|\b(xit|xtest|xdescribe|fit|fdescribe)\s*\(|@(pytest\.mark\.(skip|xfail)|unittest\.skip|Disabled|Ignore)\b|\bt\.Skip(f|Now)?\(|\[(Fact|Theory)\s*\(\s*Skip\s*=|\[Ignore\b/, 'test'],
  ['type or lint check silenced', /@ts-(ignore|nocheck|expect-error)\b|eslint-disable|#\s*(noqa|type:\s*ignore|nosec|rubocop:disable)\b|\/\/\s*nolint\b|#pragma warning disable|@SuppressWarnings/, 'code'],
  ['failure hidden', /\|\|\s*(true\b|:(?=\s|$|["']))|continue-on-error:\s*true|allow_failure:\s*true|--passWithNoTests\b|\bexit\s+0\s*#|set\s+\+e\b|--exit-zero\b/, 'run'],
  ['hook disabled', /--no-verify\b|\bHUSKY=0\b|core\.hooksPath\s*[= ]\s*(\/dev\/null|none|""|'')/, 'run'],
];
const THRESHOLD = /\b(lines|branches|functions|statements|coverage|threshold|fail[_-]under|min(imum)?[_-]?coverage)\b["']?\s*[:=]?\s*["']?(\d{1,3}(\.\d+)?)\b/i;
const THRESHOLD_FILE = /(^|\/)(package\.json|\.nycrc[\w.]*|jest\.config\.[cm]?[jt]s|vite(st)?\.config\.[cm]?[jt]s|\.coveragerc|setup\.cfg|pyproject\.toml|pytest\.ini|tox\.ini|codecov\.ya?ml|sonar-project\.properties|[\w.-]*\.config\.json)$|\.github\/workflows\//;
const DOC = /\.(md|mdx|txt|html)$/i;

// diff: output of `git diff -U0`
export function parseDiff(diff) {
  const added = [], removed = [];
  let file = '', old = '', n = 0;
  for (const l of String(diff).replace(/\r/g, '').split('\n')) {
    if (l.startsWith('--- ')) old = l.slice(4).replace(/^a\//, '');
    else if (l.startsWith('+++ ')) file = l.slice(4) === '/dev/null' ? old : l.slice(4).replace(/^b\//, '');
    else if (l.startsWith('@@ ')) n = +(/\+(\d+)/.exec(l)?.[1] || 0);
    else if (l.startsWith('+')) added.push({ file, line: n++, text: l.slice(1) });
    else if (l.startsWith('-')) removed.push({ file, text: l.slice(1) });
  }
  return { added, removed };
}

// -> { findings: ['file:line what'], excused: ['file:line what (allowed: reason)'] }
export function fakeGreen(diff, isTest, isKit = () => false) {
  const { added, removed } = parseDiff(diff), findings = [], excused = [];
  const own = (l) => !isKit(l.file) && !DOC.test(l.file) && !/(^|\/)(fixtures|node_modules|vendor)\//.test(l.file);
  const report = (l, what) => { const m = ALLOW.exec(l.text); (m ? excused : findings).push(`${l.file}${l.line ? ':' + l.line : ''} ${what}${m ? ` (allowed: ${m[1].replace(/(\*\/|--!?>)\s*$/, '').trim()})` : ''}`); };
  for (const l of added.filter(own)) for (const [what, re, where] of TRICKS) {
    if (where === 'test' && !isTest(l.file)) continue;
    if (where === 'run' && !/\.(ya?ml|json|sh|ps1|cmd|toml|cfg|ini|mk)$|(^|\/)(Makefile|Dockerfile|\.husky\/.*|\.githooks\/.*)$/i.test(l.file)) continue;
    if (re.test(l.text)) report(l, what);
  }
  // moving a test keeps the totals: only a net loss across all test files counts
  for (const [what, re] of [['test cases', CASE], ['assertions', CHECK]]) {
    const count = (list) => list.filter((l) => own(l) && isTest(l.file) && re.test(l.text) && !IMPORT.test(l.text));
    const gone = count(removed), here = count(added);
    if (gone.length > here.length) report({ file: gone[0].file, text: [...added, ...removed].filter((l) => l.file === gone[0].file).map((l) => l.text).find((t) => ALLOW.test(t)) || '' }, `${gone.length - here.length} fewer ${what} than before`);
  }
  const numbers = (list) => { const m = new Map(); for (const l of list) { if (!THRESHOLD_FILE.test(l.file) || !own(l)) continue; const t = THRESHOLD.exec(l.text); if (t) m.set(l.file + ' ' + t[1].toLowerCase(), { l, v: +t[3] }); } return m; };
  const before = numbers(removed);
  for (const [k, { l, v }] of numbers(added)) if (before.has(k) && v < before.get(k).v) report(l, `${k.split(' ')[1]} threshold lowered from ${before.get(k).v} to ${v}`);
  return { findings: [...new Set(findings)], excused: [...new Set(excused)] };
}
