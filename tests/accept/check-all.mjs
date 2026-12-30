// check:all covers everything the pull request workflows run.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';
import { STEPS, uncovered } from '../../tools/check-all.mjs';

const extra = folder({ '.github/workflows/a.yml': 'on: [pull_request]\njobs:\n  a:\n    steps:\n      - run: |\n          node tools/check-links.mjs\n          node tools/not-in-check-all.mjs\n      - uses: some/linter@0000000000000000000000000000000000000000\n' });
const found = uncovered(planted ? extra : root);
ok(!found.length, `every workflow check is in check:all: ${found.join('; ')}`);
ok(uncovered(extra).length === 2, 'an extra command and an extra action are both reported');
for (const s of STEPS) ok(fs.existsSync(path.join(root, s)), `${s} exists`);
done('check-all');
