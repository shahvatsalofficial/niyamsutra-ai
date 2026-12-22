// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Fills the per-tool tables of Getting Started and the User Guide from payload/scripts/toolcalls.mjs (the single source).
// Run by build-ready.mjs. Safe to re-run: content between the markers is replaced.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { TOOL_CALLS, TOOL_ORDER, callFor } = await import(pathToFileURL(path.join(KIT, 'payload/scripts/toolcalls.mjs')).href);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const between = (s, b, e, inner, file) => {
  const i = s.indexOf(b), j = s.indexOf(e);
  if (i < 0 || j < i) throw new Error(`${file}: markers ${b} / ${e} not found`);
  return s.slice(0, i + b.length) + '\n' + inner + '\n' + s.slice(j);
};

// ---- Getting Started ----
{
  const f = path.join(KIT, 'payload/docs/getting-started.html');
  let s = fs.readFileSync(f, 'utf8');
  // 1. the clickable tool tabs (JS array). Calls become functions of the skill name.
  const fn = (tpl) => 'function (s) { return ' + tpl.split('{S}').map((p) => JSON.stringify(p)).join(' + s + ') + '; }';
  const arr = '  var TOOLS = [\n' + TOOL_ORDER.map((id) => { const t = TOOL_CALLS[id]; return `    [${JSON.stringify(t.label)}, ${JSON.stringify(t.files)}, ${fn(t.call)}, ${JSON.stringify(t.tip)}, ${JSON.stringify(id)}]`; }).join(',\n') + '\n  ];';
  s = between(s, '/*TOOLS:BEGIN*/', '/*TOOLS:END*/', arr, 'getting-started');
  // 2. static table: install and call per tool
  const rows = TOOL_ORDER.map((id) => { const t = TOOL_CALLS[id]; return `<tr><td><b>${esc(t.label)}</b></td><td><code>node install.mjs PROJECT --tools=${id}</code></td><td><code>${esc(callFor(id, 'niyamsutra-workflow'))}</code></td><td><code>${esc(t.files)}</code></td></tr>`; }).join('\n');
  s = between(s, '<!--TOOLTABLE:BEGIN-->', '<!--TOOLTABLE:END-->', '<table><tr><th>Your tool</th><th>Install only this tool</th><th>Start a ticket (after install)</th><th>Files it uses</th></tr>\n' + rows + '\n</table>', 'getting-started');
  fs.writeFileSync(f, s);
}

// ---- User Guide ----
{
  const f = path.join(KIT, 'payload/docs/user-guide.html');
  let s = fs.readFileSync(f, 'utf8');
  const rows = TOOL_ORDER.map((id) => { const t = TOOL_CALLS[id]; return `<tr><td>${esc(t.label)}</td><td><code>${esc(t.files)}</code><br>${esc(t.tip)}</td><td><code>${esc(callFor(id, 'niyamsutra-testgen'))}</code><br><span class="mut">install: <code>--tools=${id}</code></span></td></tr>`; }).join('\n');
  s = between(s, '<!--TOOLS:BEGIN-->', '<!--TOOLS:END-->', rows, 'user-guide');
  fs.writeFileSync(f, s);
}
console.log('tool tables written from toolcalls.mjs (' + TOOL_ORDER.length + ' tools)');
