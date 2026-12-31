// OSC-1961: the website data pack matches its sources and the CLI; every rule is shown to fail on a bad copy, and the
// scenario commands run on a throwaway project. --planted-bad drops one gap entry.
import fs from 'node:fs';
import { planted, ok, done, fixtureRepo, root } from './_lib.mjs';
import { load, problems } from '../../tools/check-data.mjs';
import { build } from '../../scripts/build-flows.mjs';

const data = load();
if (planted) data.gaps.pop();
ok(!problems(data).length, problems(data).join('; '));
ok(!build(root, true).length, 'committed flow files match a fresh build');
for (const [what, breakIt, want] of [
  ['a missing field', (d) => delete d.gaps[0].why, /missing why/],
  ['a duplicate id', (d) => d.gaps.push(d.gaps[0]), /duplicate id/],
  ['a missing path', (d) => { d.index.faq = 'nope.json'; }, /does not exist/],
  ['a changed quote', (d) => { d.gaps[0].quote = 'never written'; }, /not in documents/],
  ['a limit without a gap', (d) => d.gaps.shift(), /no gap entry/],
  ['a missing flow', (d) => { d.flows.setup = ''; }, /flow setup/],
  ['a link in a flow', (d) => { d.flows.setup += '\nA --> Z[see https://example.com]'; }, /external link/],
  ['an unknown command', (d) => { d.scenarios[0].command = 'npx niyamsutra teleport'; }, /not a command/],
  ['an unknown exit code', (d) => { d.flows.results += '\nA -->|exit 7| B'; }, /exit 7/],
]) {
  const bad = load();
  breakIt(bad);
  ok(problems(bad).some((p) => want.test(p)), `the check reports ${what}`);
}
ok(fs.readFileSync(root + '/documents/gaps.html', 'utf8').includes('flows/results.svg'), 'the website shows the gaps and flows');

// one project for all scenarios (an install is slow); the one that makes a branch runs last. Not needed to fail a planted run.
if (!planted) {
  const f = fixtureRepo();
  try {
    for (const s of load().scenarios.sort((a) => (a.fixture === 'untested-change' ? 1 : -1))) {
      if (s.fixture === 'untested-change') { f.git('checkout', '-qb', 'feat/x'); f.put('src/a.js', 'export const a = 1;\n'); f.git('add', '-A'); f.git('commit', '-qm', 'feat: a'); }
      const args = s.command.split(' ').slice(2).map((a) => a.replace(/"/g, '')).join(' ').replace('Your Name', 'Pat').split(' ');
      const env = s.fixture === 'agent-shell' ? { NIYAMSUTRA_HUMAN: '', CLAUDECODE: '1' } : {};
      const r = args[0] === 'scan' ? f.run(process.execPath, [root + '/scan.mjs', '.']) : f.run(process.execPath, ['.niyamsutra/scripts/niyamsutra.mjs', ...args], env);
      ok(r.status === s.exit, `${s.id}: ${s.command} exits ${s.exit}, got ${r.status}`);
    }
  } finally { f.remove(); }
}
done('data-pack');
