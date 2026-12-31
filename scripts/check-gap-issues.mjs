// SPDX-License-Identifier: Apache-2.0
// Report only: says which gap issue links are missing or no longer answer. Never opens or edits an issue.
import fs from 'node:fs';

for (const g of JSON.parse(fs.readFileSync(new URL('../data/gaps.json', import.meta.url), 'utf8'))) {
  // the request is built from a fixed base and a number, never from the file's text
  const n = Number(/^https:\/\/github\.com\/shahvatsalofficial\/niyamsutra-ai\/issues\/(\d+)$/.exec(g.issue)?.[1]);
  if (!n) { console.log(`${g.id}: ${g.issue}`); continue; }
  const status = await fetch(`https://github.com/shahvatsalofficial/niyamsutra-ai/issues/${n}`, { method: 'HEAD', signal: AbortSignal.timeout(20_000) }).then((r) => r.status, () => 'NOT_AVAILABLE');
  console.log(`${g.id}: ${status}`);
}
