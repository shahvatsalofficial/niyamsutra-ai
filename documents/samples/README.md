# Samples

Real output of the CLI on a small demo project. Regenerate with `node tools/build-samples.mjs`.

| Sample | Command | Exit code |
|---|---|---|
| [Maturity scan of a project without the kit](01-scan-before.txt) | `npx niyamsutra scan` | 0 |
| [Install into the project](02-init.txt) | `npx niyamsutra init . --tools=claude,cursor` | 0 |
| [Gate: code changed, no test](03-gate-missing-test.txt) | `npx niyamsutra gate` | 1 |
| [Gate: test added](04-gate-with-test.txt) | `npx niyamsutra gate` | 0 |
| [Gate: a credential in the change is blocked](05-gate-secret.txt) | `npx niyamsutra gate --staged` | 1 |
| [An AI agent cannot approve its own work](06-approve-by-ai-refused.txt) | `npx niyamsutra approve code --reviewer "AI Assistant"` | 1 |
| [Guard stops a destructive command](07-guard.txt) | `npx niyamsutra guard check "git push --force"` | 0 |
| [Doctor: is the setup healthy](08-doctor.txt) | `npx niyamsutra doctor` | 0 |
| [Maturity scan after install](09-scan-after.txt) | `npx niyamsutra maturity --no-gh` | 0 |
| [Which AI tools are served](10-tools.txt) | `npx niyamsutra tools` | 0 |

HTML reports: [maturity](sample-maturity-report.html), [gate](sample-gate-report.html).

Exit code 1 from a check means the check did its job and stopped something.
