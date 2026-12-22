#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# One-shot maturity scan of any project, no install. Usage: ./scan.sh [projectDir] [--out dir] [--no-gh] [--min-level N] [--all|--single] [--depth N]
command -v node >/dev/null 2>&1 || { echo "Node 22+ is required: https://nodejs.org"; exit 1; }
exec node "$(cd "$(dirname "$0")" && pwd)/scan.mjs" "$@"
