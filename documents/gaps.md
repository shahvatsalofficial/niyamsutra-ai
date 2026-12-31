# Known gaps and flows

- Closed status for every review finding. Reviews of the kit were AI-assisted and some findings are only mitigated. Workaround: Read the audit report and decide for your own use. Planned: yes.
- Hands-on proof for several tool layouts. They follow vendor documentation and were not opened in the real tool. Workaround: Check that your tool reads the files, and keep the CI gate on. Planned: yes.
- A judgement of the quality of tests, documents or reviews. The scan cannot judge it. Workaround: A person reads them in review. Planned: no.
- GitLab, Azure and Bitbucket detection as strong as GitHub detection. Detection for those hosts is weaker. Workaround: Check the scan result against your server settings. Planned: no.
- Hands-on use of the browser engine outside Windows. It was used by hand on Windows with Chrome and Edge only. Workaround: Try it on your system before you rely on it. Planned: no.
- A check of Word output in Microsoft Word. The output was read back by a program only. Workaround: Open the document and check it before you send it. Planned: no.
- A merge queue test against a real code host. It was tested with a fake gh. Workaround: Try it on a throwaway repository first. Planned: no.
- Search by meaning in brain. It finds by words. Workaround: Search with the words used in your files. Planned: no.
- Detection of every problem. The code checks match patterns. The benchmark lists the misses. Workaround: Keep code review and other scanners. Planned: no.
- A signed approval. A typed approval name is a record, not a signature. Workaround: Turn on required reviews on your code host. Planned: no.
- Isolation of the agent. Hooks and guards are not a sandbox. Workaround: Run agents with limited permissions and keep the CI gate required. Planned: no.
- A certification or third-party security audit. None was done. Workaround: Order your own audit if you need one. Planned: yes.
- Hands-on use on Linux, and any test on macOS. The kit is developed on Windows. Workaround: Run the gate in Linux CI. Test on macOS yourself before relying on it. Planned: no.
- A matching npm release at all times. The page describes the source on the main branch. Workaround: Check the installed version and the changelog. Planned: no.

```text
How one change moves through NiyamSutra
The agent writes, the gate checks, a person approves, you merge.

1. Your AI tool reads the shared rules and writes a change (next: step 2)
2. Run: npx niyamsutra gate (exit 1, a check failed: step 3; exit 0, checks passed: step 4)
3. Fix what the report names (next: step 2)
4. A person reads the change and runs: npx niyamsutra approve code (next: step 5)
5. Merge, keeping the report and the approval
```

```text
What runs offline and what leaves your machine
Rules, hooks and the gate run locally. Data leaves only when you push or explicitly say yes.

1. Offline: rules and skills in your repository (next: step 2)
2. Offline: tool hooks, guard and git hooks (next: step 3)
3. Offline: the gate and its ledgers (you push: step 4; you run a sending command with --yes: step 5)
4. Leaves your machine: your code host receives the branch and CI runs the gate there
5. Leaves your machine: only that request, recorded in an egress receipt
```

```text
Set up, and what to do when a step fails
Install, point git at the hooks, check the setup.

1. Run: npx niyamsutra init (it fails: step 2; it works: step 3)
2. Check that Node.js 22 or newer and git are installed (next: step 1)
3. Run: git config core.hooksPath .githooks (next: step 4)
4. Run: npx niyamsutra doctor (a line needs attention: step 5; nothing blocks: step 6)
5. Read the line, or run: npx niyamsutra explain with its message id (next: step 4)
6. Run: npx niyamsutra gate on your branch
```

```text
What blocks a merge
The CI gate job blocks a merge only when your branch rules require it.

1. Push a branch and open a pull request (next: step 2)
2. CI runs: npx niyamsutra gate (exit 1: step 3; exit 0: step 6)
3. The job is red (the job is a required check: step 4; the job is not required: step 5)
4. The merge is blocked
5. The merge is still possible
6. The job is green. Required reviews, if you turned them on, still apply
```

```text
Each result and the next step
What the exit code of a command means.

1. Run: npx niyamsutra gate (exit 0: step 2; exit 1: step 3)
2. No check failed. Read any WARN lines, then ask for approval
3. A check failed. Read the report (next: step 4)
4. Look up the message with: npx niyamsutra explain (next: step 5)
5. Fix it and run the gate again (next: step 1)
```
