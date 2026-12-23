# Limits, roadmap and glossary

## Limits

- Reviews of the kit were AI-assisted. Eleven findings are mitigated rather than closed; the audit report lists each with the reason.
- Several tool layouts are marked experimental: they follow vendor documentation and were not opened in the real tool.
- The scan cannot judge the quality of tests, documents or reviews.
- GitLab, Azure and Bitbucket detection is weaker than GitHub detection.
- The browser engine was used by hand on Windows with Chrome and Edge. Linux is covered only by CI. macOS is not tested.
- Word output was read back by a program, not opened in Microsoft Word.
- The merge queue was tested with a fake `gh`.
- `brain` finds by words, not by meaning embeddings.

## Roadmap

Ideas, not promises. Open an issue to vote or suggest.

- Hands-on verification of the experimental tool layouts
- Signed releases and provenance for every artifact
- Higher and published test coverage
- A third-party security review
- Translations of the guides

## Glossary

| Term | Meaning |
|---|---|
| Agent | An AI tool that can read and change a project |
| Artifact | A written work item: story, task, test case, decision |
| Constitution | The project's non-negotiable rules |
| Disposition | What was decided about a review finding |
| Gate | The set of checks a change must pass |
| Guard | Asks before destructive commands and limits where edits happen |
| HITL | Human in the loop: a named person decides |
| Ledger | An append-only record |
| Profile | `standard` or `strict` |
| Skill | A written procedure an AI tool can follow |
