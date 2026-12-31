// SPDX-License-Identifier: Apache-2.0
// Report only: says which gap issue links are missing or no longer answer. Never opens or edits an issue.
import fs from 'node:fs';

for (const g of JSON.parse(fs.readFileSync(new URL('../data/gaps.json', import.meta.url), 'utf8'))) {
  if (!/^https:\/\/github\.com\//.test(g.issue)) { console.log(`${g.id}: ${g.issue}`); continue; }
  const status = await fetch(g.issue, { method: 'HEAD', signal: AbortSignal.timeout(20_000) }).then((r) => r.status, () => 'NOT_AVAILABLE');
  console.log(`${g.id}: ${status}`);
}
