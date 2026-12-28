// Table of commands: every risky one asks or denies, every everyday one passes.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { classify } from '../../payload/scripts/guard.mjs';
import corpus from './guard-corpus.json' with { type: 'json' };

const tmp = path.join(root, 'tests', 'accept', '.tmp-guard');
fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, 'wipe.sql'), 'SELECT 1;\nDELETE FROM users;\n');
fs.writeFileSync(path.join(tmp, 'ok.sql'), 'SELECT * FROM users WHERE id = 1;\n');
fs.writeFileSync(path.join(tmp, 'big.sql'), '-- x\n'.repeat(60000));
const at = (c) => c.replaceAll('{tmp}', 'tests/accept/.tmp-guard');
const level = (c) => (planted && c.startsWith('git --git-dir') ? null : classify(at(c))?.level || null);
try {
  for (const c of corpus.risky) ok(level(c), 'asks or denies: ' + c);
  for (const c of corpus.safe) ok(!level(c), 'allows: ' + c + ' (' + classify(at(c))?.why + ')');
  ok(corpus.safe.length >= 100, 'at least 100 safe commands in the corpus, have ' + corpus.safe.length);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
docs('What the command guard blocks', '09-quality-gate-and-approvals');
done('guard-bypass');
