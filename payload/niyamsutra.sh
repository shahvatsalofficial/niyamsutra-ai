#!/usr/bin/env sh
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 Vatsal Shah <https://shahvatsal.com>
# NiyamSutra CLI wrapper: .niyamsutra/niyamsutra.sh gate | report | review ... (see: .niyamsutra/niyamsutra.sh help)
exec node "$(cd "$(dirname "$0")" && pwd)/scripts/niyamsutra.mjs" "$@"
