#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."

ROOT="$PWD"
PYTHON="$ROOT/.venv/bin/python"

BRIDGE_PID=""
WEB_PID=""

EMG_LABEL="Physical sensor not enabled"

case "${1:-}" in
  "")
    set --
    ;;
  --ble-bench)
    EMG_LABEL="BLE bench mode - scoring disabled"
    set -- --ble
    ;;
  *)
    echo "Usage: $0 [--ble-bench]"
    exit 2
    ;;
esac


cleanup() {
  trap - EXIT

  echo ""
  echo "Stopping MyoQuest..."

  for pid in "$WEB_PID" "$BRIDGE_PID"; do
    if [[ -n "$pid" ]]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done

  echo "MyoQuest stopped."
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

clear

echo "========================================"
echo "          M Y O Q U E S T  v1"
echo "    Multimodal Movement Intelligence"
echo "========================================"

echo "[1/5] Checking environment..."

command -v node >/dev/null
command -v npm >/dev/null

[[ -x "$PYTHON" ]] || {
  echo "Python virtual environment missing."
  exit 1
}

[[ -f bridge/pose_landmarker_lite.task ]] || {
  echo "MediaPipe model missing."
  exit 1
}

for port in 8765 8081; do
  if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Port $port is already in use."
    echo "Stop the previous server first."
    exit 1
  fi
done

echo "[2/5] Building MyoQuest Web..."

npm run export:web

echo "[3/5] Starting MediaPipe Bridge..."

MYO_PYTHON="$PYTHON" \
MYO_HOST=0.0.0.0 \
MYO_PORT=8765 \
node bridge/relay.mjs \
  --model bridge/pose_landmarker_lite.task \
  --camera 1 \
  --side left \
  --preview "$@" &

BRIDGE_PID=$!

echo "[4/5] Starting Web server..."

"$PYTHON" -m http.server 8081 \
  --bind 0.0.0.0 \
  --directory dist &

WEB_PID=$!

READY=0

for i in $(seq 1 60); do
  if ! kill -0 "$BRIDGE_PID" 2>/dev/null ||
     ! kill -0 "$WEB_PID" 2>/dev/null; then
    echo "Server startup failed."
    exit 1
  fi

  if curl -fsS http://127.0.0.1:8081/ >/dev/null 2>&1 &&
     lsof -a -p "$BRIDGE_PID" \
       -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
    READY=1
    break
  fi

  sleep 0.5
done

if [[ "$READY" != "1" ]]; then
  echo "Server readiness check failed."
  exit 1
fi

INTERFACE=$(route -n get default 2>/dev/null |
  awk '/interface:/{print $2}' || true)

IP=$(ipconfig getifaddr "${INTERFACE:-en0}" \
  2>/dev/null || true)

echo "[5/5] Opening Control Center..."

open "http://localhost:8081/?view=control"

echo ""
echo "========================================"
echo "       MYOQUEST SYSTEM ONLINE"
echo "========================================"
echo ""
echo "MacBook Control Center"
echo "http://localhost:8081/?view=control"
echo ""

if [[ -n "$IP" ]]; then
  echo "iPad MyoQuest"
  echo "http://$IP:8081"
  echo ""
  echo "iPad Bridge Address"
  echo "ws://$IP:8765"
else
  echo "LAN IP unavailable. Check Wi-Fi."
fi

echo ""
echo "Camera: 1 / Left side"
echo "EMG: $EMG_LABEL"
echo "Network: Trusted private LAN only"
echo ""
echo "Press Ctrl+C to stop MyoQuest."
echo "========================================"

while kill -0 "$BRIDGE_PID" 2>/dev/null &&
      kill -0 "$WEB_PID" 2>/dev/null; do
  sleep 1
done

echo "A server has stopped unexpectedly."
exit 1
