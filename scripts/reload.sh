#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Load .env if present
if [[ -f .env ]]; then
  set -a; source .env; set +a
fi

echo "==> Building frontend…"
cd frontend
npm run build
cd "$ROOT"

echo "==> Building Go binary…"
go build -o ./tmp/server ./cmd/server

echo "==> Restarting server…"
pkill -f "tmp/server" 2>/dev/null || true
sleep 0.5
nohup ./tmp/server > ./tmp/server.log 2>&1 &

echo "==> Server PID $! — http://localhost:${PORT:-8080}"
echo "    Logs: tail -f $ROOT/tmp/server.log"
