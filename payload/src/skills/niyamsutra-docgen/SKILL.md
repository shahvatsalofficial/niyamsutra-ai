---
name: niyamsutra-docgen
description: Create or update project documents (Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook, Onboarding) - ASK which document and level first, Markdown by default, HTML only if asked.
---
# Documentation generation

**Never generate a document on your own initiative.** Ask first, then write.

## Step 1 - ask the human (all of these, in one message)
1. **Which document?** Technical, Architecture, Functional, Flow, API, Data model, User guide, Runbook, Onboarding (`niyamsutra doc types` lists them). Or "update an existing one": which file?
2. **Which level?** 1 Overview (1-2 pages) | 2 Standard | 3 Detailed.
3. **About what?** Title / module / feature, and the audience (developers, testers, business, operations).
4. **Format?** Markdown (`.md`) is the standard and is always produced. Also HTML? (a single themed page; uses the project's logo and colours if found, else a neutral default).
5. **Where?** Default: the project's existing docs folder (see the project review block in `00-project-context.md`); ask if unsure.

If the project review block is missing, run `node .niyamsutra/scripts/niyamsutra.mjs project-review` first and follow how this project already documents things (format, places, diagram style).

## Step 2 - create the skeleton
`node .niyamsutra/scripts/niyamsutra.mjs doc new --type <type> --level <1|2|3> --title "<title>" [--audience "<who>"] [--out <file>]`
(the command refuses to run and prints these questions again if type, level or title is missing).

## Step 3 - fill it from the code as built
- Read the real code, tests, configs and git history. Replace every `<FILL: ...>`; write "unknown" and list the open question where the code does not tell. No invented facts, no marketing words.
- Diagrams: Mermaid blocks inside the Markdown (architecture, flow, data model). Run the examples you quote.
- Link ticket ids; do not duplicate content that already lives in another document: link it.

## Step 4 - check, then HTML if asked
- `node .niyamsutra/scripts/niyamsutra.mjs doc lint <file>` must pass (no placeholders, no empty sections).
- Only if the human wants HTML: `node .niyamsutra/scripts/niyamsutra.mjs doc html <file>` (options `--primary #hex --accent #hex --no-logo --out file`).
- Show the human the file paths and the open questions. They approve; you do not mark it approved.

Other writing (README, CONTRIBUTING, in-code comments, ADR via `artifact new --type adr`): same rule, ask what and where first. Docs change in the same PR as behaviour.

Output: files created, lint result, open questions.
7. PDF for people who want one: `niyamsutra doc pdf <file.md>` (uses the Chrome or Edge on the machine; the document must be finished, or add `--force` for a draft).

## Word and PDF
Besides Markdown and HTML, `doc docx <file.md>` writes a Word file and `doc pdf <file.md>` a PDF, with no extra software. Both refuse an unfinished document (`doc lint`) unless `--force`. Tables, lists, code blocks and links are kept; images and nested lists are written as plain text.

## Also

For a Word file that management will read, use `doc docx <file.md> --toc` so the headings appear as a contents list under the title.
