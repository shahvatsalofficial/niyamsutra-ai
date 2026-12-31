// Planted unsafe lines per language are reported with file and line; safe forms are not.
import { ok, done, docs, planted, fixtureRepo } from './_lib.mjs';
import { unsafeIn } from '../../payload/scripts/checks.mjs';

const BAD = [
  ['a.js', "db.query(`SELECT * FROM users WHERE id = '${id}'`)"], ['a.ts', 'run("SELECT * FROM t WHERE a=" + a)'], ['a.cs', 'var q = $"SELECT * FROM t WHERE a={a}";'],
  ['a.php', '$q = "SELECT * FROM t WHERE a=$a";'], ['a.go', 'q := fmt.Sprintf("SELECT * FROM t WHERE a=%s", a)'], ['a.rb', 'q = "SELECT * FROM t WHERE a=#{a}"'],
  ['a.py', 'cur.execute(f"SELECT * FROM t WHERE a={a}")'], ['b.py', 'cur.execute("SELECT * FROM t WHERE a=%s" % a)'], ['A.java', 'st.execute("SELECT * FROM t WHERE a=" + a);'],
  ['c.js', 'exec(`ping ${host}`)'], ['c.py', 'os.system("ping " + host)'], ['c.php', 'shell_exec("ping $host");'], ['c.java', 'Runtime.getRuntime().exec("ping " + host);'],
  ['d.js', 'eval(userInput)'], ['d.py', 'x = eval(data)'],
  ['e.js', "process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'"], ['e.py', 'requests.get(u, verify=False)'], ['e.go', 'c := &tls.Config{InsecureSkipVerify: true}'], ['e.js', 'new Agent({ rejectUnauthorized: false })'],
];
const SAFE = [
  ['a.js', "db.query('SELECT * FROM users WHERE id = $1', [id])"], ['a.js', 'await sql`SELECT * FROM users WHERE id = ${id}`'], ['a.py', 'cur.execute("SELECT * FROM t WHERE a=%s", (a,))'],
  ['a.php', "$s = $db->prepare('SELECT * FROM t WHERE a = :a');"], ['a.go', 'db.Query("SELECT * FROM t WHERE a=$1", a)'], ['a.cs', 'var q = "SELECT * FROM t WHERE a=@a";'],
  ['b.js', 'const m = `Select a file from ${dir}`'], ['b.js', "execFile('ping', [host])"], ['b.js', 'model.eval()'], ['b.js', 'redis.eval(script, 0)'], ['b.py', "subprocess.run(['ping', host])"],
  ['b.js', '// eval(userInput) is never used here'], ['b.py', 'requests.get(u, verify=True)'],
];
for (const [f, l] of BAD) ok(unsafeIn(f, l).length, `reported: ${f} ${l}`);
for (const [f, l] of SAFE) ok(!unsafeIn(f, l).length, `not reported: ${f} ${l}`);

const r = fixtureRepo();
const change = (name, code) => { r.git('switch', '-qf', 'main'); r.git('switch', '-qc', name); r.put('src/db.js', code); r.put('tests/db.test.js', "test('db', () => assert.ok(db));\n"); r.git('add', '-A'); r.git('commit', '-qm', 'feat: change'); return r.ns('gate'); };
try {
  const bad = change('chore/AB-1-bad', planted ? 'export const q = 1;\n' : 'export const a = 1;\nexport const q = (id) => db.query(`SELECT * FROM users WHERE id = ${id}`);\n');
  ok(bad.status === 1 && /FAIL[^\n]*unsafe code/i.test(bad.stdout) && /src\/db\.js:2 SQL built from a variable/.test(bad.stdout), 'a new high-severity line fails the gate with file and line');
  const bare = change('chore/AB-2-bare', 'export const run = (s) => eval(s); // niyamsutra-allow-risk\n');
  ok(/suppression without a written reason/.test(bare.stdout) && /FAIL[^\n]*unsafe code/i.test(bare.stdout), 'a suppression without a reason fails');
  const why = change('chore/AB-3-why', 'export const run = (s) => eval(s); // niyamsutra-allow-risk: sandboxed calculator input\n');
  ok(!/FAIL[^\n]*unsafe code/i.test(why.stdout) && /sandboxed calculator input/.test(why.stdout), 'a suppression with a reason passes and is listed');
} finally { r.remove(); }
docs('Unsafe code in new lines', '09-quality-gate-and-approvals');
done('unsafe-code');
