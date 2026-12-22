// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// 1.5.x -> 1.6.0: new config defaults. Safe to run twice. Nothing is removed.
import fs from 'node:fs';
import path from 'node:path';

export async function migrate({ root, log }) {
  const f = path.join(root, '.niyamsutra', 'niyamsutra.config.json');
  if (!fs.existsSync(f)) return;
  const j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
  if (!j.guard || typeof j.guard !== 'object') {
    j.guard = { careful: true };
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
    log('guard.careful = true (asks before destructive commands; turning it off is a person\'s decision)');
  }
}
