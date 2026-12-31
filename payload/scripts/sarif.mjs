// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// One result model for --json and --sarif. A row is { id, name, status: fail|warn|pass|skip, detail }.
import path from 'node:path';
import { ASD, ROOT, write, safeOut } from './lib.mjs';

export const counts = (rows) => rows.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), { fail: 0, warn: 0, pass: 0, skip: 0 });
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// "file:12" mentions in a detail become line annotations
const places = (detail) => [...String(detail).matchAll(/(?:^|[\s;(])([\w@.\-/]+\.[A-Za-z0-9]+):(\d+)/g)].slice(0, 20).map((m) => ({ physicalLocation: { artifactLocation: { uri: m[1], uriBaseId: '%SRCROOT%' }, region: { startLine: Math.max(1, +m[2]) } } }));

export function toSarif(tool, rows) {
  const bad = rows.filter((r) => r.status === 'fail' || r.status === 'warn');
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'niyamsutra-' + tool, informationUri: 'https://github.com/shahvatsalofficial/niyamsutra-ai', rules: [...new Map(bad.map((r) => [r.id || slug(r.name), { id: r.id || slug(r.name), shortDescription: { text: r.name } }])).values()] } },
      results: bad.map((r) => ({ ruleId: r.id || slug(r.name), level: r.status === 'fail' ? 'error' : 'warning', message: { text: `${r.name}${r.detail ? ': ' + String(r.detail).slice(0, 900) : ''}` }, locations: places(r.detail).length ? places(r.detail) : [{ physicalLocation: { artifactLocation: { uri: '.niyamsutra', uriBaseId: '%SRCROOT%' }, region: { startLine: 1 } } }] })),
    }],
  };
}

// --json [file] and --sarif [file]; default place is .niyamsutra/reports
export function emit(a, tool, rows) {
  for (const kind of ['json', 'sarif']) {
    if (!a[kind]) continue;
    const out = a[kind] !== true ? safeOut(a[kind]) : path.join(ASD, 'reports', `${tool}.${kind}`);
    write(out, JSON.stringify(kind === 'json' ? { tool, counts: counts(rows), results: rows } : toSarif(tool, rows), null, 2) + '\n');
    console.log(`saved: ${path.relative(ROOT, out).split(path.sep).join('/')}`);
  }
}
