// Each repository setting turned off fails the check; --apply against a fixture sends nothing.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok, done, planted, root } from './_lib.mjs';
import { folder } from './_fixture.mjs';

const good = { secretScanning: 'enabled', pushProtection: 'enabled', privateReporting: true, defaultToken: 'read' };
const run = (s, ...a) => spawnSync(process.execPath, [path.join(root, 'tools/check-repo-settings.mjs'), '--fixture', path.join(folder({ 's.json': JSON.stringify(s) }), 's.json'), ...a], { encoding: 'utf8' });
ok(run(planted ? { ...good, pushProtection: 'disabled' } : good).status === 0, 'all on passes');
for (const [k, v] of Object.entries({ secretScanning: 'disabled', pushProtection: 'disabled', privateReporting: false, defaultToken: 'write' })) {
  const r = run({ ...good, [k]: v });
  ok(r.status === 1 && (r.stdout.match(/: OFF/g) || []).length === 1, `${k} off fails`);
  ok((run({ ...good, [k]: v }, '--apply').stdout.match(/would run: gh api/g) || []).length === 1, `${k}: --apply would fix only that one`);
}
ok(run({}).status === 1 && /NOT_RUN/.test(run({}).stdout), 'unreadable is NOT_RUN, not a pass');
done('repo-settings');
