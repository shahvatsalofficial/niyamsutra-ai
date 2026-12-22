---
name: niyamsutra-setup
description: Ask the human where the code is hosted (GitHub Free/Team/Enterprise, GitLab, Azure, other), where CI is defined, which IDEs/AI tools the team uses and how documents should be written - then save the answers so the maturity scan is accurate.
---
# Setup questions (platform, tools, documents)

The scan cannot see platform settings (rulesets, required reviews, secret scanning, central CI) from files. Without answers it shows UNKNOWN. **Ask; never guess; never answer for the human.**

1. Run `node .niyamsutra/scripts/niyamsutra.mjs setup --show` (prints the current answers and the questions).
2. Ask the human, in one message:
   - Where is the code hosted, and which plan? (GitHub Free / Team / Enterprise Cloud / Enterprise Server, GitLab Free / Premium / Ultimate / self-managed, Azure DevOps, Bitbucket, other)
   - Where is CI defined? In this repo (workflow files), centrally (organisation templates / required workflows), or none?
   - Which of these does the platform already enforce for this repo (only what they know): branch protection or rulesets with reviews, required status checks, commit/branch-name rules, secret scanning/push protection, code scanning, dependency alerts?
   - Which IDEs / AI tools does the team use? (only those get rule files)
   - Documents: Markdown only, or Markdown + HTML? In which folder?
3. Save (the platform flags --platform --plan --ci --declare --deny are HUMAN-ONLY: they refuse to run in an AI agent shell, so give the human the exact command to run in their own terminal; --tools and --docs you may run after they answered): `node .niyamsutra/scripts/niyamsutra.mjs setup --platform=<id> --plan=<plan> --ci=<repo|central|none> --declare=<facts ON> --deny=<facts OFF> --tools=<ids> --docs=<md|md+html> [--docs-dir=<dir>] [--prune]`
   (`--prune` removes generated files of tools they do not use; ask before using it.)
4. Run `node .niyamsutra/scripts/niyamsutra.mjs maturity` and show the human the "Questions for you" list that remains.

If the GitHub CLI (`gh`) or GitLab CLI (`glab`) is logged in, the scan reads many of these itself; declared answers only fill the gaps and are shown as "declared, not verified".

Output: the command you ran and the remaining UNKNOWN items.
