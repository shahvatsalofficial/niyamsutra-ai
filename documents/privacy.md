# Privacy

NiyamSutra AI collects nothing. It has no telemetry, no analytics, no account and no update check. The author receives no data when you use it.

## What stays on your machine
Reports, ledgers, approvals, logs and notes are files inside your project (`.niyamsutra/`). They can contain names, e-mail addresses from git history and file paths. Read them before you commit or share them.

## When data leaves your machine
Only when you (or a command you run) ask for it:

| Action | Where it goes |
|---|---|
| Push an artifact to Jira or Redmine | Your tracker |
| CI gate reads pull-request reviews | GitHub API of your repository |
| `second-opinion` | The other AI command-line tool you chose |
| `canary`, `benchmark`, `security --url`, `browse` | The URL you give |
| `upgrade --git <url>` | The git server you give |
| Opening an HTML document made by `doc html` that has diagrams | A public CDN, to load the Mermaid library |

Your AI coding tool has its own privacy terms. NiyamSutra AI does not change them.

## Website
The project website is static. It sets no cookies and loads no third-party scripts or fonts. GitHub Pages, which hosts it, may log requests under GitHub's privacy statement.
