// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// node --check on every .mjs file. Works in cmd, PowerShell and bash. Usage: node tools/check-syntax.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && !['node_modules', '.git'].includes(e.name) && p !== path.join(root, 'ready')) walk(p);
    else if (e.isFile() && e.name.endsWith('.mjs')) files.push(p);
  }
};
walk(root);
let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.log(r.stderr); }
}
console.log(`syntax: ${files.length} files, ${bad} broken`);
process.exit(bad || !files.length ? 1 : 0);
