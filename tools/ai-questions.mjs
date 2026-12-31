// SPDX-License-Identifier: Apache-2.0
// Manual run, report only. You ask the questions in a tool yourself; this keeps the record. It calls no service.
//   node tools/ai-questions.mjs --new <tool> <YYYY-MM-DD>   writes a blank record under launch/ai-runs/
//   node tools/ai-questions.mjs --report <record.json>      says which answers hold the expected words
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const launch = fileURLToPath(new URL('../launch/', import.meta.url));
const questions = JSON.parse(fs.readFileSync(path.join(launch, 'ai-questions.json'), 'utf8'));
const [mode, a, b] = process.argv.slice(2);

if (mode === '--new' && /^[\w.-]+$/.test(a || '') && /^\d{4}-\d\d-\d\d$/.test(b || '')) {
  const file = path.join(launch, 'ai-runs', `${b}-${a}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ tool: a, date: b, answers: Object.fromEntries(questions.map((q) => [q.id, ''])) }, null, 2) + '\n', { flag: 'wx' });
  console.log(`Ask these, paste each answer into ${file}\n${questions.map((q) => `${q.id}: ${q.question}`).join('\n')}`);
} else if (mode === '--report' && a) {
  const run = JSON.parse(fs.readFileSync(a, 'utf8'));
  for (const q of questions) {
    const answer = String(run.answers?.[q.id] || '').toLowerCase();
    console.log(`${!answer ? 'NOT_RUN' : q.expect.every((e) => answer.includes(e.toLowerCase())) ? 'found  ' : 'missing'} ${q.id}`);
  }
} else {
  console.log('usage: --new <tool> <YYYY-MM-DD> | --report <record.json>');
  process.exit(2);
}
