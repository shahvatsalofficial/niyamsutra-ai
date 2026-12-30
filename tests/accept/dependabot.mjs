// dependabot.yml schema, pinned actions and images, an update path for images, and the settings check (recorded answers).
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, planted, root } from './_lib.mjs';
import { folder, tool } from './_fixture.mjs';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const real = {
  '.github/dependabot.yml': read('.github/dependabot.yml'),
  '.github/actionlint/Dockerfile': read('.github/actionlint/Dockerfile'),
  '.github/workflows/a.yml': 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1\n',
};
const change = (f, fn) => folder({ ...real, [f]: fn(real[f]) });
const bad = {
  'unpinned action': change('.github/workflows/a.yml', (s) => s + '      - uses: actions/setup-node@v4\n'),
  'image with no update path': change('.github/workflows/a.yml', (s) => s + `      - uses: docker://a/b@sha256:${'a'.repeat(64)}\n`),
  'image with no digest': change('.github/actionlint/Dockerfile', () => 'FROM rhysd/actionlint:latest\n'),
  'Dockerfile folder not watched': change('.github/dependabot.yml', (s) => s.replace('/.github/actionlint', '/elsewhere')),
  'npm ecosystem': change('.github/dependabot.yml', (s) => s.replace('package-ecosystem: docker', 'package-ecosystem: npm')),
  'major grouped': change('.github/dependabot.yml', (s) => s.replace('[minor, patch]', '[major, minor, patch]')),
  'no cooldown': change('.github/dependabot.yml', (s) => s.replace('default-days: 7', 'default-days: 1')),
  'broken YAML': change('.github/dependabot.yml', (s) => s + '   stray\n'),
};
const here = tool('check-pins.mjs', planted ? bad['unpinned action'] : root);
ok(here.status === 0, `check-pins passes on this repository: ${here.stdout}`);
for (const [name, dir] of Object.entries(bad)) ok(tool('check-pins.mjs', dir).status === 1, `check-pins fails: ${name}`);

const answers = (o) => path.join(folder({ 's.json': JSON.stringify(o) }), 's.json');
const settings = (o) => tool('check-dependabot-settings.mjs', '--fixture', answers(o)).status;
ok(settings({ alerts: true, securityUpdates: true }) === 0, 'settings on');
ok(settings({ alerts: true, securityUpdates: false }) === 1, 'settings off');
ok(settings({ alerts: null, securityUpdates: null }) === 1, 'settings unreadable is not a pass');
done('dependabot');
