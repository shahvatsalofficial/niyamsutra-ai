// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Two questions the gate asks: is this a real test, and does this new line look unsafe?

// ---- is a test file a real test? ----
const stripComments = (t, hash) => {
  const code = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(hash ? /(^|\s)#(?!\{).*$/gm : /(^|[^:'"\\])\/\/.*$/gm, '$1');
  return hash ? code.replace(/("""|''')[\s\S]*?\1/g, '') : code;
};
// naming an assert library is not asserting
const IMPORTS = /^\s*(import\s[^'"\n;]*\{[^}]*\}\s*from\s*['"][^'"\n]*['"];?|(from\s+\S+\s+)?import\b(?!\s*\()[^\n]*|(const|let|var)\s+[^=\n]+=\s*require\([^)\n]*\)\s*;?|using\s+(static\s+)?[\w.]+;|require(_relative)?\s+['"][^\n]*)$/gm;
const ALWAYS_TRUE = /\bexpect\(\s*(true|1)\s*\)\s*\.\s*(toBe|toEqual)\(\s*(true|1)\s*\)|\bassert(\.ok|True)?\s*\(\s*(true|True|1)\s*\)|\bassert\s+(True|1)\b|\bAssert\.(True|IsTrue)\(\s*true\s*\)|\bassertTrue\(\s*true\s*\)/g;
const LANG = [
  { ext: /\.(js|jsx|ts|tsx|mjs|cjs|vue|svelte)$/i, assert: /\b(assert\w*|expect|should)\b|\.should\b|\b(ok|equal|strictEqual|deepEqual)\s*\(|\bt\.(is|true|false|equal|same|throws)\b/, cases: /\b(it|test)(\.\w+)*\s*\(/g, skipped: /\b(it|test|describe)\.(skip|todo)\s*\(|\b(xit|xtest|xdescribe)\s*\(/g, only: /\b(it|test|describe)\.only\s*\(/ },
  { ext: /\.py$/i, hash: true, assert: /\bassert\b|\bself\.assert\w+|\bpytest\.raises\b|\bassert_\w+/, cases: /^\s*(async\s+)?def\s+test_?\w*/gm, skipped: /@(pytest\.mark\.skip|unittest\.skip)\w*/g },
  { ext: /\.(java|kt|kts|scala|groovy)$/i, assert: /\bassert\w*\b|\bverify\s*\(|\bshould\w*\b|\bexpect\w*\b/, cases: /@(Test|ParameterizedTest)\b/g, skipped: /@(Disabled|Ignore)\b/g },
  { ext: /\.cs$/i, assert: /\bAssert\.|\.Should\(\)|\.Verify\(/, cases: /\[(Fact|Theory|Test|TestMethod|TestCase)\b/g, skipped: /\[(Fact|Theory|Test)\s*\(\s*Skip\s*=|\[Ignore\b/g },
  { ext: /\.go$/i, assert: /\bt\.(Error|Errorf|Fatal|Fatalf|Fail|FailNow)\b|\b(assert|require)\.\w+\(/, cases: /\bfunc\s+(Test|Fuzz)\w*\s*\(/g, skipped: /\bt\.Skip(f|Now)?\(/g },
  { ext: /\.php$/i, assert: /(\$this->|self::|static::)(assert|expect)\w*|\bexpect\s*\(/, cases: /function\s+test\w*|@test\b|\b(it|test)\s*\(/g, skipped: /markTestSkipped|->skip\(/g },
  { ext: /\.rb$/i, hash: true, assert: /\b(assert\w*|expect|must_\w+|should\w*)\b/, cases: /\b(it|specify)\s+['"]|\bdef\s+test_\w+|\btest\s+['"]/g, skipped: /\b(xit|skip|pending)\b/g },
];
// -> null when the file holds a real test, else the reason it does not count; .only is reported even when it counts
export function testProblem(file, content) {
  const l = LANG.find((x) => x.ext.test(file)) || { assert: /\b(assert\w*|expect\w*|should\w*)\b/i };
  const code = stripComments(String(content || ''), l.hash);
  if (!code.trim()) return 'empty or only comments';
  const cases = l.cases ? (code.match(l.cases) || []).length : 0;
  if (cases && (code.match(l.skipped) || []).length >= cases) return 'every test case is skipped';
  const body = code.replace(IMPORTS, '');
  if (!l.assert.test(body.replace(ALWAYS_TRUE, ''))) return l.assert.test(body) ? 'only always-true assertions' : 'no assertion';
  return null;
}
export const hasOnly = (file, content) => { const l = LANG.find((x) => x.ext.test(file)); return !!l?.only && l.only.test(stripComments(String(content || ''), l.hash)); };

// config files that need no test; any other *.config.* or code under docs/ is source
export const TOOL_CONFIG = /(^|\/)(vite|vitest|jest|webpack|rollup|babel|eslint|prettier|stylelint|next|nuxt|tailwind|postcss|playwright|cypress|svelte|astro|tsup|esbuild|metro|karma|commitlint|lint-staged|drizzle|tsdown|wrangler)\.config\.[cm]?[jt]s$/i;

// ---- unsafe lines ----
const JS = /\.(js|jsx|ts|tsx|mjs|cjs|vue|svelte)$/i;
const SQL = '(SELECT\\s+(DISTINCT\\s+)?(\\*|\\w+\\s*\\([^)]*\\)|[\\w.]+(\\s*,\\s*[\\w.]+)*)\\s+FROM|INSERT\\s+INTO|UPDATE\\s+\\S+\\s+SET|DELETE\\s+FROM)\\b';
const rule = (id, name, severity, ext, re) => ({ id, name, severity, ext, re });
export const UNSAFE = [
  rule('sql-injection', 'SQL built from a variable', 'high', JS, new RegExp('(?<!\\b(sql|Prisma\\.sql)\\s*)`[^`]*\\b' + SQL + '[^`]*\\$\\{', 'i')),
  rule('sql-injection', 'SQL built from a variable', 'high', /\.cs$/i, new RegExp('\\$@?"[^"]*\\b' + SQL + '[^"]*\\{', 'i')),
  rule('sql-injection', 'SQL built from a variable', 'high', /\.php$/i, new RegExp('"[^"]*\\b' + SQL + '[^"]*(\\$[A-Za-z_{]|\\{\\$)', 'i')),
  rule('sql-injection', 'SQL built from a variable', 'high', /\.go$/i, new RegExp('Sprintf\\(\\s*["`][^"`]*\\b' + SQL + '[^"`]*%[sv]', 'i')),
  rule('sql-injection', 'SQL built from a variable', 'high', /\.rb$/i, new RegExp('"[^"]*\\b' + SQL + '[^"]*#\\{', 'i')),
  rule('sql-injection', 'SQL built from a variable', 'high', /\.py$/i, new RegExp('\\bf("[^"]*\\b' + SQL + '[^"]*\\{|\'[^\']*\\b' + SQL + '[^\']*\\{)|["\'][^"\']*\\b' + SQL + '[^"\']*%s[^"\']*["\']\\s*%|\\b' + SQL + '[^"\']*["\']\\.format\\(', 'i')),
  rule('sql-injection', 'SQL built by joining strings', 'high', /\.(js|jsx|ts|tsx|mjs|cjs|py|php|rb|java|cs|go|kt)$/i, new RegExp('["\']\\s*' + SQL + '[^"\'`]*["\']\\s*(\\+\\s*[A-Za-z_$]|\\.\\s*\\$)|\\b' + SQL + "[^\"']*=\\s*'[\"']\\s*\\+", 'i')),
  rule('command-injection', 'shell command built from a variable', 'high', JS, /\b(exec|execSync)\s*\(\s*(`[^`]*\$\{|["'][^"']*["']\s*\+\s*[A-Za-z_$])/),
  rule('command-injection', 'shell command built from a variable', 'high', /\.py$/i, /\b(os\.system|os\.popen)\s*\(\s*(f["']|[^"')]*\+|["'][^"']*["']\s*(%|\+|\.format))|subprocess\.\w+\(\s*(f["']|[^,)]*\+)[^)]*shell\s*=\s*True/),
  rule('command-injection', 'shell command built from a variable', 'high', /\.php$/i, /\b(shell_exec|system|exec|passthru)\s*\(\s*("[^"]*\$|[^)]*\.\s*\$|\$)/),
  rule('command-injection', 'shell command built from a variable', 'high', /\.(java|kt|cs|go|rb)$/i, /(Runtime\.getRuntime\(\)\.exec|Process\.Start)\([^)]*(\+|\$")|exec\.Command\(\s*"(sh|bash|cmd)"[^)]*(\+|Sprintf)|\b(system|`)\s*\(?\s*"[^"]*#\{/),
  rule('eval', 'eval of a computed string', 'high', /\.(js|jsx|ts|tsx|mjs|cjs|py|php|rb)$/i, /(?<![.\w$])eval\s*\(\s*[^)'"\s]|\bnew\s+Function\s*\(\s*[^)'"\s]/),
  rule('tls-off', 'certificate checks switched off', 'high', /\.(js|jsx|ts|tsx|mjs|cjs|py|go|php|java|cs|rb|sh|env|yml|yaml)$/i, /rejectUnauthorized\s*:\s*false|\bverify\s*=\s*False\b|InsecureSkipVerify\s*:\s*true|NODE_TLS_REJECT_UNAUTHORIZED\s*[=:]\s*['"]?0|CURLOPT_SSL_VERIFYPEER\s*(,|=>)\s*(false|0)|ServerCertificateCustomValidationCallback\s*=.*=>\s*true|VERIFY_NONE\b/),
];
const COMMENT = /^\s*(\/\/|#|\*|\/\*|<!--)/;
export const unsafeIn = (file, line) => (line.length > 2000 || COMMENT.test(line) ? [] : UNSAFE.filter((r) => r.ext.test(file) && r.re.test(line)));
export const ALLOW_RISK = /niyamsutra-allow-risk(?::[ \t]*(.*))?/;
