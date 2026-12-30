## What and why


## How I checked it
- [ ] `node tests/selftest.mjs` passes (or the part of it that my change can affect: say which)
- [ ] New behaviour has a test; a bug fix has a test that failed before
- [ ] I edited `payload/` or `tools/` (never a generated file) and re-ran the builders that apply (`node tools/build-complete-guide.mjs`, `node tools/build-tool-docs.mjs`, `node tools/build-ready.mjs`)
- [ ] Docs and `payload/CHANGELOG.md` are updated

## Principles
- [ ] Node only, no new dependency
- [ ] Nothing leaves the machine without a yes and an egress receipt
- [ ] Human decisions stay human-only (approve, unfreeze, release stamp, queue run --yes ...)
- [ ] No secrets, tokens or personal data in code, tests or fixtures

## Not verified
What I could not test (a platform, a tool version, a real service):

## Required reviewers

- Request review from `@vatsalshah-ai` and `vatsalshah12`.
- OpenSSF Gold needs a second unrelated contributor and two-person review. Do not claim Gold.
