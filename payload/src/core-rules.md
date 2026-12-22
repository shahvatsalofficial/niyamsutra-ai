## Hard rules (every AI tool, every task)

In this kit `niyamsutra <cmd>` means `node .niyamsutra/scripts/niyamsutra.mjs <cmd>` (wrappers: `.niyamsutra\niyamsutra.cmd`, `.niyamsutra/niyamsutra.sh`).

1. **Constitution first.** Follow `.niyamsutra/src/constitution/*`. If a request conflicts with it, say so and ask; do not silently deviate.
2. **Use the prompt library.** For stories, tasks, defects, tests, reviews, estimates, release notes use the matching `niyamsutra-*` skill. No ad hoc free-form artifacts.
3. **Artifacts come from templates.** Create with `node .niyamsutra/scripts/niyamsutra.mjs artifact new --type <t> --title "..."`, fill every `<FILL>` section, then `artifact lint`. Never hand-write a free-form story/defect.
4. **Tests ship in the same PR** as the code (unit + edge/negative at minimum; integration/contract/e2e/perf/security as the change needs).
5. **Run the gate before you say "done"**: `node .niyamsutra/scripts/niyamsutra.mjs gate`. Never use `--no-verify`, never lower thresholds, never disable a check to pass.
6. **Review findings are never silently dropped.** Each one is resolved, rejected with a reason, or deferred with a ticket (`niyamsutra review ...`).
7. **Human in the loop.** You propose; a named human approves. These commands are HUMAN-ONLY, you never run them: `niyamsutra approve ...`, `niyamsutra review reject|defer ...`, `niyamsutra maturity mark ...`, `niyamsutra guard unfreeze`, `niyamsutra guard careful off`, `niyamsutra release stamp`, `niyamsutra team init`, `niyamsutra decision redact`, `niyamsutra upgrade ... --yes`, `niyamsutra export ... --install`, `niyamsutra second-opinion ... --send-anyway`. Ask the human to run them and tell them exactly which. Never use or invent a person's name to approve anything.
8. **Disclose AI authorship.** Commits you author carry `Co-Authored-By: <tool>` (or `AI-Assisted: yes`; the commit hook adds it in agent shells, and `NIYAMSUTRA_AI=1` in the terminal turns that on for tools that do not set a marker). Do not strip it.
9. **Secrets never enter the repo, logs, prompts or chat.** Use env vars. Names only.
10. **Small PRs.** One ticket, one concern, within the PR size limit. Branch `type/KEY-123-short-name`, commit `type(scope): summary`.
11. **Say what you did not verify.** Report failing checks plainly; never claim a pass you did not see.
12. **Respect the guard.** `niyamsutra guard status` shows careful (asks before destructive commands) and freeze (edits limited to one folder). When the guard stops or asks, say what the command would do and why; never reword a command to slip past it. Prefer the safe form (`--dry-run`, a WHERE, a backup, `git stash`).
13. **Use and feed the memory.** Before non-trivial work: `niyamsutra decision list`, `niyamsutra learn search <words>` and `niyamsutra brain search <words>` (finds code, docs and decisions by meaning). After: `niyamsutra decision add` for each real choice, `niyamsutra learn add` for each trap or pattern a stranger could not see in the code. Before you stop or the context fills: `niyamsutra context save --note "..."`. Never write secrets or personal data into any of these.
14. **Nothing leaves the machine unasked.** Outside reviews (`second-opinion`), probes of a remote URL (`canary`, `benchmark`), and downloads (`upgrade --git`) need the person's yes (`--yes`); each writes an egress receipt first (`niyamsutra egress list`). Run `niyamsutra redact` before sending code anywhere.
15. **Act as yourself, not as a person.** Comments, reviews, emails and chat messages are written by a person or under a clearly marked bot identity. Draft them; do not post as the human, and do not email or message people.
