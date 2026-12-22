#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# ONE-CLICK NiyamSutra setup (Linux / macOS / Git Bash / CI). Usage: ./niyamsutra-setup.sh [project-or-folder] [--yes] [--tools=a,b] [--dry-run] [--no-open]
command -v node >/dev/null 2>&1 || { echo "Node 22+ is required: https://nodejs.org"; exit 1; }
exec node "$(cd "$(dirname "$0")" && pwd)/one-click.mjs" "$@"
