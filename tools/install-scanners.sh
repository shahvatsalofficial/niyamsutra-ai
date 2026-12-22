#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# Optional local scanners (CI installs its own). macOS/Linux. Usage: tools/install-scanners.sh [--yes]
run() { echo "$1"; [ "$YES" = "1" ] && sh -c "$1"; }
YES=0; [ "$1" = "--yes" ] && YES=1
if command -v brew >/dev/null 2>&1; then
  run "brew install gitleaks semgrep osv-scanner gh"
else
  run "python3 -m pip install --user semgrep"
  echo "Install gitleaks, osv-scanner, gh from your package manager or their GitHub releases."
fi
[ "$YES" = "1" ] || echo "Dry run. Add --yes to install."
