// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Secret rules used by the gate, redact and memory. Order matters: the first match names the finding.
export const RULES_VERSION = '2026.12.1';

export const entropy = (s) => { const n = {}; for (const c of s) n[c] = (n[c] || 0) + 1; return -Object.values(n).reduce((a, k) => a + (k / s.length) * Math.log2(k / s.length), 0); };
// values that stand for a secret but are not one (only the generic rules skip them; a real provider format is always reported)
export const PLACEHOLDER = /^(x{4,}|\*{3,}|\.{3,}|(change|replace)[-_]?me.*|(your|my)[-_].*|<.*>|\[.*\]|(example|dummy|placeholder|sample|fake|redacted|not[-_]?set|to[-_]?do).*|.*[-_]here)$/i;
const CODE_LINE = /process\.env|os\.environ|getenv|ENV\[|\$\{|\{\{|import\.meta|\(|=>/;
const literal = (v) => !PLACEHOLDER.test(v) && !/^(true|false|null|undefined|required|optional|string|number|boolean)$/i.test(v);

const R = 'rotate';
const rule = (id, name, provider, regex, rotate, ok, severity = 'high') => ({ id, name, provider, regex, severity, [R]: rotate, ok });

export const RULES = [
  rule('aws-access-key', 'AWS access key', 'AWS', /AKIA[0-9A-Z]{16}/, 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html', null, 'critical'),
  rule('aws-temp-key', 'AWS temporary access key', 'AWS', /\bASIA[0-9A-Z]{16}\b/, 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_disable-perms.html'),
  rule('private-key', 'Private key', 'Any', /-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html', null, 'critical'),
  rule('github-token', 'GitHub token', 'GitHub', /gh[pousr]_[A-Za-z0-9]{36,}/, 'https://github.com/settings/tokens', null, 'critical'),
  rule('github-fine-grained', 'GitHub fine-grained token', 'GitHub', /github_pat_[A-Za-z0-9_]{50,}/, 'https://github.com/settings/tokens?type=beta', null, 'critical'),
  rule('gitlab-token', 'GitLab token', 'GitLab', /\bglpat-[A-Za-z0-9_-]{20,}/, 'https://gitlab.com/-/user_settings/personal_access_tokens'),
  rule('slack-token', 'Slack token', 'Slack', /xox[baprs]-[A-Za-z0-9-]{10,}/, 'https://api.slack.com/apps'),
  rule('slack-webhook', 'Slack webhook URL', 'Slack', /hooks\.slack\.com\/(services|workflows)\/T[A-Za-z0-9_]+\/[A-Za-z0-9_]+\/[A-Za-z0-9_]{16,}/, 'https://api.slack.com/apps'),
  rule('discord-webhook', 'Discord webhook URL', 'Discord', /discord(app)?\.com\/api\/webhooks\/\d{16,}\/[A-Za-z0-9_-]{40,}/, 'https://support.discord.com/hc/en-us/articles/228383668'),
  rule('google-api-key', 'Google API key', 'Google', /AIza[0-9A-Za-z_-]{35}/, 'https://console.cloud.google.com/apis/credentials'),
  rule('google-oauth-secret', 'Google OAuth client secret', 'Google', /GOCSPX-[A-Za-z0-9_-]{28}/, 'https://console.cloud.google.com/apis/credentials'),
  rule('stripe-live-key', 'Stripe live key', 'Stripe', /\b[rs]k_live_[0-9a-zA-Z]{16,}/, 'https://dashboard.stripe.com/apikeys', null, 'critical'),
  rule('stripe-webhook-secret', 'Stripe webhook secret', 'Stripe', /\bwhsec_[A-Za-z0-9]{32,}/, 'https://dashboard.stripe.com/webhooks'),
  rule('sendgrid-key', 'SendGrid key', 'SendGrid', /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/, 'https://app.sendgrid.com/settings/api_keys'),
  rule('twilio-key', 'Twilio API key', 'Twilio', /\bSK[0-9a-f]{32}\b/, 'https://console.twilio.com/us1/account/keys-credentials/api-keys'),
  rule('huggingface-token', 'Hugging Face token', 'Hugging Face', /\bhf_[A-Za-z0-9]{34,}\b/, 'https://huggingface.co/settings/tokens'),
  rule('pypi-token', 'PyPI token', 'PyPI', /\bpypi-AgEIcHlwaS5vcmc[A-Za-z0-9_-]{40,}/, 'https://pypi.org/manage/account/token/'),
  rule('npm-token', 'npm token', 'npm', /\bnpm_[A-Za-z0-9]{36}/, 'https://www.npmjs.com/settings/~/tokens', null, 'critical'),
  rule('shopify-token', 'Shopify token', 'Shopify', /\bshp(at|ss|ca|pa)_[a-fA-F0-9]{32}\b/, 'https://admin.shopify.com/store'),
  rule('databricks-token', 'Databricks token', 'Databricks', /\bdapi[a-f0-9]{32}(-\d)?\b/, 'https://docs.databricks.com/en/dev-tools/auth/pat.html'),
  rule('digitalocean-token', 'DigitalOcean token', 'DigitalOcean', /\bdo[opr]_v1_[a-f0-9]{64}\b/, 'https://cloud.digitalocean.com/account/api/tokens'),
  rule('anthropic-key', 'Anthropic key', 'Anthropic', /\bsk-ant-[A-Za-z0-9_-]{32,}/, 'https://console.anthropic.com/settings/keys', null, 'critical'),
  rule('openai-style-key', 'OpenAI-style key', 'OpenAI', /\bsk-[A-Za-z0-9_-]{32,}/, 'https://platform.openai.com/api-keys', null, 'critical'),
  rule('jwt', 'JWT', 'Any', /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, 'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html'),
  rule('url-credentials', 'Credentials in URL', 'Any', /:\/\/[^/\s:@]+:([^/\s@]{4,})@[\w.-]+/, '', (m) => !PLACEHOLDER.test(m[1]) && !/^\$|^\{/.test(m[1])),
  rule('azure-storage-key', 'Azure storage key', 'Azure', /AccountKey=[A-Za-z0-9+/=]{20,}/, 'https://learn.microsoft.com/azure/storage/common/storage-account-keys-manage', null, 'critical'),
  rule('bearer-token', 'Bearer token', 'Any', /authorization["']?\s*[:=]\s*["'`]?bearer\s+([A-Za-z0-9._~+/=-]{16,})/i, '', (m) => literal(m[1]) && entropy(m[1]) >= 3),
  rule('xml-password', 'Password in XML', 'Any', /<(password|passwd|pwd|secret|apikey|api-key)>\s*([^<\s]{6,})\s*<\//i, '', (m) => literal(m[2]) && !/^\$/.test(m[2])),
  rule('hardcoded-credential', 'Hard-coded credential', 'Any', /(?:password|passwd|secret|api[_-]?key|token)["']?\s*[:=]\s*['"]([^'"\s]{8,})['"]/i, '', (m) => literal(m[1])),
  // JSON / YAML / .properties style: "password": "x1234567", password: hunter2hunter2, token=abcd1234efgh
  rule('credential-assignment', 'Credential assignment', 'Any', /(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?key|token|private[_-]?key)[\w.-]{0,40}["']?\s*[:=]\s*["']?([A-Za-z0-9/+_=.@!$%^&*-]{8,})["']?[\s,;}\]]*$/i, '',
    (m, line) => /\d/.test(m[1]) && !/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)+$/.test(m[1]) && !CODE_LINE.test(line) && literal(m[1])),
  rule('yaml-password', 'Unquoted password', 'Any', /^\s*(?:-\s+)?[\w.-]*(?:password|passwd|pwd|secret):\s+([^\s'"#{}$<>|&,;()[\]]{8,})\s*$/i, '',
    (m) => literal(m[1]) && !m[1].startsWith('/') && !/^[A-Za-z_]\w*(\.\w+)+$/.test(m[1]) && (/[\d!@%^*+=/]/.test(m[1]) || (/[a-z]/.test(m[1]) && /[A-Z]/.test(m[1]) && entropy(m[1]) >= 3))),
  rule('unquoted-assignment', 'Unquoted secret assignment', 'Any', /^\s*(?:export\s+)?[A-Z0-9_]*(?:PASSWORD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY)[A-Z0-9_]*\s*=\s*([^\s'"#$][^\s#]{7,})/, '', (m) => literal(m[1])),
];
