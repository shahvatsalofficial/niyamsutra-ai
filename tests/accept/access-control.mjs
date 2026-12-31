// Access control checks: each rule with a vulnerable and a safe fixture for every framework it claims.
import { ok, done, docs, planted } from './_lib.mjs';
import { accessScan, RULES, NOTE } from '../../payload/scripts/rules/access.mjs';

const ex = (b) => "const express = require('express');\nconst app = express();\n" + b;
const nx = (b) => "import { NextResponse } from 'next/server';\n" + b;
const fa = (b) => 'from fastapi import FastAPI, Depends\napp = FastAPI()\n' + b;
const dj = (b) => 'from django.http import HttpResponse\n' + b;
const sp = (b, head = '') => `import org.springframework.web.bind.annotation.*;\n@RestController\n${head}public class C {\n${b}\n}\n`;
const as = (b, head = '') => `using Microsoft.AspNetCore.Mvc;\n[ApiController]\n${head}public class C : ControllerBase {\n${b}\n}\n`;
const lv = (b) => '<?php\nuse Illuminate\\Support\\Facades\\Route;\n' + b;
const rb = (b, name = 'UsersController') => `class ${name} < ApplicationController\n${b}\nend\n`;

const E = 'server.js', N = 'app/api/items/route.ts', F = 'main.py', D = 'app/views.py', S = 'src/C.java', A = 'Controllers/C.cs', L = 'routes/web.php', R = 'app/controllers/users_controller.rb';
// rule id -> framework -> [file, vulnerable, safe]
const TABLE = {
  'admin-route-without-auth': {
    express: [E, ex("app.get('/admin/users', listUsers);"), ex("app.get('/admin/users', requireAdmin, listUsers);")],
    nextjs: ['app/api/admin/route.ts', nx('export async function GET() { return NextResponse.json(await db.users()); }'), nx('export async function GET() { const session = await getServerSession(); return NextResponse.json(session); }')],
    fastapi: [F, fa('@app.get("/admin/users")\ndef users():\n    return db.all()\n'), fa('@app.get("/admin/users")\ndef users(user=Depends(require_admin)):\n    return db.all()\n')],
    django: [D, dj('def admin_report(request):\n    return HttpResponse(data())\n'), dj('@staff_member_required\ndef admin_report(request):\n    return HttpResponse(data())\n')],
    spring: [S, sp('  @GetMapping("/admin/users")\n  public List<User> users() { return repo.findAll(); }'), sp('  @PreAuthorize("hasRole(\'ADMIN\')")\n  @GetMapping("/admin/users")\n  public List<User> users() { return repo.findAll(); }')],
    aspnet: [A, as('  [HttpGet("admin/users")]\n  public IActionResult Users() { return Ok(); }'), as('  [HttpGet("admin/users")]\n  public IActionResult Users() { return Ok(); }', '[Authorize(Roles = "Admin")]\n')],
    laravel: [L, lv("Route::get('/admin/users', [UserController::class, 'index']);"), lv("Route::middleware(['auth', 'can:admin'])->group(function () {\n    Route::get('/admin/users', [UserController::class, 'index']);\n});\nRoute::get('/admin/logs', 'x')->middleware('auth');")],
    rails: ['app/controllers/admin/users_controller.rb', rb('  def index\n  end', 'Admin::UsersController'), rb('  before_action :authenticate_admin!\n  def index\n  end', 'Admin::UsersController')],
  },
  'write-route-without-auth': {
    express: [E, ex("app.delete('/items/:id', async (req, res) => { await db.remove(req.params.id); });"), ex("app.use(requireAuth);\napp.delete('/items/:id', remove);\napp.post('/login', login);")],
    nextjs: [N, nx('export async function POST(request) { await db.add(await request.json()); }'), nx('export async function POST(request) { const { userId } = auth(); await db.add(userId); }')],
    fastapi: [F, fa('@app.post("/items")\ndef add(item: Item):\n    db.add(item)\n'), fa('@app.post("/items")\ndef add(item: Item, user=Depends(get_current_user)):\n    db.add(item)\n')],
    django: [D, dj('@csrf_exempt\ndef add_item(request):\n    Item.objects.create()\n'), dj('@require_POST\n@login_required\ndef add_item(request):\n    Item.objects.create()\n')],
    spring: [S, sp('  @PostMapping("/items")\n  public void add(@RequestBody Item i) { repo.save(i); }'), sp('  @PostMapping("/items")\n  public void add(@RequestBody Item i, Principal p) { repo.save(i); }')],
    aspnet: [A, as('  [HttpPost("items")]\n  public IActionResult Add() { return Ok(); }'), as('  [Authorize]\n  [HttpPost("items")]\n  public IActionResult Add() { return Ok(); }')],
    laravel: [L, lv("Route::post('/items', [ItemController::class, 'store']);"), lv("Route::post('/items', [ItemController::class, 'store'])->middleware('auth');")],
    rails: [R, rb('  def destroy\n  end'), rb('  before_action :authenticate_user!\n  def destroy\n  end')],
  },
  'cors-any-origin-with-credentials': {
    express: [E, ex('app.use(cors({ origin: true, credentials: true }));'), ex("app.use(cors({ origin: 'https://app.example.com', credentials: true }));")],
    nextjs: [N, nx("res.headers.set('Access-Control-Allow-Origin', request.headers.get('origin'));\nres.headers.set('Access-Control-Allow-Credentials', 'true');"), nx("res.headers.set('Access-Control-Allow-Origin', '*');")],
    fastapi: [F, fa('app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True)'), fa('app.add_middleware(CORSMiddleware, allow_origins=["*"])')],
    django: ['app/settings.py', dj('CORS_ALLOW_ALL_ORIGINS = True\nCORS_ALLOW_CREDENTIALS = True\n'), dj('CORS_ALLOWED_ORIGINS = ["https://app.example.com"]\nCORS_ALLOW_CREDENTIALS = True\n')],
    spring: [S, sp('', '@CrossOrigin(originPatterns = "*", allowCredentials = "true")\n'), sp('', '@CrossOrigin(origins = "https://app.example.com", allowCredentials = "true")\n')],
    aspnet: [A, as('  void P(CorsPolicyBuilder b) { b.SetIsOriginAllowed(_ => true).AllowCredentials(); }'), as('  void P(CorsPolicyBuilder b) { b.WithOrigins("https://app.example.com").AllowCredentials(); }')],
    laravel: ['config/cors.php', "<?php\nreturn ['allowed_origins' => ['*'], 'supports_credentials' => true];", "<?php\nreturn ['allowed_origins' => ['*'], 'supports_credentials' => false];"],
    rails: ['config/initializers/cors.rb', "allow do\n  origins '*'\n  resource '*', credentials: true\nend", "allow do\n  origins 'app.example.com'\n  resource '*', credentials: true\nend"],
  },
  'jwt-not-verified': {
    express: [E, ex('const claims = jwt.decode(token);'), ex("const claims = jwt.verify(token, key, { algorithms: ['RS256'] });")],
    nextjs: [N, nx('const claims = decodeJwt(token);'), nx('const claims = await jwtVerify(token, key);')],
    fastapi: [F, fa('c = jwt.decode(token, options={"verify_signature": False})'), fa('c = jwt.decode(token, KEY, algorithms=["HS256"])')],
    django: [D, dj('c = jwt.decode(token, verify=False)'), dj('c = jwt.decode(token, KEY, algorithms=["HS256"])')],
    spring: [S, sp('  Object c = Jwts.parser().build().parseUnsecuredClaims(t);'), sp('  Object c = Jwts.parser().verifyWith(key).build().parseSignedClaims(t);')],
    aspnet: [A, as('  object p = new TokenValidationParameters { RequireSignedTokens = false };'), as('  object p = new TokenValidationParameters { ValidateIssuerSigningKey = true };')],
    laravel: ['app/T.php', lv("$c = json_decode(base64_decode(explode('.', $token)[1]));"), lv('$c = JWT::decode($token, new Key($key, "HS256"));')],
    rails: [R, rb('  c = JWT.decode(token, nil, false)'), rb("  c = JWT.decode(token, key, true, algorithm: 'HS256')")],
  },
  'weak-cookie-flags': {
    express: [E, ex("res.cookie('sid', id, { httpOnly: false });"), ex("res.cookie('sid', id, { httpOnly: true, secure: true });")],
    nextjs: [N, nx("cookies().set('sid', id, { secure: false });"), nx("cookies().set('sid', id, { secure: true });")],
    fastapi: [F, fa('response.set_cookie("sid", sid, httponly=False)'), fa('response.set_cookie("sid", sid, httponly=True, secure=True)')],
    django: ['app/settings.py', dj('SESSION_COOKIE_SECURE = False'), dj('SESSION_COOKIE_SECURE = True')],
    spring: [S, sp('  void c(Cookie cookie) { cookie.setHttpOnly(false); }'), sp('  void c(Cookie cookie) { cookie.setHttpOnly(true); }')],
    aspnet: [A, as('  object o = new CookieOptions { HttpOnly = false };'), as('  object o = new CookieOptions { HttpOnly = true, Secure = true };')],
    laravel: ['config/session.php', "<?php\nreturn ['cookie' => 'sid', 'http_only' => false];", "<?php\nreturn ['cookie' => 'sid', 'http_only' => true];"],
    rails: [R, rb('  cookies[:sid] = { value: id, httponly: false }'), rb('  cookies[:sid] = { value: id, httponly: true }')],
  },
  'secret-in-log': {
    express: [E, ex('console.log(`login ${req.body.password}`);'), ex("console.log('password reset sent', user.id, tokenCount);")],
    nextjs: [N, nx('console.log(accessToken);'), nx("console.log('token issued', userId);")],
    fastapi: [F, fa('logger.info(f"key {api_key}")'), fa('logger.info("api_key rotated for %s", user_id)')],
    django: [D, dj('print(password)'), dj('print(mask(password))')],
    spring: [S, sp('  void a() { log.info("p={}", password); }'), sp('  void a() { log.info("password changed for {}", userId); }')],
    aspnet: [A, as('  void a() { _logger.LogInformation($"t={token}"); }'), as('  void a() { _logger.LogInformation("token refreshed for {Id}", userId); }')],
    laravel: ['app/T.php', lv('Log::info("t=$token");'), lv('Log::info("token refreshed", [$user->id]);')],
    rails: [R, rb('  Rails.logger.info("pw #{params[:password]}")'), rb("  Rails.logger.info('password changed')")],
  },
  'request-from-user-input': {
    express: [E, ex('const url = req.query.url;\nawait fetch(url);'), ex('await fetch(`https://api.example.com/items/${req.params.id}`);')],
    nextjs: [N, nx("const target = searchParams.get('u');\nawait fetch(target);"), nx("await fetch('https://api.example.com/x?q=' + searchParams.get('q'));")],
    fastapi: [F, fa('@app.get("/p")\ndef p(url: str, user=Depends(current_user)):\n    return requests.get(url)\n'), fa('@app.get("/p")\ndef p(q: str, user=Depends(current_user)):\n    return requests.get("https://api.example.com", params={"q": q})\n')],
    django: [D, dj('r = requests.get(request.GET["url"])'), dj('r = requests.get("https://api.example.com/" + request.GET["id"])')],
    spring: [S, sp('  String p(@RequestParam String url) { return rest.getForObject(url, String.class); }'), sp('  String p(@RequestParam String id) { return rest.getForObject("https://api.example.com/{id}", String.class, id); }')],
    aspnet: [A, as('  async Task P([FromQuery] string url) { await http.GetAsync(url); }'), as('  async Task P([FromQuery] string id) { await http.GetAsync($"https://api.example.com/{id}"); }')],
    laravel: ['app/T.php', lv("$r = Http::get($request->input('url'));"), lv("$r = Http::get('https://api.example.com', ['q' => $request->input('q')]);")],
    rails: [R, rb('  Net::HTTP.get(URI(params[:url]))'), rb('  Net::HTTP.get(URI("https://api.example.com/#{params[:id]}"))')],
  },
};
// each fixture project must be recognised as its framework even when the file under test has no import
const MARK = {
  nextjs: ['next.config.js', ''],
  laravel: ['routes/api.php', '<?php Route::has("x");'],
  rails: ['config/application.rb', 'Rails.application'],
};
const scan = (fw, file, text) => {
  const files = { [file]: text, ...(MARK[fw] ? { [MARK[fw][0]]: MARK[fw][1] } : {}) };
  // config-only fixtures for Django carry the import themselves
  return accessScan(Object.keys(files), (f) => files[f]);
};

