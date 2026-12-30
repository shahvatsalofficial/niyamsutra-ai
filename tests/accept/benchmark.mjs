// results.json is complete, adds up, can be reproduced, and the published numbers are the ones in it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { CASES } from '../../benchmarks/cases.mjs';
import { summarise, block, DOC, MARKERS } from '../../benchmarks/report.mjs';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const res = read(path.join(root, 'benchmarks/results.json'));
// broken on purpose: a case that did not run, while the totals still count it
if (planted) res.cases.find((c) => c.result === 'caught').result = 'NOT_RUN';

ok(res.cases.length >= 50 && same(res.cases.map((c) => [c.id, c.name]), CASES.map((c) => [c.id, c.name])), 'at least 50 cases, the same list as cases.mjs');
ok(same({ total: res.total, categories: res.categories }, summarise(res.cases)), 'the numbers are the sum of the case rows');
ok(res.total.not_run === 0, 'every case ran');
ok(res.date && res.os && res.commit && res.tools.niyamsutra, 'date, OS, commit and version are recorded');
const doc = fs.readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
const published = MARKERS.exec(doc)?.[0];
ok(published && published === `<!-- benchmark:start -->\n${block(res)}\n<!-- benchmark:end -->`, 'the published numbers in 14-testing-and-proof.md equal results.json (node benchmarks/run.mjs --write-doc)');

// The whole run takes minutes (npm run benchmark, then compare results.json); here the first gate cases and every guard and agent-scan case are rerun.
if (!planted) {
  const fast = CASES.filter((c) => c.via !== 'gate').map((c) => Number(c.id.slice(1)));
  const again = path.join(os.tmpdir(), `ns-bench-again-${process.pid}.json`);
  const bench = (range) => spawnSync(process.execPath, [path.join(root, 'benchmarks/run.mjs'), '--ids', range, '--out', again], { encoding: 'utf8' });
  const sizes = [];
  const r = [`1-4`, `${Math.min(...fast)}-${Math.max(...fast)}`].map((range) => {
    const x = bench(range);
    if (x.status === 0) { const two = read(again); for (const row of two.cases) if (row.result !== 'NOT_RUN') ok(same(row, res.cases.find((c) => c.id === row.id)), 'a rerun gives the same result: ' + row.name); sizes.push(two.install); fs.rmSync(again); }
    return x;
  });
  ok(sizes.length === 2 && same(sizes[0], sizes[1]), 'two reruns give the same install size and file count: ' + JSON.stringify(sizes));
  ok(r.every((x) => x.status === 0), 'the benchmark reruns: ' + r.map((x) => x.stderr).join(''));
}
done('benchmark');
