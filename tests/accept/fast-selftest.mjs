// The self-test stays fast: sharded in CI, every required PR job capped at 10 minutes, no test lost.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { units, shuffle, verify, FLOOR } from '../selftest-run.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '');
ok(FLOOR >= 853, 'the assertion floor did not shrink');
const parts = (k) => units().filter((u, i) => i % 2 === k).map((u) => ({ name: u.name, pass: 0, fail: 0 }));
const all = [{ units: parts(0) }, { units: parts(1) }];
all[0].units[0].pass = FLOOR;
ok(!verify(all).problems.length, 'two shards add up to the whole suite');
ok(verify([all[planted ? 1 : 0]]).problems.length > 0 && !planted, 'a missing shard fails');
const names = units().map((u) => u.name);
ok(shuffle(names, 7).join() === shuffle(names, 7).join() && shuffle(names, 7).join() !== names.join(), 'random order, same for the same seed');
const ci = read('.github/workflows/ci.yml');
const job = (id) => ci.match(new RegExp(`^  ${id}:\\n(?:(?:    .*)?\\n)+`, 'm'))?.[0] || '';
for (const id of ['package', 'selftest-shard', 'selftest', 'accept-shard', 'accept']) ok(Number(job(id).match(/timeout-minutes: (\d+)/)?.[1]) <= 10, `${id} is capped at 10 minutes`);
ok(Number(read('.github/workflows/codeql.yml').match(/timeout-minutes: (\d+)/)?.[1]) <= 10, 'code scanning is capped at 10 minutes');
ok(/name: full self-test \(\$\{\{ matrix\.os \}\}\)/.test(job('selftest')) && /if: always\(\)/.test(job('selftest')) && /selftest-run\.mjs --verify=/.test(job('selftest')), 'the required check keeps its name and adds up the shards');
ok(/--shard=\$\{\{ matrix\.shard \}\}\/2/.test(job('selftest-shard')), 'CI runs the shards');
ok(/all\.mjs --shard=\$\{\{ matrix\.shard \}\}\/2/.test(job('accept-shard')), 'CI runs acceptance in shards');
ok(/name: acceptance \(\$\{\{ matrix\.os \}\}, Node \$\{\{ matrix\.node \}\}\)/.test(job('accept')) && /if: always\(\)/.test(job('accept')) && /needs\.accept-shard\.result }}" = success/.test(job('accept')), 'the required checks keep their names and fail when a shard fails');
for (const f of ['.github/CODEOWNERS', '.github/pull_request_template.md']) ok(read(f).includes('@vatsalshah-ai'), `${f} names the reviewer`);
docs('Fast and full tests', '13-ci-cd-and-releases');
done('fast-selftest');
