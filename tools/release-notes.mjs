#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Prints the GitHub release notes for payload/VERSION from CHANGELOG.md. Exit 1 = no entry for that version.
// --version=X.Y.Z and --changelog=file override the defaults.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => process.argv.find((x) => x.startsWith(`--${n}=`))?.slice(n.length + 3);
const version = arg('version') || fs.readFileSync(path.join(root, 'payload/VERSION'), 'utf8').trim();
const log = fs.readFileSync(arg('changelog') || path.join(root, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
const section = log.split(/^## /m).find((s) => s.startsWith(`[${version}]`)) || '';
const [head, ...rest] = section.split('\n');
const body = rest.join('\n').trim();
if (!body) { console.error(`CHANGELOG.md has no entry for ${version}`); process.exit(1); }
const date = /\d{4}-\d{2}-\d{2}/.exec(head)?.[0];
const { phrase } = JSON.parse(fs.readFileSync(path.join(root, '.github/repo-meta.json'), 'utf8'));
console.log(`NiyamSutra AI ${version}${date ? ` (${date})` : ''}: ${phrase} for AI coding agents.\n\n${body}`);
