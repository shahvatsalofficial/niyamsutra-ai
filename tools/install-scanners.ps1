# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# Optional local scanners (CI installs its own). Windows. Review before running; it installs software.
# Usage: .\tools\install-scanners.ps1 [-Yes]
param([switch]$Yes)
$items = @(
  @{ n = 'gitleaks (secret scan)';  c = 'winget install --id Gitleaks.Gitleaks -e' },
  @{ n = 'semgrep (SAST)';          c = 'python -m pip install --user semgrep' },
  @{ n = 'osv-scanner (deps)';      c = 'winget install --id Google.OSVScanner -e' },
  @{ n = 'GitHub CLI (protect)';    c = 'winget install --id GitHub.cli -e' }
)
foreach ($i in $items) {
  Write-Host "$($i.n): $($i.c)"
  if ($Yes) { Invoke-Expression $i.c }
}
if (-not $Yes) { Write-Host "`nDry run. Add -Yes to install. If a winget id changed, run 'winget search <name>'." }
