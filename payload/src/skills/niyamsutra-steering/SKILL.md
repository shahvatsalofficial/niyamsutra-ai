---
name: niyamsutra-steering
description: Review how this project already works (documents, conventions, look and feel), then create or refresh the project context so every AI tool starts with the same true facts.
---
# Steering and context

Use when onboarding a repo, after the stack changes, or when `niyamsutra doctor` / the maturity scan says the project context is unfilled or has no project review.

1. **Review first.** Run `node .niyamsutra/scripts/niyamsutra.mjs project-review`. It reads (read-only) which documents exist, in which format and tooling, which commit/branch conventions the history really follows, and the logo/colours. It writes `.niyamsutra/reports/project-review.md` and an auto block in `00-project-context.md`. Read the report; do not guess what it did not find.
2. **Inspect the repo** for the rest: manifests, lockfiles, CI files, folder tree, README, test setup.
3. **Edit** `.niyamsutra/src/constitution/00-project-context.md` (outside the auto block): purpose, approved stack with versions, real build/test/lint commands, folder map (one line each), glossary, environments, and *how this project documents things* (use the review: places, format, tools). Write "unknown" instead of inventing.
4. Put the same real commands in `.niyamsutra/niyamsutra.config.json` -> `commands` so the gate runs them.
5. If the review shows the history does not follow the kit's commit/branch pattern, **ask the human**: adopt the kit style, or change `commits.pattern` / `branches.pattern`. Do not silently ignore it.
6. If `niyamsutra setup` has not been answered (hosting platform and plan, CI location, IDEs/AI tools, document format) use the skill `niyamsutra-setup`.
7. Run `node .niyamsutra/scripts/niyamsutra.mjs gen` (rule files for the tools the team selected only), then `doctor`.

Output: the edited files, the review findings you used, and anything you could not determine.
