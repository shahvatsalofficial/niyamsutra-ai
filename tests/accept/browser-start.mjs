// A slow machine gets time to start the browser; a program that quits is reported at once, with its exit code.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';
import { START_WAIT_MS } from '../../payload/scripts/browse.mjs';

ok(START_WAIT_MS >= (planted ? 600_000 : 60_000), 'a busy machine gets at least a minute');
const t = Date.now(), dir = folder({ 'a.txt': 'x' }); // its own state folder: never reuses a browser already running
const r = spawnSync(process.execPath, [path.join(root, 'payload/scripts/niyamsutra.mjs'), 'browse', 'goto', 'http://127.0.0.1:1/'], {
  cwd: dir, encoding: 'utf8', timeout: 40_000,
  env: { ...process.env, NIYAMSUTRA_ROOT: dir, NIYAMSUTRA_BROWSER: process.execPath },
});
ok(/did not start \(it quit with exit code \d+\)/.test(r.stdout + r.stderr), 'a program that is no browser is reported with its exit code');
ok(Date.now() - t < 30_000, 'and without waiting out the full minute');
done('browser-start');
