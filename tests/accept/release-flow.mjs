// Publishing: dry run on pull requests, install smoke test after publish, catch-up after a bot merge.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { leaks, smoke, missing, FLOWS } from '../../tools/publish-check.mjs';

const read = (f) => fs.readFileSync(path.join(root, '.github/workflows', f), 'utf8').replace(/\r/g, '');
ok(leaks(['bin/x.mjs', planted ? 'payload/ok.txt' : 'payload/.env']).length === 1, 'a planted .env in the packed list fails');
ok(!leaks(['.env.example', 'payload/scripts/keys.mjs']).length, 'examples and code are fine');
let calls = 0;
ok(await smoke('1.2.3', () => (++calls < 3 ? '' : '1.2.3\n'), 0) && calls === 3, 'the smoke test retries while the registry catches up');
ok(!(await smoke('1.2.3', () => '1.2.2', 0, 2)), 'a wrong version fails the smoke test');
const run = (f) => ({ path: `.github/workflows/${f}` });
ok(missing([]).join() === FLOWS.join(), 'a head with no runs gets all push workflows');
ok(!missing([run('ci.yml')]).length, 'a head with a CI run is left alone, so each starts once');
for (const f of FLOWS) ok(/^ {2}workflow_dispatch:/m.test(read(f)), `${f} can be started`);
const release = read('release.yml');
ok(/node tools\/publish-check\.mjs smoke/.test(release) && /if: failure\(\)[\s\S]*gh issue create[\s\S]*npm deprecate/.test(release), 'a failed smoke test opens an issue with the deprecate command');
ok(/npm view "niyamsutra@\$v" version/.test(release), 'a version already on npm is not published');
ok(/run: node tools\/publish-check\.mjs\n/.test(read('ci.yml')), 'pull requests run the dry run');
docs('Publishing needs a green gate', '13-ci-cd-and-releases');
done('release-flow');
