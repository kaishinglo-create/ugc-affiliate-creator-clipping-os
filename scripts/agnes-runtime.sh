#!/usr/bin/env bash
set -euo pipefail

AGNES_DIR="${AGNES_DIR:-/tmp/opencode/agnes-video-generator}"
AGNES_HOST="${AGNES_HOST:-127.0.0.1}"
AGNES_PORT="${AGNES_PORT:-8765}"
AGNES_VENV="${AGNES_VENV:-$AGNES_DIR/.venv}"
AGNES_PID_FILE="${AGNES_PID_FILE:-$AGNES_DIR/.run/agnes.pid}"
AGNES_LOG_FILE="${AGNES_LOG_FILE:-$AGNES_DIR/.run/agnes.log}"
AGNES_HEALTH_URL="${AGNES_HEALTH_URL:-http://${AGNES_HOST}:${AGNES_PORT}/api/config}"

mkdir -p "$(dirname "$AGNES_PID_FILE")"

is_running() {
  if [[ -f "$AGNES_PID_FILE" ]]; then
    local pid
    pid="$(cat "$AGNES_PID_FILE" 2>/dev/null || true)"
    if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  fi
  return 1
}

health() {
  curl --fail --silent --show-error --max-time 10 "$AGNES_HEALTH_URL" >/dev/null
}

start() {
  if is_running; then
    echo "agnes: already running (pid $(cat "$AGNES_PID_FILE"))"
    exit 0
  fi
  if [[ ! -x "$AGNES_VENV/bin/python" ]]; then
    echo "agnes: venv python missing at $AGNES_VENV/bin/python" >&2
    exit 1
  fi
  echo "agnes: starting on ${AGNES_HOST}:${AGNES_PORT} (dir=$AGNES_DIR)"
  (
    cd "$AGNES_DIR"
    nohup "$AGNES_VENV/bin/python" -m uvicorn server:app --host "$AGNES_HOST" --port "$AGNES_PORT" >>"$AGNES_LOG_FILE" 2>&1 &
    echo $! > "$AGNES_PID_FILE"
  )
  sleep 2
  if health; then
    echo "agnes: healthy (pid $(cat "$AGNES_PID_FILE"))"
  else
    echo "agnes: started but health check failed; see $AGNES_LOG_FILE" >&2
    exit 1
  fi
}

stop() {
  if ! is_running; then
    echo "agnes: not running"
    rm -f "$AGNES_PID_FILE"
    exit 0
  fi
  local pid
  pid="$(cat "$AGNES_PID_FILE")"
  echo "agnes: stopping pid $pid"
  kill "$pid" 2>/dev/null || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$AGNES_PID_FILE"
      echo "agnes: stopped"
      exit 0
    fi
    sleep 1
  done
  echo "agnes: force killing pid $pid" >&2
  kill -9 "$pid" 2>/dev/null || true
  rm -f "$AGNES_PID_FILE"
}

status() {
  local running=0
  if is_running; then
    running=1
    echo "agnes: running (pid $(cat "$AGNES_PID_FILE"))"
  else
    echo "agnes: stopped (no pidfile)"
  fi
  if health; then
    echo "agnes: health OK ($AGNES_HEALTH_URL)"
    return 0
  else
    echo "agnes: health FAIL ($AGNES_HEALTH_URL)"
    return 1
  fi
}

logs() {
  touch "$AGNES_LOG_FILE"
  tail -n "${2:-80}" "$AGNES_LOG_FILE"
}

case "${1:-status}" in
  start) start ;;
  stop) stop ;;
  restart) stop || true; start ;;
  status) status ;;
  health) health && echo "ok" ;;
  logs) logs "$@" ;;
  *)
    echo "Usage: $0 {start|stop|restart|status|health|logs [n]}" >&2
    exit 2
    ;;
esac
