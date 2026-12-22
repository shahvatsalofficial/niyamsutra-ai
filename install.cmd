@echo off
rem SPDX-License-Identifier: Apache-2.0
rem SPDX-FileCopyrightText: 2026 Vatsal Shah https://shahvatsal.com
rem NiyamSutra installer wrapper (Windows cmd). Usage: install.cmd [targetDir] [options]  (folder with several projects: add --all)
where node >nul 2>nul || (echo Node 22+ is required: https://nodejs.org & exit /b 1)
node "%~dp0install.mjs" %*
