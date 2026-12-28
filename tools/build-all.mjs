// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Runs every builder in the only order that works. Stops at the first failure.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ORDER = ['build-tool-docs', 'build-complete-guide', 'build-scan-doc', 'build-audit-doc', 'build-ready', 'build-plugin', 'build-samples', 'build-site'];

for (const name of ORDER) {
  const r = spawnSync(process.execPath, [path.join(TOOLS, name + '.mjs')], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`build-all: ${name} failed`);
    process.exit(r.status ?? 1);
  }
}
