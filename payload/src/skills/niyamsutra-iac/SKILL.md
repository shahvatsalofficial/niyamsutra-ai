---
name: niyamsutra-iac
description: Write configuration and infrastructure-as-code (Terraform, Bicep, CloudFormation, Helm, Docker, CI config) with plan review, least privilege and no secrets (3B).
---
# Configuration and infrastructure as code

1. Use the IaC tool and module layout already in the repo. Pin provider/image/action versions.
2. Least privilege: no wildcard IAM, no public storage/ports unless the design says so, encryption on, network scoped. Check `03-security.md`.
3. Secrets: never in code, variables files, state or CI logs; reference a secret manager or CI secret by name only.
4. Validate before you ask for review: `terraform fmt -check && terraform validate && terraform plan` (or the equivalent: `bicep build`, `cfn-lint`, `helm lint`, `docker build`), and attach the plan summary (resources to add/change/DESTROY) to the PR.
5. Anything that destroys or replaces a resource needs an explicit note and a rollback/restore plan.
6. Tests: policy-as-code or lint rules (tflint, checkov, conftest, trivy config) in the same PR where available.
7. Changes to CI workflows or the gate config (`.github/workflows`, `.niyamsutra/`) need a code-owner review; say so in the PR.
8. Run `niyamsutra gate`; ask the human to approve (`niyamsutra-hitl`).
