# Draft: one GitHub issue per gap

Not created. After you open one, put its URL in the `issue` field of `data/gaps.json` and add it to `data/issues.recorded.json`.

## Limit: Closed status for every review finding

Why: Reviews of the kit were AI-assisted and some findings are only mitigated.

Workaround: Read the audit report and decide for your own use.

## Limit: Hands-on proof for several tool layouts

Why: They follow vendor documentation and were not opened in the real tool.

Workaround: Check that your tool reads the files, and keep the CI gate on.

## Limit: A judgement of the quality of tests, documents or reviews

Why: The scan cannot judge it.

Workaround: A person reads them in review.

## Limit: GitLab, Azure and Bitbucket detection as strong as GitHub detection

Why: Detection for those hosts is weaker.

Workaround: Check the scan result against your server settings.

## Limit: Hands-on use of the browser engine outside Windows

Why: It was used by hand on Windows with Chrome and Edge only.

Workaround: Try it on your system before you rely on it.

## Limit: A check of Word output in Microsoft Word

Why: The output was read back by a program only.

Workaround: Open the document and check it before you send it.

## Limit: A merge queue test against a real code host

Why: It was tested with a fake gh.

Workaround: Try it on a throwaway repository first.

## Limit: Search by meaning in brain

Why: It finds by words.

Workaround: Search with the words used in your files.

## Limit: Detection of every problem

Why: The code checks match patterns. The benchmark lists the misses.

Workaround: Keep code review and other scanners.

## Limit: A signed approval

Why: A typed approval name is a record, not a signature.

Workaround: Turn on required reviews on your code host.

## Limit: Isolation of the agent

Why: Hooks and guards are not a sandbox.

Workaround: Run agents with limited permissions and keep the CI gate required.

## Limit: A certification or third-party security audit

Why: None was done.

Workaround: Order your own audit if you need one.

## Limit: Hands-on use on Linux, and any test on macOS

Why: The kit is developed on Windows.

Workaround: Run the gate in Linux CI. Test on macOS yourself before relying on it.

## Limit: A matching npm release at all times

Why: The page describes the source on the main branch.

Workaround: Check the installed version and the changelog.
