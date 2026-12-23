---
name: niyamsutra-question-tuning
description: Stop asking the same taste question twice - remember the person's answer (test style, commit language) and always ask again for anything with consequences. Use before asking the person any preference question.
---
# Tune the questions

1. Before you ask a preference question ("tabs or spaces", "which test framework", "short or long commit messages"), run `node .niyamsutra/scripts/niyamsutra.mjs tune get <id>`. Exit 0 prints the remembered answer: use it and say you did. Exit 1 means ask.
2. After the person answers a taste question, offer once: "Remember this for the project?" Only on a yes: `tune set <id> "<answer>" --why "<their reason>"`. The record is committed, so the whole team gets it.
3. Ids are short and stable: `test-style`, `commit-language`, `naming-case`, `docs-format`.
4. Never remember decisions with consequences: approvals, deploys, deletes, security, access, money, sending data out. The command refuses those ids. Ask every time.
5. An answer that no longer fits is replaced with `tune set`, or removed with `tune forget <id>`. `tune list` shows everything, with date and who set it. Review the list at each retro.
6. Never store a secret or personal data: the command refuses them.

## Also

Run `tune stale --days 180` at each retro. Remembered answers that are old are confirmed again (`tune set`) or removed (`tune forget`).
