// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
// Cloud, container and infrastructure-as-code checks. Files only, no cloud credentials.
import { match } from './pack.mjs';

const TF = /\.tf(vars)?$/i, YAML = /\.(ya?ml|json|tpl)$/i, ARM = /\.(bicep|json)$/i, ANY = /\.(tf|tfvars|ya?ml|json|bicep|tpl)$/i;
const AWS = 'https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/welcome.html';
const AZ = 'https://learn.microsoft.com/azure/security/fundamentals/best-practices-and-patterns';
const GCP = 'https://cloud.google.com/security/best-practices';
const K8S = 'https://kubernetes.io/docs/concepts/security/pod-security-standards/';
const r = (id, engine, severity, files, re, fix, link, when) => ({ id, engine, severity, files, re, fix, link, when });
const around = (lines, line, n) => lines.slice(Math.max(0, line - 1 - n), line + n).join('\n');
// 0.0.0.0/0 that reaches an admin or database port, in an inbound rule
const ADMIN = /\b(from_port|FromPort|to_port|ToPort|port|ports|destination_?[Pp]ort_?[Rr]ange|DestinationPortRange)\b["']?\s*[:=]\s*\[?\s*["']?(22|3389|3306|5432|1433|27017|6379|9200|0|-1|\*)["']?(?![\d])/;

export const RULES = [
  r('public-bucket', 'aws', 'high', ANY, /\bacl\b\s*[:=]\s*["']public-read(-write)?["']|AccessControl["']?\s*:\s*["']?PublicRead|block_public_(acls|policy)\s*=\s*false|BlockPublic(Acls|Policy)["']?\s*:\s*["']?false/i, 'keep the bucket private and block public access', AWS),
  r('public-blob', 'azure', 'high', ANY, /allow(_nested_items_to_be_public|BlobPublicAccess|_blob_public_access)["']?\s*[:=]\s*["']?true|publicAccess["']?\s*:\s*["'](Blob|Container)["']/, 'turn public blob access off', AZ),
  r('public-storage', 'gcp', 'high', ANY, /["']?\b(member|members)["']?\s*[:=]\s*\[?\s*["']all(Users|AuthenticatedUsers)["']/, 'grant named principals, not allUsers', GCP),
  r('open-admin-port', 'network', 'high', ANY, /0\.0\.0\.0\/0|["']::\/0["']|source_?[Aa]ddress_?[Pp]refix["']?\s*[:=]\s*["']\*["']|sourceRanges["']?\s*:\s*\[?\s*["']0\.0\.0\.0\/0/, 'allow admin and database ports only from your own addresses', AWS,
    (m, t, line, lines) => { const near = around(lines, line, 8); return ADMIN.test(near) && !/\begress\b|SecurityGroupEgress|Outbound/i.test(around(lines, line, 4)); }),
  r('wildcard-iam', 'aws', 'high', ANY, /["']?\bActions?["']?\s*[:=]\s*\[?\s*["']\*["']|["']?\bactions["']?\s*=\s*\[\s*["']\*["']/i, 'name the actions and resources the role needs', AWS, (m, t, line, lines) => !/Deny/.test(around(lines, line, 3))),
  r('wildcard-role', 'azure', 'high', ARM, /actions["']?\s*:\s*\[\s*["']\*["']/, 'use a built-in role with less than *', AZ),
  r('primitive-role', 'gcp', 'high', TF, /role\s*=\s*["']roles\/(owner|editor)["']/, 'use a narrow predefined role', GCP),
  r('privileged-pod', 'kubernetes', 'high', ANY, /\bprivileged["']?\s*[:=]\s*true|\bhost(Network|PID|IPC)["']?\s*:\s*true|allowPrivilegeEscalation["']?\s*:\s*true|\bSYS_ADMIN\b/, 'drop privileged mode and host namespaces', K8S),
  r('docker-socket', 'compose', 'high', YAML, /\/var\/run\/docker\.sock/, 'do not mount the Docker socket into a container', 'https://docs.docker.com/engine/security/'),
  r('unencrypted-store', 'aws', 'high', ANY, /\b(storage_encrypted|encrypted|at_rest_encryption_enabled)\s*=\s*false|\b(StorageEncrypted|Encrypted|AtRestEncryptionEnabled)["']?\s*:\s*["']?false/, 'turn encryption at rest on', AWS),
  r('unencrypted-store-azure', 'azure', 'high', ANY, /(infrastructure_encryption_enabled|encryption_at_host_enabled|encryptionAtHost)["']?\s*[:=]\s*["']?false/, 'turn infrastructure and host encryption on', AZ),
  r('insecure-transport', 'azure', 'high', ANY, /(supportsHttpsTrafficOnly|https_traffic_only_enabled|enable_https_traffic_only)["']?\s*[:=]\s*["']?false|minimumTlsVersion["']?\s*[:=]\s*["']TLS1_[01]["']/, 'require HTTPS and TLS 1.2 or newer', AZ),
  r('unencrypted-transport', 'gcp', 'high', ANY, /require_ssl\s*=\s*false|requireSsl["']?\s*:\s*false|ssl_mode\s*=\s*["']ALLOW_UNENCRYPTED/, 'require TLS to the database', GCP),
];
const SKIP = /(^|\/)(node_modules|vendor|\.niyamsutra|dist|tests?|__tests__|fixtures|\.github)\//i;
export function kind(file, text) {
  if (/\.tf(vars)?$/i.test(file)) return 'terraform';
  if (/\.bicep$/i.test(file)) return 'bicep';
  if (/(^|\/)(docker-)?compose[\w.-]*\.ya?ml$/i.test(file)) return 'compose';
  if (/(^|\/)serverless\.ya?ml$/i.test(file)) return 'serverless';
  if (/AWSTemplateFormatVersion|["']?Type["']?\s*:\s*["']?AWS::/.test(text)) return 'cloudformation';
  if (/["']https?:\/\/schema\.management\.azure\.com\//.test(text)) return 'arm';
  if (/^apiVersion:\s*\S/m.test(text) && /^kind:\s*\S/m.test(text)) return 'kubernetes';
  if (/(^|\/)templates\/.*\.(ya?ml|tpl)$/i.test(file) && /\{\{/.test(text)) return 'helm';
  return '';
}
// -> { applicable, kinds, findings, notRun }
export function cloudScan(files, read) {
  const findings = [], notRun = [], kinds = new Set();
  for (const f of files) {
    if (SKIP.test(f) || !/\.(tf|tfvars|ya?ml|json|bicep|tpl)$/i.test(f) || /(^|\/)(package(-lock)?\.json|tsconfig[\w.]*\.json)$/.test(f)) continue;
    const text = read(f);
    const k = kind(f, text.slice(0, 1 << 20));
    if (!k) continue;
    kinds.add(k);
    if (text.length > 1 << 20) { notRun.push(f + ' (too large)'); continue; }
    if (/\.json$/i.test(f)) { try { JSON.parse(text.replace(/^\uFEFF/, '')); } catch { notRun.push(f + ' (not valid JSON)'); continue; } }
    findings.push(...match(RULES, f, text));
  }
  return { applicable: kinds.size > 0, kinds: [...kinds], findings, notRun };
}
