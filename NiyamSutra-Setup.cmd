@echo off
rem SPDX-License-Identifier: Apache-2.0
rem SPDX-FileCopyrightText: 2026 Vatsal Shah https://shahvatsal.com
rem ONE-CLICK NiyamSutra setup (Windows). Double-click, or drag a project folder onto this file, or: NiyamSutra-Setup.cmd C:\work\my-shop [--yes] [--tools=claude,cursor]
setlocal
where node >nul 2>nul || (echo Node 22+ is required: https://nodejs.org & echo Install it, then double-click this file again. & pause & exit /b 1)
node "%~dp0one-click.mjs" %*
set RC=%ERRORLEVEL%
echo.
pause
exit /b %RC%
