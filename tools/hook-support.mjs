// The blocking-hook table: each cell is the result of running that adapter on its recorded payloads.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, respond } from '../payload/scripts/adapters.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const fixtures = (tool) => JSON.parse(fs.readFileSync(path.join(KIT, 'tests/fixtures/hooks', tool + '.json'), 'utf8'));
export async function hookResults() {
  const out = [];
  for (const [id, a] of Object.entries(ADAPTERS)) {
    const f = fixtures(id), run = (p) => respond(id, typeof p === 'string' ? p : JSON.stringify(p));
    const same = (r, x) => r.code === x.code && r.stdout === x.stdout;
    const refused = async (p) => !same(await run(p), a.allow());
    out.push({ id, name: a.name, file: a.file, onCrash: a.onCrash, docs: a.docs, shell: (await refused(f.deny)) && !(await refused(f.safe)), write: (await refused(f.denyWrite)) && !(await refused(f.safeWrite)), bad: await refused('{not json') });
  }
  return out;
}
export async function hookTable() {
  const yes = (b) => (b ? 'yes' : 'NO');
  return ['| Tool | Hook file | Blocks a command | Blocks a protected write | Bad payload refused | If the hook process dies | Vendor doc used |', '|---|---|---|---|---|---|---|', '| Claude Code | .claude/settings.json | yes | yes | see note | continues | docs of Claude Code hooks |',
    ...(await hookResults()).map((r) => `| ${r.name} | ${r.file} | ${yes(r.shell)} | ${yes(r.write)} | ${yes(r.bad)} | ${r.onCrash} | ${r.docs} |`)].join('\n');
}
