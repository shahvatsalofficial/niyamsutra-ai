// Database and cloud rule packs: each rule has a planted-bad and a clean case; no files means NOT_APPLICABLE.
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { dbScan, RULES as DB_RULES } from '../../payload/scripts/rules/db.mjs';
import { cloudScan, RULES as CLOUD_RULES } from '../../payload/scripts/rules/cloud.mjs';

const DB = {
 "drop-object": [
  "m/1.sql",
  "DROP TABLE users;",
  "CREATE TABLE users (id int);"
 ],
 "truncate": [
  "m/2.sql",
  "TRUNCATE TABLE logs;",
  "SELECT truncate(price, 2) FROM items;"
 ],
 "delete-without-where": [
  "src/a.js",
  "db.query('DELETE FROM users')",
  "db.query('DELETE FROM users WHERE id = $1', [id])"
 ],
 "update-without-where": [
  "q.sql",
  "UPDATE users SET active = 0;",
  "UPDATE users SET active = 0 WHERE id = 1;"
 ],
 "index-locks-writes": [
  "migrations/3.sql",
  "CREATE INDEX i ON big (a);",
  "CREATE INDEX CONCURRENTLY i ON big (a);"
 ],
 "not-null-without-default": [
  "4.sql",
  "ALTER TABLE t ADD COLUMN c int NOT NULL;",
  "ALTER TABLE t ADD COLUMN c int NOT NULL DEFAULT 0;"
 ],
 "plaintext-password-column": [
  "5.sql",
  "CREATE TABLE u (\n  password varchar(50)\n);",
  "CREATE TABLE u (\n  password_hash varchar(100)\n);"
 ],
 "orm-drop": [
  "app/migrations/0002.py",
  "operations = [migrations.RemoveField(model_name=\"u\", name=\"x\")]",
  "operations = [migrations.AddField(model_name=\"u\", name=\"x\")]"
 ],
 "mongo-wipe": [
  "src/m.js",
  "await db.users.deleteMany({})",
  "await db.users.deleteMany({ id })"
 ],
 "redis-flush": [
  "src/r.js",
  "await redis.flushall()",
  "await redis.del(key)"
 ],
 "dynamodb-delete-table": [
  "src/d.ts",
  "import { DeleteTableCommand } from \"@aws-sdk/client-dynamodb\"; new DeleteTableCommand(x)",
  "import { GetItemCommand } from \"@aws-sdk/client-dynamodb\";"
 ],
 "public-database-bind": [
  "docker-compose.yml",
  "services:\n  db:\n    ports:\n      - \"5432:5432\"\n",
  "services:\n  db:\n    ports:\n      - \"127.0.0.1:5432:5432\"\n"
 ],
 "database-tls-off": [
  "app.env",
  "DATABASE_URL=postgres://h/db?sslmode=disable",
  "DATABASE_URL=postgres://h/db?sslmode=verify-full"
 ]
};
const CLOUD = {
 "public-bucket": [
  "a.tf",
  "resource \"aws_s3_bucket_acl\" \"b\" {\n  acl = \"public-read\"\n}",
  "resource \"aws_s3_bucket_acl\" \"b\" {\n  acl = \"private\"\n}"
 ],
 "public-blob": [
  "b.tf",
  "resource \"azurerm_storage_account\" \"s\" {\n  allow_nested_items_to_be_public = true\n}",
  "resource \"azurerm_storage_account\" \"s\" {\n  allow_nested_items_to_be_public = false\n}"
 ],
 "public-storage": [
  "c.tf",
  "resource \"google_storage_bucket_iam_member\" \"m\" {\n  member = \"allUsers\"\n}",
  "resource \"google_storage_bucket_iam_member\" \"m\" {\n  member = \"user:a@example.com\"\n}"
 ],
 "open-admin-port": [
  "d.tf",
  "resource \"aws_security_group\" \"a\" {\n  ingress {\n    from_port = 22\n    to_port = 22\n    cidr_blocks = [\"0.0.0.0/0\"]\n  }\n}\n",
  "resource \"aws_security_group\" \"a\" {\n  ingress {\n    from_port = 22\n    to_port = 22\n    cidr_blocks = [\"10.0.0.0/8\"]\n  }\n}\n"
 ],
 "wildcard-iam": [
  "e.json",
  "{\"AWSTemplateFormatVersion\":\"2010-09-09\",\"Statement\":[{\"Effect\":\"Allow\",\n\"Action\":\"*\",\"Resource\":\"*\"}]}",
  "{\"AWSTemplateFormatVersion\":\"2010-09-09\",\"Statement\":[{\"Effect\":\"Allow\",\n\"Action\":[\"s3:GetObject\"]}]}"
 ],
 "wildcard-role": [
  "f.bicep",
  "permissions: [ { actions: [ '*' ] } ]",
  "permissions: [ { actions: [ 'Microsoft.Storage/*/read' ] } ]"
 ],
 "primitive-role": [
  "g.tf",
  "role = \"roles/owner\"",
  "role = \"roles/storage.objectViewer\""
 ],
 "privileged-pod": [
  "k.yaml",
  "apiVersion: v1\nkind: Pod\nspec:\n  containers:\n    - securityContext:\n        privileged: true\n",
  "apiVersion: v1\nkind: Pod\nspec:\n  containers:\n    - securityContext:\n        privileged: false\n"
 ],
 "docker-socket": [
  "compose.yaml",
  "services:\n  a:\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n",
  "services:\n  a:\n    volumes:\n      - data:/data\n"
 ],
 "unencrypted-store": [
  "h.tf",
  "resource \"aws_db_instance\" \"d\" {\n  storage_encrypted = false\n}",
  "resource \"aws_db_instance\" \"d\" {\n  storage_encrypted = true\n}"
 ],
 "insecure-transport": [
  "i.tf",
  "https_traffic_only_enabled = false",
  "https_traffic_only_enabled = true"
 ],
 "unencrypted-transport": [
  "j.tf",
  "require_ssl = false",
  "require_ssl = true"
 ]
};
for (const [pack, rules, cases] of [['database', DB_RULES, DB], ['cloud', CLOUD_RULES, CLOUD]]) {
  ok(rules.every((r) => cases[r.id]) && Object.keys(cases).every((id) => rules.some((r) => r.id === id)), pack + ': every rule has a bad and a clean case');
  for (const [id, [file, bad, clean]] of Object.entries(cases)) {
    const hit = (text) => (pack === 'database' ? dbScan([file], () => text, ['sql']) : cloudScan([file], () => text)).findings.filter((f) => f.rule === id);
    const b = hit(planted && id === 'truncate' ? clean : bad);
    ok(b.length > 0 && b[0].line > 0 && b[0].engine && b[0].fix && /^https:/.test(b[0].link), `${id}: the bad case is reported with engine, line, fix and link`);
    ok(!hit(clean).length, `${id}: the clean case is quiet`);
    ok(!hit(bad.replace(/$/gm, ' -- niyamsutra-allow-risk: reviewed by the team')).length, id + ': a written reason suppresses it');
  }
}
ok(!dbScan(['src/a.js', 'README.md'], () => 'export const a = 1;').applicable, 'no database files: not applicable');
ok(!cloudScan(['src/a.js', 'package.json'], () => '{}').applicable, 'no infrastructure files: not applicable');
ok(cloudScan(['x.json'], () => '{"AWSTemplateFormatVersion": ').notRun.length === 1, 'a file that cannot be parsed is NOT_RUN');
ok(dbScan(['package.json'], () => '{"dependencies":{"pg":"8","mongoose":"8"}}').engines.join() === 'postgres,mongodb', 'engines are detected from dependencies');
const down = 'exports.up = (k) => k.schema.createTable("a");\nexports.down = (k) => k.schema.dropTable("a");\n';
ok(!dbScan(['migrations/1.js'], () => down).findings.length, 'a drop inside the down migration is fine');

