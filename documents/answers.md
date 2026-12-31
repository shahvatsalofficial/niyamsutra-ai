# Answers

## How do I stop an AI agent from committing secrets?

NiyamSutra AI scans each change for secrets in its gate, on your machine and in CI. It looks for known patterns, so it can miss some, and the benchmark lists the misses. Require the CI job in your branch rules, because local hooks can be skipped.

1. Install the kit in your project. `npx niyamsutra init --tools=claude`
2. Point git at the hooks of the kit. `git config core.hooksPath .githooks`
3. Run the gate on your branch before you push. `npx niyamsutra gate`
4. Make the CI gate job a required check on your main branch.

Check it: [what the benchmark caught and missed](niyamsutra/html/18-benchmarks.html), [real output of a blocked secret](samples/index.html)

## How do I add a quality gate to Claude Code?

Run the installer with the Claude Code option. It writes rules, skills and hooks for Claude Code, and the gate checks your branch. Hooks are not a sandbox, so run the gate in CI as well.

1. Install the kit for Claude Code. `npx niyamsutra init --tools=claude`
2. Add your build, test and lint commands to the configuration file of the kit.
3. Run the gate on your branch. `npx niyamsutra gate`

Check it: [what each tool supports](niyamsutra/html/11-ai-tools.html), [what the gate checks](niyamsutra/html/09-quality-gate-and-approvals.html)

## How do I make a person approve code an AI agent wrote?

A person runs the approve command in their own terminal. The approval is tied to the exact content and goes stale when the code changes. A typed name is a record, not a signature, so also require reviews on your code host.

1. Commit the change on a branch and run the gate.
2. Read the change, then approve it yourself, with your own name. `npx niyamsutra approve code --reviewer "Your Name"`
3. Turn on required reviews on your code host.

Check it: [how approval works](niyamsutra/html/09-quality-gate-and-approvals.html#human-approval), [real output of a refused AI approval](samples/index.html)

## How do I run the same checks for AI-written code in CI?

The installer writes GitHub Actions workflows that run the same gate. For GitLab CI and Azure Pipelines you add the template yourself. A failed job blocks a merge only when your branch rules require it.

1. Install the kit and commit the files it adds. `npx niyamsutra init --tools=claude`
2. Push a branch and open a pull request, so the workflows run.
3. Print the GitHub command that protects your main branch, then read it before you run it. `npx niyamsutra protect`

Check it: [CI and releases](niyamsutra/html/13-ci-cd-and-releases.html)

## How do I check how ready my repository is for AI coding agents?

Run the scan in your project folder. It reads the project without installing the kit, writes only its own report and lists the next steps.

1. Run the scan in your project folder. `npx niyamsutra scan`
2. Open the report it names and start with the first next step.

Check it: [a sample report](samples/sample-maturity-report.html), [quick start](niyamsutra/html/02-quick-start.html)
