// Database rule packs: a bad and a clean case per rule; no database files is NOT_APPLICABLE.
import fs from 'node:fs';
import path from 'node:path';
import { ok, done, docs, planted, fixtureRepo, root } from './_lib.mjs';
import { dbScan, RULES } from '../../payload/scripts/rules/db.mjs';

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
ok(RULES.every((r) => DB[r.id]) && Object.keys(DB).every((id) => RULES.some((r) => r.id === id)), 'database: every rule has a bad and a clean case');
for (const [id, [file, bad, clean]] of Object.entries(DB)) {
  const hit = (text) => dbScan([file], () => text, ['sql']).findings.filter((f) => f.rule === id);
  const b = hit(planted && id === Object.keys(DB)[1] ? clean : bad);
  ok(b.length > 0 && b[0].line > 0 && b[0].engine && b[0].fix && /^https:/.test(b[0].link), `${id}: the bad case is reported with engine, line, fix and link`);
  ok(!hit(clean).length, `${id}: the clean case is quiet`);
  ok(!hit(bad.replace(/$/gm, ' -- niyamsutra-allow-risk: reviewed by the team')).length, id + ': a written reason suppresses it');
}
ok(!dbScan(['src/a.js', 'README.md'], () => 'export const a = 1;').applicable, 'no database files: not applicable');
ok(dbScan(['package.json'], () => '{"dependencies":{"pg":"8","mongoose":"8"}}').engines.join() === 'postgres,mongodb', 'engines are detected from dependencies');
const down = 'exports.up = (k) => k.schema.createTable("a");\nexports.down = (k) => k.schema.dropTable("a");\n';
ok(!dbScan(['migrations/1.js'], () => down).findings.length, 'a drop inside the down migration is fine');
const r = fixtureRepo();
try {
  let x = r.ns('gate', '--fast').stdout;
  ok(/SKIP\] 2B Database safety[^\n]*NOT_APPLICABLE/.test(x), 'the gate says NOT_APPLICABLE, not PASS');
  r.git('checkout', '-qb', 'feat/AB-1-db'); r.put('migrations/1.sql', 'DROP TABLE users;\n'); r.git('add', '-A'); r.git('commit', '-qm', 'feat(db): change');
  x = r.ns('gate', '--fast').stdout;
  ok(/FAIL\] 2B Database safety[^\n]*migrations\/1\.sql:1 \[sql\] drop-object/.test(x), 'the gate names engine, rule, file and line');
  ok(/\| Database safety \| FAIL/.test(r.ns('security', '--fast').stdout), 'the security report lists it');
} finally { r.remove(); }
docs('Database and cloud rules', '10-security-and-privacy');
done('db-rules');
