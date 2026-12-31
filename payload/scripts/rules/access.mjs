// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Access control, authentication, logging and server-side request checks (OWASP Top 10 2021: A01, A07, A09, A10).
// shortcut: per-file, name-based pattern checks; use a parser if guards or values must be followed across files.
import { match, skipper } from './pack.mjs';

export const NOTE = 'Access control checks are pattern checks: they can miss cases (guards and values in other files are not followed), and a clean result does not prove the app is safe.';

const JS = /\.[cm]?[jt]sx?$/i, PY = /\.py$/i, JVM = /\.(java|kt)$/i, CS = /\.cs$/i, PHP = /\.php$/i, RB = /\.rb$/i;
const EXT = { express: JS, nextjs: JS, fastapi: PY, django: PY, spring: JVM, aspnet: CS, laravel: PHP, rails: RB };
const FRAMEWORKS = Object.keys(EXT);
const skipped = skipper(['node_modules', 'vendor', '.niyamsutra', 'dist', 'build', 'target', 'bin', 'obj', '.next', '.venv', 'venv', 'test', 'tests', 'spec', 'specs', '__tests__', 'fixtures', 'migrations'], ['.min.js', '.d.ts']);

const AUTH = /auth|login|logged_?in|session|jwt|passport|permission|require_?(user|admin|role)|is_?(admin|staff|superuser)|ensure|guard|protect|verify|current_?user|\.user\b|\b40[13]\b/i;
const PUBLIC = /login|log-?in|signin|sign-?in|signup|sign-?up|register|webhook|callback|health|password|auth|contact|subscribe/i;

// the arguments from position i up to the closing bracket, split at top-level commas
function args(text, i) {
  const out = [];
  let depth = 0, from = i, q = '', j = i;
  for (const end = Math.min(text.length, i + 4000); j < end; j++) {
    const c = text[j];
    if (q) { if (c === '\\') j++; else if (c === q || (c === '\n' && q !== '`')) q = ''; continue; }
    if (c === '"' || c === "'" || c === '`') q = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth) break; depth--; }
    else if (!depth && c === ',') { out.push(text.slice(from, j)); from = j + 1; }
    else if (!depth && c === ';') break;
  }
  out.push(text.slice(from, j));
  return out;
}
const after = (m) => m.index + m[0].length;
// the indented block of the python function at or below position i
function pyBody(text, i) {
  const rest = text.slice(i).split('\n'), at = rest.findIndex((l) => /^\s*(async\s+)?def\s/.test(l));
  if (at < 0) return '';
  const pad = rest[at].search(/\S/);
  let end = at + 1;
  while (end < rest.length && !(/\S/.test(rest[end]) && rest[end].search(/\S/) <= pad && !/^\s*\)/.test(rest[end]))) end++;
  return rest.slice(0, end).join('\n');
}

// ---- routes: each returns { admin, write, authed } for one route match ----
const WRITE = /^(post|put|patch|delete)$/i;
const exposed = (kind, x) => !x.authed && (kind === 'admin' ? x.admin : !x.admin && x.write);
const ADMIN_PATH = /(^|\/)admin(\/|$|-|_)/i;

