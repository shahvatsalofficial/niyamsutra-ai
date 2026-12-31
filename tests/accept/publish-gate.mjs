// npm and Pages publish only after a green gate on the same commit, also when started by hand.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { folder, tool } from './_fixture.mjs';

for (const [file, publish] of [['release.yml', 'release'], ['pages.yml', 'deploy']]) {
  let text = fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8').replace(/\r/g, '');
  if (planted) text = text.replace(/needs: (\[check, green\]|green)\n/, 'needs: check\n');
  const job = (name) => text.split(new RegExp(`^  ${name}:\\n`, 'm'))[1]?.split(/^  [\w-]+:\n/m)[0] || '';
  ok(/^  workflow_dispatch:/m.test(text), `${file} can be started by hand`);
  ok(/node tools\/gate\.mjs ci\.yml quality\.yml security\.yml codeql\.yml/.test(job('green')), `${file} judges the gate`);
  ok(!/continue-on-error/.test(job('green')), `${file} fails closed`);
  ok(/needs: (\[check, green\]|green)\n/.test(job(publish)) && !/always\(\)/.test(job(publish)), `${file}: ${publish} needs the green job`);
}
const red = JSON.stringify([{ name: 'ci.yml', result: 'failure' }]);
ok(tool('gate.mjs', '--fixture', path.join(folder({ 'r.json': red }), 'r.json')).status === 1, 'a red gate exits 1, so later jobs do not run');
docs('Publishing needs a green gate', '13-ci-cd-and-releases');
done('publish-gate');
