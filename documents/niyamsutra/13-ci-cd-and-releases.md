# CI/CD and releases

## In your project

| Platform | Template | Where |
|---|---|---|
| GitHub Actions | `github-niyamsutra.yml`, `github-niyamsutra-main-watch.yml` | Written to `.github/workflows/` |
| GitLab CI | `gitlab-ci.niyamsutra.yml` | `.niyamsutra/ci/` |
| Azure Pipelines | `azure-pipelines.niyamsutra.yml` | `.niyamsutra/ci/` |

`--ci=central` or `--ci=none` skips writing workflows when your organisation manages them.

## Branch protection

```bash
npx niyamsutra protect            # prints the command
npx niyamsutra protect --apply    # applies it (needs gh and admin rights)
```

Where protection is not available (a private repository on GitHub Free) use `merge <PR> --yes`, which checks everything before merging.

## Release flow in your project

```mermaid
flowchart LR
  F[Fragment per branch] --> P[release plan]
  P --> S[A person stamps the version]
  S --> T[Tag]
```

## Upgrade a project

```bash
npx niyamsutra@latest upgrade --check
npx niyamsutra@latest upgrade --yes
```

Your edits are kept. Migrations run in version order.

## This repository

| Workflow | Does |
|---|---|
| `ci.yml` | Package test on Linux and Windows with Node 22, 24 and 26; full self-test on each system |
| `quality.yml` | The committed website matches its source and has no broken link; workflow lint |
| `security.yml` | Dependency review on pull requests, workflow security scan, zero-dependency check |
| `codeql.yml` | Static analysis |
| `scorecard.yml` | OpenSSF Scorecard |
| `pages.yml` | Publishes this documentation |
| `release.yml` | On a merge to `main` with a new version: full self-test, publishes to npm with provenance (trusted publishing, no token), then tags and creates the GitHub release |

To release: raise the version in `package.json`, `payload/VERSION` and `VERSION`, add the changelog entry, run `npm run build`, merge.

## CI templates

The workflows installed into your project pin every action to a commit and every container to a digest, check a sha256 for each download, use a read-only token and cancel superseded runs.

- **Windows gate:** set the repository variable `NIYAMSUTRA_RUNNER` to `windows-latest`.
- **Updates:** the weekly run opens one issue when a newer kit is published; Dependabot keeps action pins current.
- **Scanners:** gitleaks 8.30.1, osv-scanner 2.8.1, Semgrep 1.190.0 with the `p/default` rules and metrics off. Betterleaks was looked at and not adopted: gitleaks is still maintained and widely reviewed.
