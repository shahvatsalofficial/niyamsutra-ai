// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Coverage floor with node's own coverage (Node 22.8+). Only files the tests load are counted.
// Never lower FLOOR; raise it when the numbers rise. Usage: node tools/check-coverage.mjs [folder test-file...]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const FLOOR = { lines: 48, branches: 74, functions: 37 };
// shortcut: only the fast acceptance checks that import payload code; add more when the self-test is fast (OSC-1866)
const TESTS = ['secret-patterns', 'cloud-rules', 'guard-bypass', 'ai-app-rules', 'faq', 'eol-radar'].map((n) => `tests/accept/${n}.mjs`);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, ...tests] = process.argv.slice(2);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--experimental-test-coverage',
    `--test-coverage-include=${dir ? '**/*.mjs' : 'payload/scripts/**/*.mjs'}`,
    ...Object.entries(FLOOR).map(([k, v]) => `--test-coverage-${k}=${v}`),
    ...(dir ? tests : TESTS),
  ], { cwd: path.resolve(dir || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), env, stdio: 'inherit' });
  process.exit(r.status === 0 ? 0 : 1);
}
