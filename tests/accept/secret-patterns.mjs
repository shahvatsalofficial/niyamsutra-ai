// One fake value per provider, built at run time so no realistic key is committed.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ok, done, docs, planted, root } from './_lib.mjs';
import { SECRETS } from '../../payload/scripts/gate.mjs';
import { match } from '../../payload/scripts/secrets.mjs';

const r = (n, set = 'aB3dE5gH7jK9mN1pQ') => Array.from({ length: n }, (_, i) => set[(i * 7 + 3) % set.length]).join('');
const hex = (n) => r(n, 'a1b2c3d4e5f60789');
const up = (n) => r(n, 'ABCD2EFGH3JKLM4');
const j = (...p) => p.join('');
const BAD = {
  'aws-access-key': j('AK', 'IA', up(16)), 'aws-temp-key': j('AS', 'IA', up(16)),
  'private-key': j('-----BEGIN ', 'RSA PRIVATE KEY-----'),
  'github-token': j('gh', 'p_', r(36)), 'github-fine-grained': j('github_', 'pat_', r(60)), 'gitlab-token': j('glp', 'at-', r(20)),
  'slack-token': j('xo', 'xb-', r(24)), 'slack-webhook': j('https://hooks.', 'slack.com/services/T', up(8), '/B', up(8), '/', r(24)),
  'discord-webhook': j('https://discord.', 'com/api/webhooks/', '123456789012345678/', r(68)),
  'google-api-key': j('AI', 'za', r(35)), 'google-oauth-secret': j('GOC', 'SPX-', r(28)),
  'stripe-live-key': j('sk_', 'live_', r(24)), 'stripe-webhook-secret': j('wh', 'sec_', r(32)),
  'sendgrid-key': j('S', 'G.', r(22), '.', r(43)), 'twilio-key': j('S', 'K', hex(32)), 'huggingface-token': j('h', 'f_', r(34)),
  'pypi-token': j('pypi-', 'AgEIcHlwaS5vcmc', r(60)), 'npm-token': j('np', 'm_', r(36)), 'shopify-token': j('shp', 'at_', hex(32)),
  'databricks-token': j('da', 'pi', hex(32)), 'digitalocean-token': j('dop', '_v1_', hex(64)),
  'anthropic-key': j('sk-', 'ant-api03-', r(60)), 'openai-style-key': j('s', 'k-', r(40)),
  jwt: j('ey', 'J', r(16), '.ey', 'J', r(16), '.', r(16)),
  'url-credentials': j('postgres://app:', r(16), '@db.internal.example/x'),
  'azure-storage-key': j('Account', 'Key=', r(40), '=='), 'bearer-token': j('Authorization: ', 'Bearer ', r(32)),
  'xml-password': j('<password>', r(14), '</password>'), 'hardcoded-credential': j('password = "', 'correcthorsebattery', '"'),
  'credential-assignment': j('access_key: ', r(20), ','), 'yaml-password': j('  password: ', 'SuperSecretPass'),
  'unquoted-assignment': j('export DB_PASSWORD=', 'correcthorsebattery'),
};
const CLEAN = [
  'API_KEY=YOUR_API_KEY_HERE', 'password: <your password>', 'password: changeme123', 'token: ${{ secrets.GITHUB_TOKEN }}', 'const key = process.env.API_KEY;',
  'id: 550e8400-e29b-41d4-a716-446655440000', 'commit 3d3c42e5aac5ba805825da76410c181273ba90b1', 'uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7',
  '"integrity": "sha512-' + r(86) + '=="', 'resolved "https://registry.npmjs.org/a/-/a-1.0.0.tgz#' + hex(40) + '"', 'sha256:' + hex(64),
  'password: string', 'token: Optional[str]', 'secretName: my-app-tls', 'passwordField: inputPassword', 'password_reset_url: /account/reset', 'Authorization: Bearer <token>',
  'Authorization: Bearer YOUR_ACCESS_TOKEN_HERE', '<password>${DB_PASSWORD}</password>', 'postgres://user:<password>@host/db', 'sk-your-key-here', 'ghp_xxxx', 'DB_PASSWORD=',
];
const rules = planted ? SECRETS.filter((s) => s[3].id !== 'gitlab-token') : SECRETS;
const hit = (line) => rules.find(([, re, v]) => { const m = re.exec(line); return m && (!v || v(m, line)); });
for (const [id, value] of Object.entries(BAD)) ok(hit(value)?.[3].id === id, `${id} detected with its own id (got ${hit(value)?.[3].id || 'nothing'})`);
for (const s of SECRETS) ok(BAD[s[3].id], `rule ${s[3].id} has a fixture`);
for (const line of CLEAN) ok(!match(line), `clean line not flagged: ${line.slice(0, 60)} (${match(line)?.[3].id})`);
const cli = spawnSync(process.execPath, [path.join(root, 'payload/scripts/niyamsutra.mjs'), 'secrets', 'test'], { input: BAD['github-token'], encoding: 'utf8', cwd: root });
ok(cli.status === 1 && cli.stdout.includes('github-token') && !cli.stdout.includes(BAD['github-token'].slice(0, 8)), 'secrets test names the rule and prints at most 4 characters');
docs('Detected key types', '10-security-and-privacy');
done('secret-patterns');
