# AI tools and compatibility

**In short:** Which AI tools the kit supports, how far, and which files it writes for each.

Generated from the kit's tool table (version 0.3.0). 23 tools are built in. Any other tool can be described with `customTools` in the configuration.

## Support levels

| Level | Meaning |
|---|---|
| enforced | [hooks](16-limits-and-glossary.md#glossary) stop the action on the machine (plus rules, [skills](16-limits-and-glossary.md#glossary), [agents](16-limits-and-glossary.md#glossary)) |
| generated | rules/skills/commands written in the vendor documented layout; advisory in the tool, enforced by git hooks + [CI](16-limits-and-glossary.md#glossary) |
| experimental | layout follows vendor documentation found by search; not opened in the real tool by us |
| rules-only | the tool has no file-based skills/agents/commands: rules + an index only |

## Tools

| Tool | Install flag | Level | Files written | Start a skill |
|---|---|---|---|---|
| Claude Code | `--tools=claude` | enforced | CLAUDE.md, .claude/skills, .claude/agents | `/niyamsutra-workflow` |
| Cursor | `--tools=cursor` | generated | .cursor/rules, .cursor/commands, .cursor/skills, .cursor/agents | `/niyamsutra-workflow` |
| Kiro | `--tools=kiro` | generated | .kiro/steering, .kiro/skills, .kiro/agents | `#niyamsutra-workflow` |
| Antigravity / Gemini CLI | `--tools=antigravity` | generated | GEMINI.md, .agents/rules, .agents/skills, .agents/workflows | `/niyamsutra-workflow` |
| GitHub Copilot | `--tools=copilot` | generated | .github/copilot-instructions.md, .github/prompts, .github/agents, .github/skills | `/niyamsutra-workflow` |
| Windsurf | `--tools=windsurf` | generated | .windsurf/rules, .windsurf/workflows, .windsurf/skills | `/niyamsutra-workflow` |
| Cline | `--tools=cline` | generated | .clinerules, .clinerules/workflows | `/niyamsutra-workflow.md` |
| Roo Code | `--tools=roo` | generated | .roo/rules, .roo/commands | `/niyamsutra-workflow` |
| Continue | `--tools=continue` | generated | .continue/rules (invokable prompts) | `/niyamsutra-workflow` |
| Amazon Q Developer | `--tools=amazonq` | generated | .amazonq/rules, .amazonq/cli-agents | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` |
| Augment | `--tools=augment` | generated | .augment/rules, .augment/commands, .augment/skills | `/niyamsutra-workflow` |
| Trae | `--tools=trae` | rules-only | .trae/rules | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` |
| JetBrains Junie | `--tools=junie` | generated | .junie/guidelines.md, .junie/commands, .junie/skills | `/niyamsutra-workflow` |
| Zed | `--tools=zed` | rules-only | .rules | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` |
| Aider | `--tools=aider` | rules-only | CONVENTIONS.md, .aider.conf.yml | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md (add it with /read)` |
| Grok Build (xAI) | `--tools=grok` | experimental | AGENTS.md, .grok/skills | `/niyamsutra-workflow` |
| OpenCode | `--tools=opencode` | experimental | AGENTS.md, .opencode/agents, .opencode/commands | `/niyamsutra-workflow` |
| Gemini CLI | `--tools=gemini` | experimental | GEMINI.md, .gemini/commands/*.toml | `/niyamsutra-workflow &lt;task&gt;` |
| Goose | `--tools=goose` | experimental | .goosehints, .goose/recipes/*.yaml | `goose run --recipe .goose/recipes/niyamsutra-workflow.yaml --params task=ABC-123` |
| Kiro Crew | `--tools=kirocrew` | experimental | AGENTS.md, .kiro/steering, .kiro/skills, .kiro/agents; Crew skills in ~/.kiro/crew/skills | `#niyamsutra-workflow` |
| CrewAI (YAML) | `--tools=crewai` | experimental | niyamsutra-crew/config/agents.yaml, tasks.yaml | `crew.kickoff(inputs={"task": "ABC-123"})  # task key: niyamsutra_workflow` |
| Factory Droid | `--tools=factory` | experimental | AGENTS.md, .factory/droids, .factory/commands | `/niyamsutra-workflow` |
| Codex / Jules / Devin / other AGENTS.md tools | `--tools=agents` | generated | AGENTS.md, .agents/skills | `Read and follow .niyamsutra/src/skills/niyamsutra-workflow/SKILL.md` |

## Blocking hooks

`init` writes the hook file of each tool you select and keeps your own hooks. Each result below comes from running the adapter on a recorded payload, not inside the vendor's app. Codex runs a project hook only after you trust it with `/hooks`. Where a tool continues after a hook crash, the git hooks and CI are what still stop the change.

| Tool | Hook file | Blocks a command | Blocks a protected write | Bad payload refused | If the hook process dies | Vendor doc used |
|---|---|---|---|---|---|---|
| Claude Code | .claude/settings.json | yes | yes | see note | continues | docs of Claude Code hooks |
| Cursor | .cursor/hooks.json | yes | yes | yes | blocks (failClosed) | docs.grok.com/build/agents-window/hooks (cursor.com redirects there), read 2026-12-29 |
| Codex | .codex/hooks.json | yes | yes | yes | continues | developers.openai.com/codex/hooks, read 2026-12-29 (summary only); trust the hook once with /hooks |
| Gemini CLI | .gemini/settings.json | yes | yes | yes | continues | geminicli.com/docs/hooks/reference, dated 2026-12-09 |
| GitHub Copilot | .github/hooks/niyamsutra.json | yes | yes | yes | blocks; a timeout continues | docs.github.com/en/copilot/reference/hooks-configuration, read 2026-12-29 |
| Antigravity | .agents/hooks.json | yes | yes | yes | continues | antigravity.google/docs/hooks, read 2026-12-29 |

Product names belong to their owners. No affiliation or endorsement is implied. Vendors change their file formats; if a command does not appear, ask the tool to read `.niyamsutra/src/skills/<name>/SKILL.md`.

## Try it

```bash runnable
npx niyamsutra gen --check
```

You will see:

```text output
NiyamSutra generated files are in sync.
```
