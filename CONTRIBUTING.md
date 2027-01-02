# Contributing

Thank you for helping. The kit is small on purpose: Node only, no dependencies, one source for everything.

## The five rules
1. **Edit the source, never a generated file.** Source is `payload/` (scripts, skills, templates, docs sources) and `tools/` (builders). Generated: `ready/`, the root guides (`COMPLETE-GUIDE.*`, `GETTING-STARTED.html`, `NiyamSutra-Developer-Guide.html`, `AUDIT-REPORT-*.html`, `SCAN-GUIDE.html`), the tool files `gen` writes into a project.
2. **No dependencies.** Node 22+ standard library only. If a feature needs a binary, it uses one the machine already has (like the browser engine) and says so.
3. **Nothing leaves the machine without a yes and a receipt.** Anything that sends data goes through `egress()` first and refuses to send if the receipt cannot be written.
4. **Human decisions stay human.** Approving, lifting a freeze, stamping a release, running a merge train, signing in to a browser: refused in an AI agent shell. Add new ones to the human-only list in `payload/scripts/gate.mjs` and to the tests.
5. **Say what you did not verify.** Docs and the changelog name what was tested and what was not.

## Set up and run the tests
```
git clone https://github.com/shahvatsalofficial/niyamsutra-ai.git
cd niyamsutra-ai
node tests/selftest.mjs        # the full set, in parallel; it prints the final count
node tests/selftest17.mjs      # one part, a few minutes (also selftest14 ... selftest16)
```
Tests that need a browser use Chrome, Edge, Brave or Chromium on your machine (`NIYAMSUTRA_BROWSER` points at one). Without a browser they say SKIPPED.

## Fast and full tests

`npm run precheck` is the fast set (a few minutes). `node tests/selftest.mjs` is the full set; `--only=selftest17` runs one file and `--seed=7` changes the fixed random order. CI runs the full set in two shards per system, and the check "full self-test" adds them up: a missing or failed part, or fewer assertions than the floor, fails it. The acceptance checks run in two shards the same way.

## Changing things
- **A skill:** `payload/src/skills/<name>/SKILL.md`. Front matter `name` (same as the folder, prefix `niyamsutra-`), `description` (at most 260 characters), optional `manual: true` for skills that ship, deploy or delete. Add it to a group in `tools/skill-groups.mjs` (a test fails if you forget). A skill may not share a name with a role in `payload/src/agents`.
- **A command:** `payload/scripts/<name>.mjs` exporting `run(args)`; register it in `payload/scripts/niyamsutra.mjs` (MAP and HELP); add it to the command table in `tools/build-complete-guide.mjs`; add tests.
- **A tool layout** (a new AI tool): `payload/scripts/gen.mjs` (build), `payload/scripts/toolcalls.mjs` (how to call a skill, tier), `tools/build-ready.mjs` (label); mark it `experimental` until someone has opened it in the real tool.
- After changes: `npm run build && node tools/build-samples.mjs && node tools/build-site.mjs`.

## Publishing needs a green gate

The npm release and the website deploy first wait until CI, quality, security and CodeQL passed on the same commit. A red, cancelled or missing result stops them, also when you start the workflow by hand. On a pull request the packed file list is checked and `npm publish --dry-run` runs. After a publish, the new version is installed in an empty folder; if that fails, an issue is opened with the `npm deprecate` command. A merge made by auto-merge starts no workflows, so a scheduled catch-up starts them.

## When main turns red

A failed gate on main opens one issue. If a bot made the merge, a revert pull request is opened too; a person reviews and merges it. A person's commit is never reverted, and nothing is force pushed. The issue closes when the gate is green again. The revert needs the repository setting "Allow GitHub Actions to create and approve pull requests".

## Pull requests
One concern per PR, tests included, the template filled in. Sign off every commit (`git commit -s`, Developer Certificate of Origin). Commit messages: `type(scope): summary` (feat, fix, docs, test, chore ...). If an AI tool wrote part of it, say so (`AI-Assisted: yes`); a person must have read every line.

## Security
Do not open public issues for vulnerabilities. See `SECURITY.md`.

## Licence
Apache-2.0 (see `LICENSE`). By contributing you agree your contribution is under the same licence.
