# Troubleshooting and FAQ

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Push refused: report missing or old | Gate not run after the last commit | `gate`, then commit `.niyamsutra/reports` |
| "Files out of sync" | Source or tool list changed | `gen` |
| Hooks do not run | `core.hooksPath` not set in this clone | `git config core.hooksPath .githooks`; on macOS and Linux also `chmod +x .githooks/*` |
| Scan shows many UNKNOWN | Platform answers missing or CLI not logged in | `setup`, or `gh auth login` |
| A tool's files are missing | Tool not selected | `setup --tools=...` |
| `approve` refused | You are in an AI agent shell | Run it in your own terminal |
| `upgrade` says the kit is older | You installed an unpublished 1.x build earlier | `upgrade --force` |
| Anything else | | `doctor`, then open an issue |

## Questions

### What is an agentic SDLC?

A software development life cycle in which AI agents do much of the producing and people set the rules, review and decide. NiyamSutra AI supplies the rules, checks and records for that.

### Does it work with Claude Code, Cursor and GitHub Copilot?

Yes, and with other tools. See [AI tools](11-ai-tools.md) for what each one supports. Support levels differ and the table says which layouts have not been opened in the real tool.

### Is it free?

Yes. Apache-2.0.

### Does my code get sent anywhere?

No. See [Security and privacy](10-security-and-privacy.md).

### Does it need a particular language?

No. It runs your own build and test commands. The installer recognises Node, Deno, Python, .NET, Java, Android, Go, Rust, PHP, Ruby, Dart and Flutter, Swift, Elixir and Terraform.

### Will it block my team on day one?

In the `standard` profile missing items are warnings. Failures are things such as a secret, a missing test or an unresolved finding.

### How is this different from a rules file?

A rules file asks an AI to behave. This also checks the result, on the machine and in CI, and records who accepted it.

### Can the AI cheat the gate?

It can try. Layers that run on its machine can be skipped. CI with branch protection cannot be skipped by the agent. See [Architecture](06-architecture.md).

### Does it work on macOS?

The code is portable and CI runs the tests on macOS. The author develops on Windows and has not used it by hand on a Mac. Please report problems.

### Can I use it in a company?

The licence allows commercial use. Read `DISCLAIMER.md` and have your own people review it, as you would any tool that runs in your repositories.
