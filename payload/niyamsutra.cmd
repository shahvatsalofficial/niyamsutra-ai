@echo off
rem SPDX-License-Identifier: Apache-2.0
rem SPDX-FileCopyrightText: 2026 Vatsal Shah https://shahvatsal.com
rem NiyamSutra CLI wrapper: .niyamsutra\niyamsutra.cmd gate | report | review ... (see: .niyamsutra\niyamsutra.cmd help)
node "%~dp0scripts\niyamsutra.mjs" %*
