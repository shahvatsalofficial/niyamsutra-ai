# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# ONE-CLICK NiyamSutra setup (PowerShell). Usage: .\NiyamSutra-Setup.ps1 [project-or-folder] [--yes] [--tools=a,b]
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Error "Node 22+ is required: https://nodejs.org"; exit 1 }
& node (Join-Path $PSScriptRoot "one-click.mjs") @args
exit $LASTEXITCODE
