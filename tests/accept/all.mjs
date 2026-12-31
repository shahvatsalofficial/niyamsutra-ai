// Every acceptance script must pass, and must fail when the product is broken on purpose.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
let bad = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mjs') && x !== 'all.mjs' && !x.startsWith('_')).sort()) {
  const run = (...args) => spawnSync(process.execPath, [path.join(dir, f), ...args], { encoding: 'utf8' });
  const good = run(), broken = run('--planted-bad');
  console.log(`${good.status === 0 && broken.status === 1 ? 'ok  ' : 'FAIL'} ${f}`);
  if (good.status !== 0) console.log(good.stdout + good.stderr);
  if (broken.status !== 1) console.log(`${f} --planted-bad must exit 1, got ${broken.status}\n${broken.stdout}${broken.stderr}`);
  if (good.status !== 0 || broken.status !== 1) bad++;
}
process.exit(bad ? 1 : 0);
