// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// The site's colours, read from the one token file. A theme value is a brand colour name or a colour of its own.
import fs from 'node:fs';
const t = JSON.parse(fs.readFileSync(new URL('../../documents/brand/brand-tokens.json', import.meta.url), 'utf8'));
const hex = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, t.colors[v] ?? v]));
export const colors = t.colors;
export const light = hex(t.theme.light), dark = hex(t.theme.dark), fixed = hex(t.theme.fixed);
export const status = { light: hex(t.theme.status.light), dark: hex(t.theme.status.dark) };
export const diagram = { light: hex(t.theme.diagram.light), dark: hex(t.theme.diagram.dark) };
export const vars = (o) => Object.entries(o).map(([k, v]) => `--${k}: ${v};`).join(' ');
