#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# NiyamSutra installer wrapper (macOS / Linux / Git Bash). Usage: ./install.sh [targetDir] [options]
command -v node >/dev/null 2>&1 || { echo "Node 22+ is required: https://nodejs.org"; exit 1; }
exec node "$(cd "$(dirname "$0")" && pwd)/install.mjs" "$@"
