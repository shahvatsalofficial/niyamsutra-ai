// Every acceptance script must pass, and must fail when the product is broken on purpose.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
let bad = 0;
// --clean leaves out the planted-bad runs (local use only); --shard=i/n runs every n-th script (CI uses 2).
const clean = process.argv.includes('--clean');
const [k, n] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) || '1/1').split('/').map(Number);
const one = (f, args) => new Promise((done) => execFile(process.execPath, [path.join(dir, f), ...args], { encoding: 'utf8', maxBuffer: 64 << 20, windowsHide: true }, (e, stdout, stderr) => done({ status: e ? e.code : 0, stdout, stderr })));
const queue = fs.readdirSync(dir).filter((x) => x.endsWith('.mjs') && x !== 'all.mjs' && !x.startsWith('_')).sort().filter((x, i) => i % n === k - 1);
const only = process.argv.slice(2).filter((a) => a.endsWith('.mjs'));
if (only.length) queue.splice(0, queue.length, ...queue.filter((x) => only.includes(x)));
// side by side only for the local --clean run; CI stays one by one until every script is proven to share nothing; each script's clean and planted runs stay one after the other
await Promise.all(Array.from({ length: clean ? os.availableParallelism() : 1 }, async () => {
  for (let f; (f = queue.shift());) {
    const t0 = Date.now(), good = await one(f, []), broken = clean ? { status: 1 } : await one(f, ['--planted-bad']);
    console.log(`${good.status === 0 && broken.status === 1 ? 'ok  ' : 'FAIL'} ${f} ${Math.round((Date.now() - t0) / 1000)} s`);
    if (good.status !== 0) console.log(good.stdout + good.stderr);
    if (broken.status !== 1) console.log(`${f} --planted-bad must exit 1, got ${broken.status}\n${broken.stdout}${broken.stderr}`);
    if (good.status !== 0 || broken.status !== 1) bad++;
  }
}));
process.exit(bad ? 1 : 0);
