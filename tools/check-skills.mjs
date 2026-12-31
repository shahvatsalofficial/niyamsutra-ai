// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Every skill folder has a SKILL.md with a name and a description. Usage: node tools/check-skills.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const dir = path.join(root, 'payload/src/skills');
const skills = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const bad = [];
for (const s of skills) {
  const f = path.join(dir, s, 'SKILL.md');
  const head = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] : undefined;
  if (head === undefined) bad.push(`${s}: no SKILL.md with front matter`);
  else for (const k of ['name', 'description']) if (!new RegExp(`^${k}:[ \\t]*\\S`, 'm').test(head)) bad.push(`${s}: SKILL.md has no ${k}`);
}
for (const b of bad) console.log(b);
console.log(`skills: ${skills.length} folders, ${bad.length} problems`);
process.exit(bad.length || !skills.length ? 1 : 0);
