// The composite action's work: install the kit if the project has none, run one check, publish the result.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = process.env;
const mode = env.INPUT_MODE || 'gate', failOn = env.INPUT_FAIL_ON || 'fail', dir = path.resolve(env.INPUT_DIRECTORY || '.');
if (!['gate', 'security'].includes(mode) || !['fail', 'warn', 'never'].includes(failOn)) { console.error('mode is gate or security; fail-on is fail, warn or never'); process.exit(2); }
const run = (args, opts = {}) => spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
const cli = path.join(dir, '.niyamsutra/scripts/niyamsutra.mjs');
if (!fs.existsSync(cli)) {
  const i = run([path.join(kit, 'install.mjs'), dir, '--single', '--quiet', '--no-hooks', '--no-git-config', '--no-ci', '--tools=agents']);
  if (i.status !== 0) { console.error(i.stdout + i.stderr); process.exit(2); }
}
const r = run([cli, mode, '--fast', '--json', '--sarif']);
console.log(r.stdout + r.stderr);
const json = path.join(dir, '.niyamsutra/reports', mode + '.json');
if (!fs.existsSync(json)) { console.error('no result was written: NOT_RUN'); process.exit(2); }
const { counts, results } = JSON.parse(fs.readFileSync(json, 'utf8'));
const cell = (s) => String(s).replace(/[|\r\n]+/g, ' ').slice(0, 200);
const summary = `## NiyamSutra ${mode}: ${counts.fail} fail, ${counts.warn} warn, ${counts.pass} pass, ${counts.skip} not run\n\n` +
  (results.filter((x) => x.status === 'fail' || x.status === 'warn').map((x) => `- **${x.status.toUpperCase()}** ${cell(x.name)}: ${cell(x.detail)}`).join('\n') || 'No finding.') + '\n';
const out = (file, text) => file && fs.appendFileSync(file, text);
out(env.GITHUB_STEP_SUMMARY, summary);
fs.writeFileSync(path.join(dir, '.niyamsutra/reports/summary.md'), summary);
out(env.GITHUB_OUTPUT, `fail=${counts.fail}\nwarn=${counts.warn}\nsarif=${path.join(dir, '.niyamsutra/reports', mode + '.sarif')}\nsummary=${path.join(dir, '.niyamsutra/reports/summary.md')}\n`);
process.exit(failOn !== 'never' && (counts.fail || (failOn === 'warn' && counts.warn)) ? 1 : 0);
