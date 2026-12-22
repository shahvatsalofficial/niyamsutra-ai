# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# NiyamSutra installer wrapper (PowerShell). Usage: .\install.ps1 [targetDir] [options]
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Error "Node 22+ is required: https://nodejs.org"; exit 1 }
& node (Join-Path $PSScriptRoot "install.mjs") @args
exit $LASTEXITCODE
