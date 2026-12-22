# Start here

NiyamSutra AI is an agentic SDLC governance kit. It puts the same rules, skills, checks and human approvals into every AI coding tool a team uses, and keeps evidence of what happened.

*Niyam* means rule. *Sutra* means thread: one thread of rules through every tool.

## Pick your path

| You are | Read in this order |
|---|---|
| A manager or lead | [Executive overview](01-executive-overview.md), [Limits and honest status](16-limits-and-glossary.md) |
| A developer, first day | [Quick start](02-quick-start.md), [How to use it](03-how-to-use.md), [Troubleshooting and FAQ](15-troubleshooting-faq.md) |
| A business analyst or tester | [Functional specification](04-functional-specification.md), [Skills and roles](12-skills-and-roles.md) |
| An architect | [Architecture](06-architecture.md), [Technical reference](05-technical-reference.md) |
| A security reviewer | [Security and privacy](10-security-and-privacy.md), [Gate and approvals](09-quality-gate-and-approvals.md), [Testing and proof](14-testing-and-proof.md) |
| A platform or DevOps engineer | [CI/CD and releases](13-ci-cd-and-releases.md), [Configuration](08-configuration.md) |

## All chapters

1. [Executive overview](01-executive-overview.md)
2. [Quick start](02-quick-start.md)
3. [How to use it](03-how-to-use.md)
4. [Functional specification](04-functional-specification.md)
5. [Technical reference](05-technical-reference.md)
6. [Architecture](06-architecture.md)
7. [Command reference](07-cli-reference.md)
8. [Configuration](08-configuration.md)
9. [Quality gate and approvals](09-quality-gate-and-approvals.md)
10. [Security and privacy](10-security-and-privacy.md)
11. [AI tools and compatibility](11-ai-tools.md)
12. [Skills, roles and templates](12-skills-and-roles.md)
13. [CI/CD and releases](13-ci-cd-and-releases.md)
14. [Testing and proof](14-testing-and-proof.md)
15. [Troubleshooting and FAQ](15-troubleshooting-faq.md)
16. [Limits, roadmap and glossary](16-limits-and-glossary.md)

## The sixty-second version

```bash
npx niyamsutra scan                    # how mature is this project today? changes nothing but a report
npx niyamsutra init --tools=claude,cursor
npx niyamsutra gate                    # the same checks your CI will run
```

Requirements: Node.js 22 or newer and git. No packages are installed with it.
