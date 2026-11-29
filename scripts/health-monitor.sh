#!/usr/bin/env bash
# One scan per checkout every 15 minutes, including after failed runs or restarts.
set -eu
umask 077
cd "$(dirname "$0")/.."
workspace=${1:-}
mode=${2:---loop}
if [[ ! $workspace =~ ^[A-Za-z0-9_-]{1,64}$ || ( $mode != --loop && $mode != --once ) || $# -gt 2 ]]; then
  echo 'Usage: health-monitor.sh WORKSPACE_ID [--once|--loop]' >&2
  exit 64
fi
control=docs/completion/controller
stopped() { [[ -e "$control/STOP" || -e docs/completion/CONTROLLER_STOP_REQUESTED ]]; }
stopped && exit 0
mkdir -p "$control"
exec 9>"$control/health-monitor.lock"
flock -n 9 || exit 75
state="$control/health-monitor.last"
while ! stopped; do
  now=$(date +%s)
  last=0
  if [[ -e $state ]]; then
    read -r last < "$state"
    [[ $last =~ ^[1-9][0-9]{0,10}$ ]] || exit 65
  fi
  if (( now - last >= 900 )); then
    # Reserve before launch so an interruption cannot refund this attempt.
    printf '%s\n' "$now" > "$state.tmp"
    mv -f "$state.tmp" "$state"
    status=0
    timeout --kill-after=5s 60s node --env-file-if-exists=.env scripts/health-scan.mjs "$workspace" || status=$?
    if (( status != 0 )); then
      echo "Health scan failed (exit $status)" >&2
    fi
    [[ $mode == --once ]] && exit "$status"
  fi
  [[ $mode == --once ]] && exit 0
  sleep 5
done
