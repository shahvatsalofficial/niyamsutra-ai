@echo off
rem SPDX-License-Identifier: Apache-2.0
rem SPDX-FileCopyrightText: 2026 Vatsal Shah https://shahvatsal.com
rem One-shot maturity scan of any project, no install. Usage: scan.cmd [projectDir] [--out dir] [--no-gh] [--min-level N] [--all|--single] [--depth N]
where node >nul 2>nul || (echo Node 22+ is required: https://nodejs.org & exit /b 1)
node "%~dp0scan.mjs" %*
