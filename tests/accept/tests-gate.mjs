// A test file counts only when it holds a test with an assertion; code under docs/ or *.config.* needs one.
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { testProblem } from '../../payload/scripts/checks.mjs';

const GOOD = {
  'a.test.js': "test('adds', () => { assert.equal(add(1, 1), 2); });", 'b.spec.ts': "it('adds', () => expect(add(1,1)).toBe(2));",
  'test_a.py': 'def test_add():\n    assert add(1, 1) == 2\n', 'ATest.java': '@Test void adds() { assertEquals(2, add(1,1)); }',
  'ATests.cs': '[Fact] public void Adds() { Assert.Equal(2, Add(1,1)); }', 'a_test.go': 'func TestAdd(t *testing.T) { if Add(1,1) != 2 { t.Fatal("bad") } }',
  'ATest.php': 'function testAdd() { $this->assertSame(2, add(1,1)); }', 'a_spec.rb': "it 'adds' do\n  expect(add(1,1)).to eq(2)\nend\n",
};
const BAD = {
  'empty.test.js': '', 'comment.test.js': '// TODO write tests\n/* later */\n', 'skip.test.js': "test.skip('a', () => { assert.ok(x); }); xit('b', () => expect(1).toBe(2));",
  'noassert.test.js': "test('runs', () => { add(1,1); });", 'true.test.js': "test('t', () => { expect(true).toBe(true); });",
  'test_skip.py': '@pytest.mark.skip\ndef test_a():\n    assert x\n', 'test_comment.py': '# nothing here\n', 'ATest.java': '@Disabled @Test void a() { assertEquals(1, x); }',
  'a_test.go': 'func TestA(t *testing.T) { t.Skip("later"); t.Fatal() }',
};
Object.assign(BAD, { 'imports-only.test.js': "import assert from 'node:assert';\nimport { k } from '../k.js';\n", 'imports-only_test.py': 'from unittest.mock import assert_called\ndef test_a():\n    run()\n' });
for (const [f, c] of Object.entries(GOOD)) ok(!testProblem(f, c), `${f} is a real test (${testProblem(f, c)})`);
for (const [f, c] of Object.entries(BAD)) ok(testProblem(f, c), `${f} does not count`);

const r = fixtureRepo();
const gate = () => r.ns('gate').stdout;
const branch = (name, files) => { r.git('switch', '-qf', 'main'); r.git('switch', '-qc', name); for (const [f, c] of Object.entries(files)) r.put(f, c); r.git('add', '-A'); r.git('commit', '-qm', 'feat: change'); };
try {
  for (const [name, src] of [['chore/AB-1-docs', 'docs/engine.js'], ['chore/AB-2-config', 'src/build.config.js']]) {
    branch(name, { [src]: 'export const go = (n) => n * 2;\n' });
    const out = gate();
    ok(/FAIL[^\n]*Tests ship/.test(out) && out.includes(src), `${src} with no test fails and is named`);
  }
  branch('chore/AB-3-empty', { 'src/engine.js': 'export const go = (n) => n * 2;\n', 'tests/engine.test.js': planted ? "test('a', () => assert.ok(go(1)));\n" : '// later\n' });
  const out = gate();
  ok(/FAIL[^\n]*Tests ship/.test(out) && /tests\/engine\.test\.js \(empty or only comments\)/.test(out), 'comment-only test fails; file and reason are named');
  branch('chore/AB-4-config-file', { 'vite.config.js': 'export default {};\n' });
  ok(!/FAIL[^\n]*Tests ship/.test(gate()), 'a known tool config needs no test');
} finally { r.remove(); }
docs('What counts as a test', '09-quality-gate-and-approvals');
done('tests-gate');
