#!/usr/bin/env bash
# Abre MOTOR TOLO 3D en el navegador (o servidor local si hay python)
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server 8099 --bind 127.0.0.1 >/dev/null 2>&1 &
  PID=$!
  sleep 0.7
  xdg-open "http://127.0.0.1:8099/index.html" >/dev/null 2>&1 || true
  wait $PID
else
  xdg-open index.html >/dev/null 2>&1 || true
fi
