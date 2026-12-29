// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Database safety: statements and settings that lose data, lock tables or expose it.
import { match } from './pack.mjs';

const SQL = /\.(sql|ddl|psql)$|(^|\/)(migrations?|migrate|db\/changelog)\/.*\.(py|rb|cs|[cm]?[jt]s|xml|ya?ml)$/i;
const CODE = /\.(sql|py|rb|cs|[cm]?[jt]sx?|java|kt|go|php)$/i;
const CONF = /\.(env(\.[\w.-]+)?|ya?ml|json|toml|ini|conf|properties|config|py|rb|[cm]?[jt]s|cs|java|go|php)$|(^|\/)\.env[\w.-]*$/i;
const sql = 'https://www.postgresql.org/docs/current/sql-altertable.html';
const tls = 'https://owasp.org/www-project-cheat-sheets/cheatsheets/Database_Security_Cheat_Sheet.html';
const statement = (m, text) => text.slice(m.index, text.indexOf(';', m.index) < 0 ? m.index + 400 : text.indexOf(';', m.index));
const r = (id, engine, severity, files, re, fix, link = sql, when) => ({ id, engine, severity, files, re, fix, link, when });

export const RULES = [
  r('drop-object', 'sql', 'high', SQL, /\bDROP\s+(TABLE|DATABASE|SCHEMA|COLUMN)\b/i, 'deletes data: back up first and drop in a later release, after nothing reads it'),
  r('truncate', 'sql', 'high', SQL, /\bTRUNCATE\s+(TABLE\s+)?[`"\[]?\w/i, 'removes every row: delete in batches with a WHERE'),
  r('delete-without-where', 'sql', 'high', CODE, /\bDELETE\s+FROM\s+[`"\[]?[\w.]+[`"\]]?\s*(?=;|["'`]\s*[),\n]|$)/im, 'add a WHERE clause'),
  r('update-without-where', 'sql', 'high', SQL, /\bUPDATE\s+[`"\[]?[\w.]+[`"\]]?\s+SET\b/i, 'add a WHERE clause', sql, (m, t) => !/\bWHERE\b/i.test(statement(m, t))),
  r('index-locks-writes', 'postgres', 'medium', SQL, /\bCREATE\s+(UNIQUE\s+)?INDEX\s+(?!CONCURRENTLY\b)/i, 'use CREATE INDEX CONCURRENTLY outside a transaction', 'https://www.postgresql.org/docs/current/sql-createindex.html', (m, t) => !/\bCREATE\s+TABLE\b/i.test(t)),
  r('not-null-without-default', 'sql', 'high', SQL, /\bADD\s+(COLUMN\s+)?[`"\[]?\w+[`"\]]?\s+[\w()\s,]+?\bNOT\s+NULL\b/i, 'add a DEFAULT, or add it nullable, fill it, then set NOT NULL', sql, (m, t) => !/\bDEFAULT\b/i.test(statement(m, t)) && !/CONSTRAINT|PRIMARY|FOREIGN/i.test(m[0])),
  r('plaintext-password-column', 'sql', 'high', SQL, /^\s*[`"\[]?(password|passwd|pwd)[`"\]]?\s+(n?var)?(char|text)\b/im, 'store a password hash (argon2id or bcrypt) in a column named for it'),
  r('orm-drop', 'orm', 'high', /(^|\/)(migrations?|migrate|db\/changelog)\//i, /\b(migrations\.(DeleteModel|RemoveField)|drop_table|remove_column|dropTable|dropColumn|removeColumn|DropTable|DropColumn)\b/, 'deletes data: remove the reads first, drop in a later release', 'https://martinfowler.com/bliki/ParallelChange.html',
    (m, t) => { const down = /\b(def\s+down|async\s+down|down\s*\(|Down\s*\()|exports\.down/.exec(t); return !down || m.index < down.index; }),
  r('mongo-wipe', 'mongodb', 'high', CODE, /\.(deleteMany|remove)\(\s*(\{\s*\})?\s*\)\s*;?|\bdropDatabase\(\)|\bdb\.\w+\.drop\(\)/, 'pass a filter; never wipe a collection from application code', 'https://www.mongodb.com/docs/manual/reference/method/db.collection.deleteMany/', (m, t) => /mongo|\bdb\./i.test(t)),
  r('redis-flush', 'redis', 'high', CODE, /\b(flushall|flushdb)\s*\(|["'`](FLUSHALL|FLUSHDB)["'`]/i, 'delete the keys you own', 'https://redis.io/docs/latest/commands/flushall/'),
  r('dynamodb-delete-table', 'dynamodb', 'high', CODE, /\b(DeleteTableCommand|deleteTable|delete_table)\s*\(/, 'delete tables through infrastructure code, with backups', 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithTables.Basics.html', (m, t) => /dynamo/i.test(t)),
  r('public-database-bind', 'config', 'high', CONF, /\b(bind_ip|bindIp|listen_addresses|bind-address)\b\s*[:=]?\s*["']?(0\.0\.0\.0|\*)|^\s*-\s*["']?(0\.0\.0\.0:)?(3306|5432|1433|1521|27017|6379):\d+/im, 'listen on a private address and publish no database port', tls),
  r('database-tls-off', 'config', 'high', CONF, /sslmode=disable|[?&;]ssl=false|[?&]tls=false|TrustServerCertificate\s*=\s*(true|yes)|[;"']Encrypt\s*=\s*(false|no)|\bssl\s*:\s*\{[^}]*rejectUnauthorized\s*:\s*false/i, 'turn TLS on and verify the server certificate', tls),
];
const ENGINES = [['postgres', /\b(pg|postgres|psycopg|npgsql|postgresql)\b/i], ['mysql', /\b(mysql2?|mariadb|pymysql|mysqlclient)\b/i], ['sqlserver', /\b(mssql|sqlserver|sqlclient|tedious)\b/i], ['oracle', /\b(oracledb|cx_oracle|ojdbc)\b/i], ['sqlite', /\bsqlite3?\b/i], ['mongodb', /\b(mongodb|mongoose|pymongo)\b/i], ['redis', /\b(redis|ioredis)\b/i], ['dynamodb', /dynamodb/i]];
const DEPS = /(^|\/)(package\.json|requirements[^/]*\.txt|pyproject\.toml|go\.mod|pom\.xml|Gemfile|composer\.json|[^/]+\.csproj|docker-compose\.ya?ml|compose\.ya?ml|schema\.prisma)$/i;
const SKIP = /(^|\/)(node_modules|vendor|\.niyamsutra|dist|build|tests?|__tests__|fixtures)\//i;

// -> { applicable, engines, findings }; config.database.engines overrides detection
export function dbScan(files, read, override) {
  const own = files.filter((f) => !SKIP.test(f));
  const detected = new Set();
  for (const f of own.filter((x) => DEPS.test(x))) { const t = read(f); for (const [e, re] of ENGINES) if (re.test(t)) detected.add(e); }
  const engines = override?.length ? override : [...detected];
  const applicable = engines.length > 0 || own.some((f) => /\.(sql|ddl|prisma)$/i.test(f) || /(^|\/)(migrations?|db\/changelog)\//i.test(f));
  const findings = [];
  if (applicable) for (const f of own) { if (!CODE.test(f) && !CONF.test(f) && !SQL.test(f)) continue; const t = read(f); if (t.length < 1 << 20) findings.push(...match(RULES, f, t)); }
  return { applicable, engines, findings };
}
