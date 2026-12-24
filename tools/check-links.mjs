// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Fails when a page of the website links to a file or a #section that does not exist. No network, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../documents');
const pages = fs.readdirSync(DOCS, { recursive: true }).filter((f) => f.endsWith('.html')).map((f) => path.join(DOCS, f));
const bad = [];
let links = 0;
for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8').replace(/<(script|style|pre)\b[\s\S]*?<\/\1>/g, '');
  for (const [, href] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    if (/^([a-z]+:|\/\/)/i.test(href)) continue; // other sites, mailto:, data:
    links++;
    const [file, hash] = href.split('#');
    let target = file ? path.resolve(path.dirname(page), decodeURI(file.split('?')[0])) : page;
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    if (!fs.existsSync(target)) bad.push(`${path.relative(DOCS, page)}: missing ${href}`);
    else if (hash && target.endsWith('.html') && !fs.readFileSync(target, 'utf8').includes(`id="${hash}"`)) bad.push(`${path.relative(DOCS, page)}: no section ${href}`);
  }
}
for (const b of bad) console.log(b);
console.log(`${pages.length} pages, ${links} local links, ${bad.length} broken`);
process.exit(bad.length || !links ? 1 : 0);