const r = fixtureRepo();
try {
  let x = r.ns('gate', '--fast').stdout;
  ok(/SKIP\] 2B Database safety[^\n]*NOT_APPLICABLE/.test(x), 'the gate says NOT_APPLICABLE, not PASS: ' + x.split('\n').filter((l) => /Database|Cloud/.test(l)).join(' / '));
  r.git('checkout', '-qb', 'feat/AB-1-db'); r.put('migrations/1.sql', 'DROP TABLE users;\n'); r.put('main.tf', 'role = "roles/owner"\n'); r.git('add', '-A'); r.git('commit', '-qm', 'feat(db): change');
  x = r.ns('gate', '--fast').stdout;
  ok(/FAIL\] 2B Database safety[^\n]*migrations\/1\.sql:1 \[sql\] drop-object/.test(x), 'the gate names engine, rule, file and line');
  ok(/FAIL\] 2B Cloud and infrastructure safety[^\n]*main\.tf:1 \[gcp\] primitive-role/.test(x), 'cloud findings fail the gate too');
  const s = r.ns('security', '--fast').stdout;
  ok(/\| Database safety \| FAIL/.test(s) && /\| Cloud and infrastructure \| FAIL/.test(s), 'the security report lists both');
} finally { r.remove(); }
docs('Database and cloud rules', '10-security-and-privacy');
done('rule-packs');
