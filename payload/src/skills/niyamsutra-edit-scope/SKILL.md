---
name: niyamsutra-edit-scope
description: Limit edits to one folder while debugging or doing a focused change, so nothing else is touched by accident. Lift it only by a person's decision.
---
# Edit scope

1. Decide the smallest folder that holds the work. Say it to the person.
2. `node .niyamsutra/scripts/niyamsutra.mjs guard freeze <folder>` (add `--also path1,path2` for a test folder or a config file you must touch).
3. While frozen, Claude Code blocks edits outside it; a commit with files outside it is refused for every tool; shell commands that write outside it are blocked when the target is a plain path.
4. If you need a file outside the folder: stop and ask the person. You never run `guard unfreeze`, and you never run `guard freeze` again to move or widen a freeze (that is refused for agents).
5. `guard status` shows the state. It is per clone and never committed.
