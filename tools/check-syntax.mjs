// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Syntax check of every .mjs file, all in one Node process (one process per file takes minutes on Windows). Works in cmd, PowerShell and bash. Usage: node tools/check-syntax.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// vm.SourceTextModule parses without running; it needs a flag, so start again with it
if (!vm.SourceTextModule) {
  const again = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true });
  process.exit(again.status ?? 1);
}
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
  try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { identifier: f }); }
  catch (e) { bad++; console.log(e.stack); }
}
console.log(`syntax: ${files.length} files, ${bad} broken`);
process.exit(bad || !files.length ? 1 : 0);
