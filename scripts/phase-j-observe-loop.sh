#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PHASE_J_HISTORY_DIR:?Set a private history directory}"
[[ "${PHASE_J_OBSERVE_ENABLED:-0}" == 1 ]] || exit 64
[[ $# -ge 1 ]] || exit 64
umask 077
mkdir -p "$PHASE_J_HISTORY_DIR"
exec 9>"$PHASE_J_HISTORY_DIR/.observe.lock"
flock -n 9 || exit 75
interval="${PHASE_J_OBSERVE_INTERVAL_SECONDS:-300}"
[[ "$interval" =~ ^[0-9]{1,5}$ ]] || exit 64
(( 10#$interval >= 60 && 10#$interval <= 86400 )) || exit 64
trap 'exit 0' TERM INT
while [[ ! -e STOP && ! -e docs/completion/controller/STOP ]]; do
  timeout --kill-after=5s 75s node --env-file=.env scripts/phase-j-observe.mjs "$@" || echo PHASE_J_OBSERVATION_FAILED >&2
  sleep "$interval" &
  wait $!
done
