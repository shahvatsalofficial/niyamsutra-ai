# CI/CD and releases

**In short:** The same [gate](16-limits-and-glossary.md#glossary) runs on your [CI](16-limits-and-glossary.md#glossary). This page covers workflows, branch protection, releases and upgrades.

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

## Try it

See what branch protection would be set. Without `--apply` nothing is sent:

```bash runnable
npx niyamsutra protect
```

You will see:

```text output
Would run (add --apply to send; this changes GitHub settings):
```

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

## Publishing needs a green gate

The npm release and the website deploy first wait until CI, quality, security and CodeQL passed on the same commit. A red, cancelled or missing result stops them, also when you start the workflow by hand. On a pull request the packed file list is checked and `npm publish --dry-run` runs. After a publish, the new version is installed in an empty folder; if that fails, an issue is opened with the `npm deprecate` command. A merge made by auto-merge starts no workflows, so a scheduled catch-up starts them.

## When main turns red

A failed gate on main opens one issue. If a bot made the merge, a revert pull request is opened too; a person reviews and merges it. A person's commit is never reverted, and nothing is force pushed. The issue closes when the gate is green again. The revert needs the repository setting "Allow GitHub Actions to create and approve pull requests".

## Fast and full tests

`npm run precheck` is the fast set (a few minutes). `node tests/selftest.mjs` is the full set; `--only=selftest17` runs one file and `--seed=7` changes the fixed random order. CI runs the full set in two shards per system, and the check "full self-test" adds them up: a missing or failed part, or fewer assertions than the floor, fails it. The acceptance checks run in two shards the same way.

## CI templates

The workflows installed into your project pin every action to a commit and every container to a digest, check a sha256 for each download, use a read-only token and cancel superseded runs.

- **Windows gate:** set the repository variable `NIYAMSUTRA_RUNNER` to `windows-latest`.
- **Updates:** the weekly run opens one issue when a newer kit is published; Dependabot keeps action pins current.
- **Scanners:** gitleaks 8.30.1, osv-scanner 2.8.1, Semgrep 1.190.0 with the `p/default` rules and metrics off. Betterleaks was looked at and not adopted: gitleaks is still maintained and widely reviewed.

## Local checks and dependency updates

`npm run check:all` runs the pull request checks on your machine. Steps that only CI can run (Docker lint, browser checks, CodeQL, zizmor, dependency review, the reusable action) are printed as NOT_RUN.

The quality workflow also checks that the version is the same everywhere, the [skill](16-limits-and-glossary.md#glossary) folders, action pins and a test coverage floor that is never lowered. Dependabot runs weekly with a 7 day cooldown and groups minor and patch action updates. `npm run check:dependabot-settings` reads the repository settings (needs an admin `gh` login, changes nothing).

Release notes come from the CHANGELOG section of the version. `npm run repo-meta` compares the GitHub About text and topics with `.github/repo-meta.json` without changing them.

The security workflow scans the whole git history for keys with the kit's own leak rules; known fake values are listed with a reason in `.github/secret-allow.json`. `npm run check:repo-settings` reads the repository security settings and changes nothing without `--apply`. Manual steps when automation is off: [maintaining](https://github.com/shahvatsalofficial/niyamsutra-ai/blob/main/documents/maintaining.md).
