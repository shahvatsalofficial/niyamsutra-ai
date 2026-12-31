#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Tells IndexNow search engines which pages exist, after a deploy. Report only: always exits 0. --dry-run sends nothing.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const KEY = 'b7e4c19a5d2f48c3a6e0f1d94b8a72c5'; // public by design: the site serves it to prove who sent the ping

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const site = 'https://shahvatsalofficial.github.io/niyamsutra-ai/';
  const urlList = [...fs.readFileSync(new URL('../../documents/sitemap.xml', import.meta.url), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  if (process.argv.includes('--dry-run')) console.log(`indexnow: would send ${urlList.length} URLs`);
  else {
    try {
      const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ host: new URL(site).host, key: KEY, keyLocation: `${site}${KEY}.txt`, urlList }), signal: AbortSignal.timeout(20000) });
      console.log(`indexnow: ${urlList.length} URLs, HTTP ${r.status}`);
    } catch (e) { console.log(`indexnow: NOT_RUN (${e.message})`); }
  }
}
