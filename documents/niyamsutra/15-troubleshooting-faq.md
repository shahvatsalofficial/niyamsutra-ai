# Troubleshooting and FAQ

**In short:** Fixes for common problems, then short answers to common questions.

Fixes for common problems, then plain answers to common questions.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Push refused: report missing or old | [Gate](16-limits-and-glossary.md#glossary) not run after the last commit | `gate`, then commit `.niyamsutra/reports` |
| "Files out of sync" | Source or tool list changed | `gen` |
| [Hooks](16-limits-and-glossary.md#glossary) do not run | `core.hooksPath` not set in this clone | `git config core.hooksPath .githooks`; on macOS and Linux also `chmod +x .githooks/*` |
| Scan shows many UNKNOWN | Platform answers missing or CLI not logged in | `setup`, or `gh auth login` |
| A tool's files are missing | Tool not selected | `setup --tools=...` |
| `approve` refused | You are in an AI [agent](16-limits-and-glossary.md#glossary) shell | Run it in your own terminal |
| `upgrade` says the kit is older | You installed an unpublished 1.x build earlier | `upgrade --force` |
| Anything else | | `doctor`, then open an issue |

## Try it

Every block prints an id. Ask what it means, with no network:

```bash runnable
npx niyamsutra explain NS-HUMAN-ONLY
```

You will see:

```text output
Why: Approvals and other decisions must come from a person, so an agent shell is refused.
```

## Questions

<!-- faq:start -->
### Basics

**What is NiyamSutra AI?**

A free kit for teams that code with AI. It gives your AI tools one set of rules. It checks each change and records who approved it. [More](01-executive-overview.md)

**What is an agentic SDLC?**

A way of building software where AI agents do much of the work. People set the rules, check the results and decide what ships. [More](01-executive-overview.md)

**How is it different from a rules file?**

A rules file only asks the AI to behave. This kit also checks the result, on your machine and in CI. It keeps a record of who accepted it. [More](09-quality-gate-and-approvals.md#checks)

**What does the gate check?**

It checks your branch for missing tests, secrets, change size and open review findings. It also runs your own build and test commands, once you set them. [More](09-quality-gate-and-approvals.md#checks)

### Who it is for

**Who is it for?**

Teams and single developers who let AI tools change code. Managers can read the reports to see what was checked and who approved it. [More](01-executive-overview.md)

**Can I use it on my own?**

Yes. You can run the scan and the gate alone. A second person is still better for review, because a name you type yourself is not a second opinion. [More](02-quick-start.md)

**Does it need a certain language?**

No. The gate runs your own build and test commands. The test content check knows JavaScript, TypeScript, Python, Java, C#, Go, PHP and Ruby. [More](09-quality-gate-and-approvals.md#what-counts-as-a-test)

### Install

**What do I need to install it?**

Node.js 22 or newer and git. The kit has no npm dependencies. [More](02-quick-start.md#before-you-begin)

**How do I install it?**

Run npx niyamsutra init in your project folder. Add --tools= with the names of the AI tools your team uses. [More](02-quick-start.md#2-install)

**Can I try it before I install?**

Yes. Run npx niyamsutra scan. It reads your project and writes only its own report. [More](02-quick-start.md#1-scan-first-nothing-installed)

**Can I install it without npm?**

Yes. Download the source from GitHub. Then run install.cmd on Windows or ./install.sh on Linux, followed by your project folder. [More](02-quick-start.md#without-npm)

**Does it work on macOS?**

It is not tested on macOS. It is plain Node.js, so it may work. Please report any problem you find. [More](16-limits-and-glossary.md#limits)

### AI tools

**Which AI coding tools does it work with?**

It has 23 built in, such as Claude Code, Cursor, GitHub Copilot, Codex, Gemini CLI and Kiro. Support levels differ. Some layouts are experimental and were not opened in the real tool. [More](11-ai-tools.md#tools)

**Does it work with Claude Code?**

Yes. Use --tools=claude. Hooks can stop risky commands and writes to protected files. Hooks are not a sandbox. [More](11-ai-tools.md#blocking-hooks)

**Does it work with Cursor?**

Yes. Use --tools=cursor. It writes rules, skills and a hook file. The hook was tested with a recorded input, not inside the app. [More](11-ai-tools.md#blocking-hooks)

**Does it work with GitHub Copilot?**

Yes. Use --tools=copilot. It writes rules, prompts and a hook file. The hook was tested with a recorded input, not inside the app. [More](11-ai-tools.md#blocking-hooks)

**Does it work with Codex?**

Yes. Use --tools=codex. Codex runs the project hook only after you trust it with /hooks. The hook was tested with a recorded input. [More](11-ai-tools.md#blocking-hooks)

**Does it work with Gemini CLI and Antigravity?**

Yes. Use --tools=gemini or --tools=antigravity. The Gemini CLI file layout is experimental. Both hooks were tested with recorded inputs only. [More](11-ai-tools.md#tools)

**Does it work with Kiro?**

Yes. Use --tools=kiro. It writes rules, skills and agents for Kiro. It adds no blocking hook there, so git hooks and CI do the checks. [More](11-ai-tools.md#tools)

### Offline and privacy

**Does it send my code anywhere?**

No, not on its own. There is no telemetry or account. Data leaves only when a command or your settings tell it to. Your AI tool has its own data rules. [More](10-security-and-privacy.md#when-data-leaves-your-machine)

**Does it work offline?**

Yes, the scan and the local gate run without a network. Set NIYAMSUTRA_OFFLINE=1 to stop the kit from making calls. Your own build commands may still use the network. [More](10-security-and-privacy.md#offline-and-privacy)

**Which commands send data?**

Some do, when you ask. Examples are the tracker push, the second opinion from another AI tool and the package risk check. Each of these leaves a receipt you can list. [More](10-security-and-privacy.md#offline-and-privacy)

### Security limits

**Does it prove my software is secure?**

No. It is not a certification, a sandbox or a security audit. It runs checks and records who accepted the result. [More](16-limits-and-glossary.md#limits)

**Can an AI agent get past the checks?**

Yes, it can try. Hooks on its machine can be skipped. Use CI with branch protection and required reviews as the real control. [More](06-architecture.md)

**Will it find every secret?**

No. It looks for known patterns and can miss unusual formats. Use a dedicated secret scanner as well. [More](10-security-and-privacy.md#protections-in-the-kit)

**Does the command guard stop every risky command?**

No. It reads the command text. It cannot see inside scripts, computed strings or variables, and it does not know every tool. [More](09-quality-gate-and-approvals.md#what-the-command-guard-blocks)

**Has someone outside the project audited it?**

No. The reviews were assisted by AI. No outside audit or penetration test has been done. [More](10-security-and-privacy.md#not-claimed)

### Approvals

**Can an AI agent approve its own work?**

No, not from a shell it detects as an agent. But detection is not proof of identity. Also require reviews on your code host. [More](09-quality-gate-and-approvals.md#human-approval)

**How do I approve a change?**

Run npx niyamsutra approve code --reviewer with your full name, in your own terminal. A new install asks you to type part of the commit id. [More](09-quality-gate-and-approvals.md#human-approval)

**Does an approval stay after the code changes?**

No. An approval is tied to the exact content. Edit the code and you need a new approval. [More](09-quality-gate-and-approvals.md#human-approval)

**Is a typed name a signature?**

No. It is a record only. Turn on required reviews on your code host if you need two real people. [More](09-quality-gate-and-approvals.md#human-approval)

### CI

**Which CI systems does it support?**

GitHub Actions, GitLab CI and Azure Pipelines. The installer writes GitHub workflows for you. For GitLab and Azure you add the template to your pipeline yourself. [More](13-ci-cd-and-releases.md#in-your-project)

**Does CI block a bad merge by itself?**

No. A failed job blocks a merge only if your branch rules require it. Run npx niyamsutra protect to see the GitHub command. [More](13-ci-cd-and-releases.md#branch-protection)

**Can I keep my own CI workflows?**

Yes. Use --ci=none or --ci=central and the installer writes no workflows. Then call the gate from your own pipeline. [More](13-ci-cd-and-releases.md#in-your-project)

### Errors

**Why was my push refused?**

The gate report is missing, old or failing. Run the gate, fix what it lists, then commit the .niyamsutra/reports folder. [More](15-troubleshooting-faq.md#troubleshooting)

**Why was approve refused?**

It thinks an AI agent or a script is running it. Open your own terminal and run it there. In Git Bash on Windows, try winpty. [More](09-quality-gate-and-approvals.md#who-counts-as-an-agent)

**Why do the git hooks not run?**

This clone may not point to them. Run git config core.hooksPath .githooks. On Linux, also make the hook files executable. [More](15-troubleshooting-faq.md#troubleshooting)

**What does NOT_RUN mean?**

The check did not happen, often because no command or data is set for it. It is never counted as a pass. [More](09-quality-gate-and-approvals.md#finding-your-scanners)

### Uninstall

**How do I remove it?**

Delete the .niyamsutra and .githooks folders, the rule, hook and workflow files it added, then run git config --unset core.hooksPath. Read .niyamsutra/.kit-manifest.json first. [More](02-quick-start.md#remove-it)

**Is there an uninstall command?**

No. You remove the files by hand. The file .niyamsutra/.kit-manifest.json lists what the installer wrote. [More](02-quick-start.md#remove-it)

### Cost and licence

**Is it free?**

Yes. The licence is Apache-2.0. Your AI tools and your CI service may still cost money. [More](00-start-here.md)

**Can my company use it?**

Yes. The Apache-2.0 licence allows business use. Read the disclaimer and review it like any tool that runs on your code. [More](16-limits-and-glossary.md#limits)
<!-- faq:end -->

## Add a question

Add one entry to `documents/faq.json`: `id`, `group`, `question`, `answer` (40 words or fewer, starting with Yes, No or the fact), `link` (chapter and #section) and `lastReviewed`. Add `"top": true` to show it in the README and on the home page. Then run `node tools/build-site.mjs` and `node tests/accept/faq.mjs`. Do not edit the text between the faq markers or the HTML.
