#!/usr/bin/env bash
# Runs on the server. Unpacks a release, switches /opt/bethel/app to it, restarts Bethel,
# and switches back to the previous release if the new one doesn't answer.
# Usage: activate.sh <release-name> <tarball>
set -euo pipefail
NAME="$1"; TARBALL="$2"
ROOT=/opt/bethel
REL="$ROOT/releases/$NAME"
PORT=$(sudo grep -E '^PORT=' "$ROOT/shared/.env" | cut -d= -f2 || true); PORT=${PORT:-3002}

sudo mkdir -p "$ROOT/releases"
# First run: the hand-made /opt/bethel/app folder becomes the "initial" release.
if [ -d "$ROOT/app" ] && [ ! -L "$ROOT/app" ]; then
  sudo mv "$ROOT/app" "$ROOT/releases/initial"
  sudo ln -sfn "$ROOT/releases/initial" "$ROOT/app"
fi
PREV=$(readlink -f "$ROOT/app" || true)

sudo rm -rf "$REL" && sudo mkdir -p "$REL"
sudo tar -xzf "$TARBALL" -C "$REL"
sudo chown -R bethel:bethel "$REL"
rm -f "$TARBALL"

# The native SQLite module must match this server's Node.
if ! sudo -u bethel bash -c "cd '$REL' && node -e \"require('better-sqlite3')(':memory:')\"" 2>/dev/null; then
  echo "Rebuilding better-sqlite3 for this server's Node"
  sudo -u bethel bash -c "cd '$REL' && npm rebuild better-sqlite3"
fi

sudo ln -sfn "$REL" "$ROOT/app"
sudo systemctl restart bethel

for i in $(seq 1 30); do
  if curl -fsS -o /dev/null "http://127.0.0.1:$PORT/login"; then
    echo "Bethel is up on release $NAME"
    # Keep the last five releases.
    ls -1dt "$ROOT"/releases/*/ | tail -n +6 | grep -v "$(basename "$REL")" | xargs -r sudo rm -rf || true
    exit 0
  fi
  sleep 2
done

echo "Release $NAME didn't answer. Switching back to $PREV" >&2
if [ -n "$PREV" ] && [ "$PREV" != "$REL" ]; then
  sudo ln -sfn "$PREV" "$ROOT/app"
  sudo systemctl restart bethel
fi
sudo journalctl -u bethel -n 40 --no-pager >&2 || true
exit 1