const EXPRESS_GLOBAL = /\.use\(\s*(["'][^"'\n]*["']\s*,\s*)?(?!session\b|passport\.)(?![\w.]*(Router|Routes)\b)[\w.]*(auth|protect|require_?(user|admin|login|role)|verify_?(token|jwt)|isAdmin|ensureLogged)/i;
function expressRoute(m, text) {
  const [, path, ...rest] = [null, ...args(text, after(m))];
  const where = path.trim().replace(/^["'`]|["'`]$/g, '');
  return { admin: ADMIN_PATH.test(where), write: WRITE.test(m[2]) && !PUBLIC.test(where), authed: AUTH.test(rest.join(',')) || EXPRESS_GLOBAL.test(text) };
}
function nextRoute(m, text, file) {
  const next = text.indexOf('\nexport ', after(m));
  const body = text.slice(m.index, next < 0 ? text.length : next);
  return { admin: ADMIN_PATH.test(file), write: WRITE.test(m[2] || '') && !PUBLIC.test(file), authed: AUTH.test(body) };
}
function fastapiRoute(m, text) {
  const where = m[3];
  return { admin: ADMIN_PATH.test(where), write: WRITE.test(m[2]) && !PUBLIC.test(where),
    authed: AUTH.test(pyBody(text, m.index).replace(m[0], '')) || AUTH.test(args(text, m.index + m[0].indexOf('(') + 1).slice(1).join(',')) || /\b(APIRouter|FastAPI)\([^)\n]*dependencies\s*=/.test(text) };
}
function djangoRoute(m, text) {
  const [, decorators, name] = m;
  return { admin: /admin/i.test(name), write: /require_POST|require_http_methods|csrf_exempt/.test(decorators) && !PUBLIC.test(name),
    authed: /login_required|permission_required|permission_classes|staff_member_required|user_passes_test/.test(decorators) && !/AllowAny/.test(decorators)
      || /request\.user\b|authenticate\(|verify/.test(pyBody(text, m.index)) };
}
const SPRING_GUARD = /@(PreAuthorize|Secured|RolesAllowed)\b/;
function springRoute(m, text) {
  const head = text.slice(0, m.index), cls = head.search(/\bclass\s+\w+/);
  const classHead = cls < 0 ? '' : head.slice(0, cls);
  // the annotations and signature that belong to this method
  const before = head.slice(Math.max(head.lastIndexOf('}'), head.lastIndexOf(';'), head.lastIndexOf('{')) + 1);
  const rest = text.slice(m.index), body = rest.slice(0, rest.indexOf('{', m[0].length) + 1 || 400);
  const prefix = /@RequestMapping\(\s*(?:(?:value|path)\s*=\s*)?"([^"]*)"/.exec(classHead)?.[1] || '';
  const where = prefix + '/' + (m[2] || '');
  return { admin: ADMIN_PATH.test(where), write: WRITE.test(m[1]) && !PUBLIC.test(where),
    authed: SPRING_GUARD.test(before + body + classHead) || /\b(Principal|Authentication|@AuthenticationPrincipal)\b/.test(body) };
}
function aspnetRoute(m, text) {
  const head = text.slice(0, m.index), cls = head.search(/\bclass\s+\w+/);
  const classHead = cls < 0 ? '' : head.slice(0, cls), name = /\bclass\s+(\w+)/.exec(head)?.[1] || '';
  const minimal = m[0].startsWith('.'), verb = m[1] || m[3], path = (minimal ? m[4] : m[2]) || '';
  const before = head.slice(Math.max(head.lastIndexOf('}'), head.lastIndexOf(';'), head.lastIndexOf('{')) + 1);
  const rest = text.slice(m.index);
  const own = minimal ? rest.slice(0, rest.indexOf(';') + 1 || 600) : rest.slice(0, rest.indexOf('{') + 200);
  const where = (/\[Route\("([^"]*)"/.exec(classHead)?.[1] || '') + '/' + path;
  return { admin: ADMIN_PATH.test(where) || /Admin/.test(name), write: WRITE.test(verb) && !PUBLIC.test(where),
    authed: /\[Authorize\b|RequireAuthorization|IsInRole|IsAuthenticated/.test(before + own + classHead) };
}
const LARAVEL_GUARD = /["'](auth|can|role|admin|verified|permission)\b|\bAuth(enticate)?\w*::class/;
function laravelRoute(m, text) {
  const statement = args(text, m.index).join(',');
  const grouped = [...text.matchAll(/Route::(middleware|group|prefix)\s*\(/g)].some((g) => {
    if (g.index >= m.index) return false;
    const chain = args(text, g.index).join(',');
    return /->\s*group\s*\(|::group\s*\(/.test(chain) && LARAVEL_GUARD.test(chain.split(/function|fn\s*\(/)[0]) && m.index < g.index + chain.length;
  });
  return { admin: ADMIN_PATH.test(m[2].replace(/^\/?/, '/')), write: WRITE.test(m[1]) && !PUBLIC.test(m[2]), authed: grouped || LARAVEL_GUARD.test(statement) };
}
const RAILS_GUARD = /(?:^\s*(before_action|prepend_before_action)\s+:?\w*(auth|require|admin|login|logged|signed)|http_basic_authenticate_with)/mi;
function railsRoute(m, text, file) {
  return { admin: /(^|\/)admin\//i.test(file) || /Admin/.test(m[1]), write: /^\s*def\s+(create|update|destroy)\b/m.test(text) && !PUBLIC.test(m[1]),
    authed: RAILS_GUARD.test(text) && !/^\s*skip_before_action\s+:?\w*auth/m.test(text) };
}

const ROUTES = {
  express: [/\b(app|router|\w+Router)\.(get|post|put|patch|delete|all)\s*\((?=\s*["'`]\/)/g, expressRoute],
  nextjs: [/^export\s+(default\s+)?(?:async\s+)?(?:function\s+|const\s+)(GET|POST|PUT|PATCH|DELETE|handler\b)?/gm, nextRoute],
  fastapi: [/@(\w+)\.(get|post|put|patch|delete)\(\s*["']([^"'\n]*)["']/g, fastapiRoute],
  django: [/^((?:[ \t]*@.*\n)*)[ \t]*(?:async\s+)?def\s+(\w+)\s*\(\s*request\b/gm, djangoRoute],
  spring: [/@(Get|Post|Put|Patch|Delete|Request)Mapping\b(?:\(\s*(?:(?:value|path)\s*=\s*)?"([^"]*)")?(?![^\n]*\n?\s*(public\s+)?class\b)/g, (m, t) => springRoute(Object.assign(m, { 1: m[1] }), t)],
  aspnet: [/\[Http(Get|Post|Put|Patch|Delete)(?:\("([^"]*)")?|\.Map(Get|Post|Put|Patch|Delete)\(\s*"([^"]*)"/g, aspnetRoute],
  laravel: [/Route::(get|post|put|patch|delete|any)\s*\(\s*["']([^"']*)["']/g, laravelRoute],
  rails: [/^\s*class\s+([\w:]+)\s*<\s*(?:::)?(?:ApplicationController\b|ActionController::\w+)/gm, railsRoute],
};

// ---- secrets in logs ----
const LOG = {
  express: /\b(console|logger|log)\.(log|info|warn|error|debug|trace)\s*\(/, fastapi: /\b(print|(logger|logging|log)\.(info|warning|warn|error|debug|exception|critical))\s*\(/,
  spring: /\b((log|logger|LOG|LOGGER)\.(info|warn|error|debug|trace)|System\.(out|err)\.print(ln|f)?)\s*\(/, aspnet: /\b(_?[lL]ogger\.Log\w*|Console\.Write(Line)?|Log\.(Information|Warning|Error|Debug))\s*\(/,
  laravel: /\bLog::\w+\s*\(|(?<![\w>$])(logger|error_log|info)\s*\(/, rails: /\b(logger\.(info|warn|error|debug|fatal)|puts)\b[ (]/,
};
LOG.nextjs = LOG.express; LOG.django = LOG.fastapi;
const SECRET = /(password|passwd|secret|token|api_?key|authorization|private_?key|credit_?card)/i;
const HARMLESS = /(?:count|length|size|expir|type|name|url|limit|used|reset|tokens$)/i;
const AN_ID = /(_id|Id)$/;
// plain string contents are dropped; what is interpolated is kept
const code = (s) => s.replace(/([fF$])?("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)/g, (m, p, str) =>
  (str.match(p ? /\{[^}]*\}/g : str[0] === "'" ? /(?!)/g : /[$#]\{[^}]*\}|\$\w+(->\w+)?/g) || []).join(' '));
const logsSecret = (m, text) => {
  const call = args(text, after(m)).join(',').split('\n').slice(0, 6).join('\n');
  return (code(call).match(/[A-Za-z_]\w*/g) || []).some((w) => SECRET.test(w) && !HARMLESS.test(w) && !AN_ID.test(w) && !/^(hash|mask|redact)/i.test(w))
    && !/\b(mask|redact|hash)\w*\s*\(/i.test(call);
};

// ---- server requests built from user input ----
const SSRF = {
  express: [/(?<![\w.])(fetch|got|request)\s*\(|\baxios(\.(get|post|put|patch|delete|request))?\s*\(|\bhttps?\.(get|request)\s*\(/, /\breq(uest)?\.(query|body|params|headers)\b|\bsearchParams\.get\(|\breq(uest)?\.json\(\)|\bformData\.get\(/],
  fastapi: [/\b(requests|httpx|client|session)\.(get|post|put|patch|delete|head|request)\s*\(|\burlopen\s*\(/, /\brequest\.(query_params|path_params|GET|POST|data|args|json|form)\b/],
  spring: [/\.(getForObject|getForEntity|postForObject|postForEntity|exchange)\s*\(|\bnew\s+URL\s*\(|\.uri\s*\(/, /\brequest\.getParameter\(/],
  aspnet: [/\.(GetAsync|GetStringAsync|GetStreamAsync|GetByteArrayAsync|PostAsync|PutAsync|DeleteAsync)\s*\(/, /\bRequest\.(Query|Form|Headers)\b/],
  laravel: [/\bHttp::(get|post|put|patch|delete)\s*\(|\b(file_get_contents|curl_init)\s*\(|\$\w+->request\s*\(/, /\$request->|\brequest\(|\$_(GET|POST|REQUEST)\b/],
  rails: [/\b(Net::HTTP\.(get|get_response|post)|URI\.open|HTTParty\.(get|post)|Faraday\.(get|post)|RestClient\.(get|post))\s*\(/, /\bparams\b/],
};
SSRF.nextjs = SSRF.express; SSRF.django = SSRF.fastapi;
const esc = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
function userNames(fw, text) {
  const names = new Set();
  // handler parameters that the framework fills from the request
  const bound = fw === 'spring' ? /@(?:RequestParam|PathVariable|RequestBody|RequestHeader)(?:\([^)]*\))?\s+(?:final\s+)?[\w<>[\]]+\s+(\w+)/g
    : fw === 'aspnet' ? /\[From(?:Query|Body|Route|Form|Header)[^\]]*\]\s*[\w<>[\]?]+\s+(\w+)/g : null;
  if (bound) for (const m of text.matchAll(bound)) names.add(m[1]);
  if (fw === 'fastapi') for (const m of text.matchAll(/@\w+\.(?:get|post|put|patch|delete)\(.*\n(?:\s*@.*\n)*\s*(?:async\s+)?def\s+\w+\(([^)\n]*)\)/g)) {
    for (const p of m[1].split(',')) if (!/Depends|Request\b/.test(p)) names.add(p.split(/[:=]/)[0].trim());
  }
  const assign = [...text.matchAll(/^[ \t]*(?:(?:const|let|var|final|String|string)\s+)?(\{[^}=\n]*\}|\$?[A-Za-z_]\w*)[ \t]*=(?![=>])[ \t]*(.+)$/gm)];
  for (let pass = 0; pass < 2; pass++) for (const [, lhs, rhs] of assign) {
    if (!startsWithUser(fw, rhs, names) && !(lhs[0] === '{' && SSRF[fw][1].test(rhs))) continue;
    for (const part of lhs.replace(/[{}]/g, '').split(',')) { const n = part.split(':').pop().trim(); if (n) names.add(n); }
  }
  names.delete('');
  return names;
}
// only a value that can choose the host counts: the URL must begin with user input
function startsWithUser(fw, expr, names) {
  const e = expr.trim().replace(/^(await\s+)?((new\s+)?(URL|URI|Uri)(\.create|\.parse)?\s*\(\s*|URI\(\s*|url\s*[:=]\s*)?/, '')
    .replace(/^[fF$]?["'`](?=[$#]?\{)[$#]?\{\s*/, '').replace(/^"(?=\$)/, '');
  const source = SSRF[fw][1].exec(e);
  if (source && /^[\w$.>-]*$/.test(e.slice(0, source.index))) return true;
  return [...names].some((n) => new RegExp(`^${esc(n)}(?![\\w$])`).test(e));
}
const ssrf = (fw) => (m, text) => {
  if (/allow(ed)?_?(list|hosts?|urls?|domains?|origins?)|\.host(name)?\b|validate_?url/i.test(text)) return false;
  const names = userNames(fw, text), a = args(text, after(m));
  // Java and some clients take the method first
  return (/request\s*\($/.test(m[0]) && /^\s*["'](GET|POST|PUT|DELETE|PATCH)/i.test(a[0]) ? a.slice(1, 2) : a.slice(0, 1)).some((x) => startsWithUser(fw, x, names));
};

// ---- the rules ----
const LINK = { A01: 'https://owasp.org/Top10/A01_2021-Broken_Access_Control/', A07: 'https://owasp.org/Top10/A07_2021-Identification_and_Authentication_Failures/', A09: 'https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/', A10: 'https://owasp.org/Top10/A10_2021-Server-Side_Request_Forgery_%28SSRF%29/' };
const r = (id, owasp, severity, framework, re, fix, when) => ({ id, engine: 'access', owasp, severity, framework, files: EXT[framework], re, fix: `${fix} (OWASP ${owasp})`, link: LINK[owasp], when });
const route = (kind, id, severity, fix) => FRAMEWORKS.map((fw) => {
  const [re, read] = ROUTES[fw];
  return r(id, 'A01', severity, fw, re, fix, (m, text, line, lines, file) => exposed(kind, read(m, text, file)));
});
const each = (id, owasp, severity, fix, table) => Object.entries(table).flatMap(([fws, [re, when]]) => fws.split(' ').map((fw) => r(id, owasp, severity, fw, re, fix, when)));
const also = (other) => (m, text) => other.test(text);

const corsJs = (m, text) => /credentials["']?\s*:\s*true|Allow-Credentials["']?\s*[,:]\s*(value\s*:\s*)?["']?true/i.test(text) && !/allow(ed)?_?(list|origins?)/i.test(text);
const jsCors = [/\borigin["']?\s*:\s*(true\b|["']\*["']|\(\s*\w+\s*,\s*(\w+)\s*\)\s*=>\s*\2\(\s*null\s*,\s*true)|Allow-Origin["']?\s*[,:]\s*(value\s*:\s*)?(["']\*["']|req(uest)?\.headers)/i, corsJs];
const jsJwt = [/\b(jwt|jsonwebtoken)\.decode\s*\(|\bdecodeJwt\s*\(|\balgorithms\s*:\s*\[\s*["']none["']/i, (m, text) => /none/i.test(m[0]) || !/\bjwt\.verify\b|\bjwtVerify\b|jsonwebtoken\.verify/.test(text)];
const jsCookie = [/\b(httpOnly|secure)\s*:\s*false\b/, also(/cookie|session/i)];
const pyJwt = [/["']verify_signature["']\s*:\s*False|\bjwt\.decode\([^)\n]*\bverify\s*=\s*False|algorithms\s*=\s*\[\s*["']none["']/];
const spCors = [/(origins|originPatterns)\s*=\s*\{?\s*"\*"|allowedOrigin(s|Patterns)\s*\(\s*"\*"|addAllowedOrigin(Pattern)?\(\s*"\*"/, also(/allowCredentials\s*=\s*"true"|(allowCredentials|setAllowCredentials)\s*\(\s*(Boolean\.)?(true|TRUE)/)];

export const RULES = [
  ...route('admin', 'admin-route-without-auth', 'high', 'require sign-in and an admin role check before this route'),
  ...route('write', 'write-route-without-auth', 'medium', 'check who is calling before changing data, or record why this route is public'),
  ...each('cors-any-origin-with-credentials', 'A01', 'high', 'list the allowed origins when credentials are sent', {
    'express nextjs': jsCors,
    fastapi: [/allow_origins\s*=\s*\[\s*["']\*["']|allow_origin_regex\s*=\s*r?["']\.\*["']/, also(/allow_credentials\s*=\s*True/)],
    django: [/^CORS_(ALLOW_ALL_ORIGINS|ORIGIN_ALLOW_ALL)\s*=\s*True/m, also(/^CORS_ALLOW_CREDENTIALS\s*=\s*True/m)],
    spring: spCors,
    aspnet: [/\.AllowAnyOrigin\s*\(|\.SetIsOriginAllowed\s*\(\s*\(?\s*\w+\s*\)?\s*=>\s*true/, also(/\.AllowCredentials\s*\(/)],
    laravel: [/["']allowed_origins(_patterns)?["']\s*=>\s*\[\s*["'](\*|\/\.\*\/)["']/, also(/["']supports_credentials["']\s*=>\s*true/)],
    rails: [/\borigins\s+["']\*["']|\borigins\s+\/\.\*\//, also(/credentials:\s*true/)],
  }),
  ...each('jwt-not-verified', 'A07', 'high', 'verify the token signature with a fixed algorithm before trusting any claim', {
    'express nextjs': jsJwt,
    'fastapi django': pyJwt,
    spring: [/\.(parseClaimsJwt|parsePlaintextJwt|parseUnsecuredClaims|parseUnsecuredContent)\s*\(|\bJWT\.decode\s*\(/, (m, text) => !/JWT\.decode/.test(m[0]) || !/\.verify\s*\(/.test(text)],
    aspnet: [/\b(ValidateIssuerSigningKey|RequireSignedTokens)\s*=\s*false|\.ReadJwtToken\s*\(/, (m, text) => !/ReadJwtToken/.test(m[0]) || !/ValidateToken(Async)?\s*\(/.test(text)],
    laravel: [/base64_decode\s*\([^;\n]*explode\s*\(\s*["']\.["']\s*,\s*\$\w*(token|jwt)/i],
    rails: [/\bJWT\.decode\s*\(?[^,\n]+,\s*[^,\n]+,\s*false\b/],
  }),
  ...each('weak-cookie-flags', 'A07', 'high', 'set the cookie HttpOnly and Secure', {
    'express nextjs': jsCookie,
    fastapi: [/\b(httponly|secure|https_only)\s*=\s*False\b/, also(/set_cookie|SessionMiddleware/)],
    django: [/^(SESSION|CSRF)_COOKIE_(SECURE|HTTPONLY)\s*=\s*False/m],
    spring: [/\.(setHttpOnly|setSecure|httpOnly|secure)\s*\(\s*false\s*\)/, also(/Cookie/)],
    aspnet: [/\b(HttpOnly|Secure)\s*=\s*false\b|CookieSecurePolicy\.None\b/, also(/Cookie/)],
    laravel: [/["'](secure|http_only)["']\s*=>\s*(env\(\s*["']\w+["']\s*,\s*)?false\b/, also(/cookie|session/i)],
    rails: [/\b(httponly|secure):\s*false\b/, also(/cookie|session/i)],
  }),
  ...FRAMEWORKS.map((fw) => r('secret-in-log', 'A09', 'medium', fw, LOG[fw], 'do not write passwords, tokens or keys to logs; log an id or a masked value', logsSecret)),
  ...FRAMEWORKS.map((fw) => r('request-from-user-input', 'A10', 'high', fw, SSRF[fw][0], 'choose the host from an allow list; never fetch a URL the caller controls', ssrf(fw))),
];

const uses = {
  express: (f, t) => JS.test(f) && /\bfrom\s+["']express["']|\brequire\(\s*["']express["']/.test(t),
  nextjs: (f, t) => (JS.test(f) && /\bfrom\s+["']next(\/[\w-]+)?["']/.test(t)) || /(^|\/)next\.config\.[cm]?[jt]s$/.test(f),
  fastapi: (f, t) => PY.test(f) && /^\s*(from|import)\s+fastapi\b/m.test(t),
  django: (f, t) => PY.test(f) && /^\s*(from|import)\s+(django|rest_framework)\b/m.test(t),
  spring: (f, t) => JVM.test(f) && /^\s*import\s+org\.springframework\./m.test(t),
  aspnet: (f, t) => CS.test(f) && /Microsoft\.AspNetCore|\[ApiController\]|WebApplication\.CreateBuilder/.test(t),
  laravel: (f, t) => PHP.test(f) && /\bRoute::|\bIlluminate\\/.test(t),
  rails: (f, t) => RB.test(f) && /ApplicationController|ActionController|Rails\.application/.test(t),
};
// a guard for the whole app lives in another file: the route may be covered, so only warn
const GLOBAL = {
  nextjs: (f, t) => /(^|\/)(middleware|proxy)\.[jt]s$/.test(f) && AUTH.test(t),
  spring: (f, t) => /authorizeHttpRequests|authorizeRequests/.test(t) && /authenticated\(\)|hasRole|hasAuthority/.test(t),
  aspnet: (f, t) => /FallbackPolicy|new\s+AuthorizeFilter/.test(t),
  django: (f, t) => /LoginRequiredMiddleware|DEFAULT_PERMISSION_CLASSES[^\]\n]*IsAuthenticated/.test(t),
  rails: (f, t) => /(^|\/)application_controller\.rb$/.test(f) && RAILS_GUARD.test(t),
};
const CATEGORIES = ['A01 Broken Access Control', 'A07 Identification and Authentication Failures', 'A09 Security Logging and Monitoring Failures', 'A10 Server-Side Request Forgery'];
const GAPS = ['A01: object-level access (one user reading another user\'s record)', 'A07: password strength, brute force limits, session expiry', 'A09: missing audit logs and alerting'];

const COMMENT = /^\s*(\/\/|#|\/\*|\*)/;
// -> { applicable, findings, checked, notChecked }
export function accessScan(files, read) {
  const texts = files.filter((f) => !skipped(f) && Object.values(EXT).some((x) => x.test(f)))
    // shortcut: files over 1 MiB (generated bundles) are skipped
    .map((f) => [f, read(f).replace(/\r/g, '')]).filter(([, t]) => t.length < 1 << 20);
  const found = FRAMEWORKS.filter((fw) => texts.some(([f, t]) => uses[fw](f, t)));
  const guarded = new Set(found.filter((fw) => GLOBAL[fw] && texts.some(([f, t]) => GLOBAL[fw](f, t))));
  const findings = [];
  for (const [f, t] of texts) {
    const could = found.filter((fw) => EXT[fw].test(f));
    let fw = could.find((x) => uses[x](f, t)) || could.at(-1);
    if (found.includes('nextjs') && /(^|\/)(app\/(.*\/)?route|pages\/api\/.*)\.[cm]?[jt]sx?$/.test(f)) fw = 'nextjs';
    else if (fw === 'nextjs' && found.includes('express') && !uses.nextjs(f, t)) fw = 'express';
    if (!fw) continue;
    const lines = t.split('\n');
    const rules = RULES.filter((x) => x.framework === fw
      // Next.js routes exist only in route files
      && !(fw === 'nextjs' && x.id.endsWith('-route-without-auth') && !/(^|\/)(app\/(.*\/)?route|pages\/api\/.*)\.[cm]?[jt]sx?$/.test(f)));
    for (const x of rules) {
      const bound = x.when && { ...x, when: (...a) => x.when(...a, f) };
      for (const hit of match([bound || x], f, t)) {
        if (COMMENT.test(lines[hit.line - 1])) continue;
        const severity = guarded.has(fw) && x.id === 'admin-route-without-auth' ? 'medium' : hit.severity;
        findings.push({ ...hit, severity, owasp: x.owasp, framework: fw });
      }
    }
  }
  return {
    applicable: found.length > 0, findings,
    checked: { categories: found.length ? CATEGORIES : [], frameworks: found },
    notChecked: { categories: found.length ? GAPS : [...CATEGORIES, ...GAPS], frameworks: [...FRAMEWORKS.filter((x) => !found.includes(x)).map((x) => `${x} (not found)`), 'any other framework (not supported)'] },
  };
}
