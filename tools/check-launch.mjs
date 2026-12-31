// SPDX-License-Identifier: Apache-2.0
// Fails when a launch draft has a banned word or a number the repository does not back.
// Usage: node tools/check-launch.mjs [file.md ...]   (default: launch/*.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
export const BANNED = /\b(best|number (?:1|one)|no\. ?1|fastest|leading|revolutionary|game[- ]chang\w*|guarantee[ds]?|unbreakable|world[- ]class|ultimate|most popular)\b|#1\b|\b100 ?%/gi;

// shortcut: a number is accepted wherever it stands; tie numbers to their claim if drafts grow past a few facts
export function allowed() {
  const facts = json('documents/facts.json'), bench = json('benchmarks/results.json');
  return new Set([facts.version, facts.aiToolsBuiltIn, facts.skills, facts.agentRoles, facts.npmDependencies, 22, '2.0', ...Object.values(bench.total)].map(String));
}

export function problems(text, ok = allowed()) {
  const out = (text.match(BANNED) || []).map((w) => `banned word: ${w}`);
  const prose = text.replace(/https?:\/\/\S+/g, ' ').replace(/^\s*\d+\. /gm, ' ');
  for (const [n] of prose.matchAll(/\d+(?:\.\d+)*/g)) if (!ok.has(n)) out.push(`number without proof: ${n}`);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const files = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(path.join(ROOT, 'launch')).filter((f) => f.endsWith('.md')).map((f) => path.join(ROOT, 'launch', f));
  let bad = files.length ? 0 : 1;
  for (const f of files) for (const p of problems(fs.readFileSync(f, 'utf8'))) { console.log(`FAIL ${path.basename(f)}: ${p}`); bad++; }
  console.log(`${files.length} drafts, ${bad} problem(s)`);
  process.exit(bad ? 1 : 0);
}
