---
name: niyamsutra-write-skill
description: Write or change an NiyamSutra skill the right way - one job, a sharp description, short steps, the commands it uses, a stop point - and check it with the size budget and gen.
---
# Write a skill

Skills live in `.niyamsutra/src/skills/<name>/SKILL.md` and are copied to every AI tool by `niyamsutra gen`. Edit the source, never the generated copies.

1. One job per skill. If you write "and then also", make two.
2. Front matter: `name` (same as the folder, prefix `niyamsutra-`), `description` in 260 characters or less: what it does and WHEN to use it. This line is loaded into every chat, so every word must earn its place. Add `manual: true` for skills that ship, deploy or delete: the tool will not start them by itself.
3. Body: short numbered steps, the exact commands, what to produce (which artifact type), where to STOP and ask a person, what is forbidden.
4. No secrets, no hard-coded branch names, no project-specific commands: read them from the config.
5. Check: `niyamsutra gen`, `niyamsutra gen --check`, `niyamsutra gen --budget` (size ceilings only shrink; `--update` is a person's action).
6. Try it on a real task before you call it done, and add a `learn` entry for any trap you hit.