ok(RULES.every((r) => TABLE[r.id]?.[r.framework] && /^A\d\d$/.test(r.owasp)), 'every rule and framework has fixtures and an OWASP id');
ok(Object.entries(TABLE).every(([id, m]) => Object.keys(m).every((fw) => RULES.some((r) => r.id === id && r.framework === fw))), 'no fixtures for unclaimed rules');
let first = true;
for (const [id, frameworks] of Object.entries(TABLE)) for (const [fw, [file, bad, safe]] of Object.entries(frameworks)) {
  const hit = scan(fw, file, planted && first ? safe : bad).findings.find((f) => f.rule === id);
  first = false;
  ok(hit && hit.line > 0 && hit.file === file && hit.framework === fw && hit.fix.includes(hit.owasp) && /^https:/.test(hit.link), `${id} ${fw}: the vulnerable case is reported`);
  const clean = scan(fw, file, safe);
  ok(clean.applicable && !clean.findings.length, `${id} ${fw}: the safe case is quiet ${JSON.stringify(clean.findings.map((f) => f.rule + ':' + f.line))}`);
}

const admin = ex("app.get('/admin', (req, res) => res.json(users));");
ok(scan('express', E, admin).findings.some((f) => f.severity === 'high'), 'a planted unauthenticated admin route fails');
ok(!scan('express', E, admin.replace('users));', 'users)); // niyamsutra-allow-risk: internal network only')).findings.length, 'a written reason suppresses it');
ok(scan('express', E, admin.replaceAll('\n', '\r\n')).findings.length === 1, 'CRLF files are read the same');
const guardedNext = { 'app/api/admin/route.ts': nx('export async function GET() {}'), 'middleware.ts': nx('export default authMiddleware();') };
ok(accessScan(Object.keys(guardedNext), (f) => guardedNext[f]).findings.every((f) => f.severity === 'medium'), 'an app-wide guard turns the admin finding into a warning');
const report = scan('express', E, ex(''));
ok(report.checked.frameworks.join() === 'express' && report.checked.categories.length === 4 && report.notChecked.frameworks.some((f) => f.startsWith('rails')) && report.notChecked.categories.length, 'the report lists what was and was not checked');
const none = accessScan(['a.js'], () => "app.get('/admin', x); jwt.decode(t)");
ok(!none.applicable && !none.findings.length && !none.checked.categories.length, 'no supported framework: not applicable, nothing claimed');
ok(/pattern checks/.test(NOTE) && /miss/.test(NOTE), 'the note says the checks can miss cases');
docs('Access control checks', '10-security-and-privacy');
done('access-control');
