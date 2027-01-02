#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Runs the engine version this project pins, from the per-user cache. No network. No engine = blocked (exit 2).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// sits in .niyamsutra/, or at .niyamsutra/scripts/niyamsutra.mjs so that every existing path keeps working
const here = path.dirname(fileURLToPath(import.meta.url));
const home = path.basename(here) === 'scripts' ? path.dirname(here) : here;
const block = (why) => { process.stderr.write(`NiyamSutra: BLOCKED. ${why}\n`); process.exit(2); };

let version = '';
try { version = fs.readFileSync(path.join(home, 'VERSION'), 'utf8').trim(); } catch { /* reported below */ }
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version)) block('.niyamsutra/VERSION does not hold a version number.');
const entry = path.join(process.env.NIYAMSUTRA_ENGINES || path.join(os.homedir(), '.niyamsutra', 'engines'), version, 'scripts', 'niyamsutra.mjs');
if (!fs.existsSync(entry)) block(`Engine ${version} is not on this computer. Run once in your own terminal: npx niyamsutra@${version} engine`);
const r = spawnSync(process.execPath, [entry, ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, NIYAMSUTRA_HOME: home, NIYAMSUTRA_ROOT: process.env.NIYAMSUTRA_ROOT || path.dirname(home) } });
process.exit(r.status ?? 2);
