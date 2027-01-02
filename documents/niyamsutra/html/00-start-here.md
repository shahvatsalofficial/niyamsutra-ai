# Start here

**In short:** One rulebook, one quality [gate](16-limits-and-glossary.md#glossary) and one human approval for your AI coding tools.
New to it? Read "New here?" below; it takes five minutes.

NiyamSutra AI puts **one rulebook, one quality gate and one human approval step** around the AI coding tools your team already uses.

*Niyam* means rule. *Sutra* means thread: one thread of rules through every tool.

![The journey of one change from request to merge](../../img/journey.svg)

## Uninstall

`npx niyamsutra uninstall` removes what `init` added and puts back what it changed. A file you edited since then is kept and listed. It runs only in your own terminal, not in a shell that an AI tool runs. Projects installed with 0.4.0 or older have no install record, so remove those by hand.

## New here?

**What it is.** A free kit that lives in your repository. It gives every AI coding tool the same rules, checks each change, and records which person approved it.

**Who needs it.** Anyone whose team lets an AI tool write code: developers, leads, reviewers and security people.

**Five-minute try.** You need Node.js 22 or newer and git. In any project folder, run:

```bash runnable bare
npx niyamsutra scan
```

You will see:

```text output
NOTE: kit not installed in this project. Install it (install.cmd / install.sh / ready/) to fix the 1A-1C items.
```

**What you will see.** A score line for three levels, a short "Do next" list, and a report file at `.niyamsutra/reports/niyamsutra-maturity.html`. Your numbers depend on your project. Your code is not changed.

**Next step.** Follow the [Quick start](02-quick-start.md) to install it on one project.

## Which file does what

These appear after `npx niyamsutra init --light --tools=claude`. Other tools get their own rule files.

| File or folder | What it does | Do you edit it? |
|---|---|---|
| `.niyamsutra/niyamsutra.config.json` | Settings and your build and test commands | Yes, a person |
| `.niyamsutra/src/` | Your rules, [skills](16-limits-and-glossary.md#glossary), roles and templates | Yes |
| `.niyamsutra/scripts/` | The commands, including the gate | No |
| `.niyamsutra/data/events/` | Records of approvals, findings and decisions | No, only commands add to it |
| `.niyamsutra/reports/` | Gate and maturity reports | No. Commit the branch reports |
| `.niyamsutra/docs/` | Offline guides | No |
| `.niyamsutra/.kit-manifest.json` | List of what the installer wrote | No |
| `.githooks/` | Checks that run on commit and push | No |
| `CLAUDE.md`, `.claude/` | Rules, roles and [hooks](16-limits-and-glossary.md#glossary) for Claude Code | Change the source in `.niyamsutra/src/`, then run `gen` |
| `.github/workflows/niyamsutra*.yml` | Runs the gate on pull requests | Rarely |
| `.github/CODEOWNERS`, pull request template, `dependabot.yml` | Reviewers, checklist, updates | Yes |
| `.gitignore`, `.gitattributes` | Keeps temporary files out, pins line endings | Yes |

To take it all out again, see [How to remove it](20-remove-it.md).

## Three ideas, and you know the whole product

| Idea | In plain words |
|---|---|
| Same rules everywhere | Write a rule once. Every AI tool gets it in its own format |
| Check, do not just ask | A gate fails when tests are missing or a secret slips in, on your laptop and in [CI](16-limits-and-glossary.md#glossary) |
| People decide | A named person approves the exact code. Change the code and the approval is gone |

## Try it in one minute

```bash
npx niyamsutra scan
```

Nothing is installed. You get a report of where your project stands. See it happen in [real-world scenarios](17-scenarios.md).

## Pick your path

| You are | Read in this order |
|---|---|
| A manager or lead | [Executive overview](01-executive-overview.md), [Real-world scenarios](17-scenarios.md), [Limits and honest status](16-limits-and-glossary.md) |
| A developer, first day | [Quick start](02-quick-start.md), [How to use it](03-how-to-use.md), [Troubleshooting and FAQ](15-troubleshooting-faq.md) |
| A business analyst or tester | [Functional specification](04-functional-specification.md), [Skills and roles](12-skills-and-roles.md) |
| An architect | [Architecture](06-architecture.md), [Technical reference](05-technical-reference.md) |
| A security reviewer | [Security and privacy](10-security-and-privacy.md), [Gate and approvals](09-quality-gate-and-approvals.md), [Testing and proof](14-testing-and-proof.md) |
| A platform or DevOps engineer | [CI/CD and releases](13-ci-cd-and-releases.md), [Configuration](08-configuration.md) |

## The sixty-second version

```bash
npx niyamsutra scan                    # how mature is this project today? changes nothing but a report
npx niyamsutra init --tools=claude,cursor
npx niyamsutra gate                    # the same checks your CI will run
```

Requirements: Node.js 22 or newer and git. No packages are installed with it.
