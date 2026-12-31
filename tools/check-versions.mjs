// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The release version is the same everywhere it is written. Usage: node tools/check-versions.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const read = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
const want = JSON.parse(read('package.json') || '{}').version;
const found = {
  'payload/VERSION': read('payload/VERSION').trim(),
  VERSION: read('VERSION').trim(),
  'CHANGELOG.md': read('CHANGELOG.md').match(/^## \[(\d[^\]]*)\]/m)?.[1],
  'CITATION.cff': read('CITATION.cff').match(/^version:\s*["']?([^\s"']+)/m)?.[1],
};
const bad = Object.entries(found).filter(([, v]) => v !== want);
for (const [f, v] of bad) console.log(`${f}: ${v || 'no version'}, package.json: ${want}`);
console.log(`versions: ${bad.length ? 'differ' : `all ${want}`}`);
process.exit(bad.length || !want ? 1 : 0);
