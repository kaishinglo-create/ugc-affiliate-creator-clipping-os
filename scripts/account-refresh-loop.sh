#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "${ACCOUNT_REFRESH_ENABLED:-0}" == 1 && $# -ge 1 ]] || exit 64
trap 'exit 0' TERM INT
while [[ ! -e STOP && ! -e docs/completion/controller/STOP && ! -e docs/completion/CONTROLLER_STOP_REQUESTED ]]; do
  timeout --kill-after=5s 240s node --env-file=.env scripts/account-refresh.mjs "$@" || echo ACCOUNT_REFRESH_SCAN_FAILED >&2
  sleep 300 & wait $!
done
