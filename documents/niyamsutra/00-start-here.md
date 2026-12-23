# Start here

NiyamSutra AI puts **one rulebook, one quality gate and one human approval step** around the AI coding tools your team already uses.

*Niyam* means rule. *Sutra* means thread: one thread of rules through every tool.

![The journey of one change from request to merge](../img/journey.svg)

## Three ideas, and you know the whole product

| Idea | In plain words |
|---|---|
| Same rules everywhere | Write a rule once. Every AI tool gets it in its own format |
| Check, do not just ask | A gate fails when tests are missing or a secret slips in, on your laptop and in CI |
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
