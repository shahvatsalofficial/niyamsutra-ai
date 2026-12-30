// Version equality, syntax, dependencies, skill folders and internal links: each passes on good input and fails on bad.
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { folder, tool } from './_fixture.mjs';

const versions = (v) => folder({ 'package.json': '{"version":"1.0.0"}', 'payload/VERSION': '1.0.0\n', VERSION: '1.0.0\n', 'CHANGELOG.md': '## [Unreleased]\n\n## [1.0.0] - x\n', 'CITATION.cff': `cff-version: 1.2.0\nversion: ${v}\n` });
const skill = (head) => folder({ 'payload/src/skills/a/SKILL.md': `---\n${head}\n---\nx\n` });
const cases = [
  ['check-versions.mjs', versions('1.0.0'), versions('1.0.1')],
  ['check-syntax.mjs', folder({ 'a.mjs': 'export const a = 1;\n' }), folder({ 'sub/a.mjs': 'const = ;\n' })],
  ['check-deps.mjs', folder({ 'package.json': '{}' }), folder({ 'package.json': '{"devDependencies":{"x":"1"}}' })],
  ['check-skills.mjs', skill('name: a\ndescription: b'), skill('name: a')],
  ['check-links.mjs', folder({ 'a.html': '<a href="a.html">a</a>' }), folder({ 'a.html': '<a href="gone.html">a</a>' })],
];
for (const [name, good, bad] of cases) {
  const g = tool(name, planted ? bad : good);
  ok(g.status === 0, `${name} passes good input: ${g.stdout}`);
  ok(tool(name, bad).status === 1, `${name} fails bad input`);
}
for (const name of ['check-versions.mjs', 'check-deps.mjs', 'check-skills.mjs']) {
  const r = tool(name, path.resolve(root));
  ok(r.status === 0, `${name} passes on this repository: ${r.stdout}`);
}
done('quality-checks');
