#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# ONE-CLICK NiyamSutra setup (macOS: double-click in Finder; if it will not open run once: chmod +x NiyamSutra-Setup.command). Or: ./NiyamSutra-Setup.command ~/work/my-shop [--yes]
KIT="$(cd "$(dirname "$0")" && pwd)"
command -v node >/dev/null 2>&1 || { echo "Node 22+ is required: https://nodejs.org"; printf "Press Enter to close "; read _; exit 1; }
node "$KIT/one-click.mjs" "$@"; rc=$?
printf "\nPress Enter to close "; read _
exit $rc
