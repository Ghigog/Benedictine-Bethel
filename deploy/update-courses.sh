#!/usr/bin/env bash
# Runs on the server, once: backs up Bethel's data on the server itself, then updates every course's lessons that
# are not yet passed to the current lesson rules (src/lib/server/update.ts). The repository is public, so this
# prints counts only: no course, lesson or file names, and never the password.
set -euo pipefail
ROOT=/opt/bethel
ENVF="$ROOT/shared/.env"
envval() { sudo grep -E "^$1=" "$ENVF" 2>/dev/null | tail -n1 | cut -d= -f2- | sed -E 's/^["'\'']|["'\'']$//g' || true; }
sysval() { sudo systemctl show bethel -p Environment --value 2>/dev/null | tr ' ' '\n' | grep -E "^$1=" | tail -n1 | cut -d= -f2- || true; }

PORT=$(envval PORT); PORT=${PORT:-$(sysval PORT)}; PORT=${PORT:-3002}
DATA_DIR=$(envval DATA_DIR); DATA_DIR=${DATA_DIR:-$(sysval DATA_DIR)}
if [ -z "$DATA_DIR" ]; then
  WD=$(sudo systemctl show bethel -p WorkingDirectory --value 2>/dev/null || true)
  DATA_DIR="${WD:-$ROOT/app}/data"
fi
DATA_DIR=$(sudo readlink -f "$DATA_DIR")
if ! sudo test -f "$DATA_DIR/app.db" || ! sudo test -d "$DATA_DIR/vault"; then
  echo "::error::Couldn't find Bethel's data (looked for DATA_DIR in $ENVF, the bethel service, and its working folder)."
  exit 1
fi
case "$DATA_DIR" in "$ROOT"/releases/*) echo "::error::DATA_DIR is inside a release folder; stopping."; exit 1;; esac

# 1. Full backup, kept on the server
STAMP=$(date -u +%Y%m%d-%H%M%S)
BK="$ROOT/backups"
sudo mkdir -p "$BK" && sudo chmod 700 "$BK"
need=$(sudo du -sk "$DATA_DIR" | cut -f1); free=$(df -Pk "$BK" | awk 'NR==2{print $4}')
if [ "$free" -lt $((need + 102400)) ]; then echo "::error::Not enough disk for the backup (${need} KB needed, ${free} KB free)."; exit 1; fi
TMP=$(sudo -u bethel mktemp -d)
sudo -u bethel bash -c "cd '$ROOT/app' && node -e \"require('better-sqlite3')(process.argv[1],{fileMustExist:true}).backup(process.argv[2]).then(()=>process.exit(0),()=>process.exit(1))\" '$DATA_DIR/app.db' '$TMP/app.db'"
OUT="$BK/before-lesson-update-$STAMP.tar.gz"
sudo tar -czf "$OUT" -C "$DATA_DIR" --exclude='./app.db' --exclude='./app.db-wal' --exclude='./app.db-shm' . -C "$TMP" app.db
sudo rm -rf "$TMP"
sudo chmod 600 "$OUT"
files=$(sudo tar -tzf "$OUT" | grep -vc '/$' || true)
echo "Backup: $OUT ($(sudo du -h "$OUT" | cut -f1), $files files)"

# 2. Sign in on the server itself and start the update
H=(-sS -H 'Content-Type: application/json')
PW=$(envval APP_PASSWORD); PW=${PW:-$(sysval APP_PASSWORD)}
if [ -n "$PW" ]; then
  TOKEN=$(PW="$PW" node -e 'process.stdout.write(JSON.stringify({password:process.env.PW}))' \
    | curl -sS -D - -o /dev/null -H 'Content-Type: application/json' --data-binary @- "http://127.0.0.1:$PORT/api/login" \
    | tr -d '\r' | grep -i '^set-cookie: gu_session=' | sed -E 's/^[^=]*=([^;]*).*/\1/' || true)
  unset PW
  [ -n "$TOKEN" ] || { echo "::error::Couldn't sign in on the server."; exit 1; }
  H+=(-H "Cookie: gu_session=$TOKEN")
fi
API="http://127.0.0.1:$PORT/api/admin/update-lessons"
curl "${H[@]}" -X POST "$API" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(`Started: ${j.status}, ${j.steps} module(s) to update`)})'

# 3. Follow it (it runs inside Bethel, so it carries on even if this stops)
for i in $(seq 1 330); do
  sleep 60
  line=$(curl "${H[@]}" "$API" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log([j.status,j.step??0,j.steps??0,j.nokey?"nokey":"-",JSON.stringify(j.result||{})].join(" "))})')
  set -- $line
  echo "$(date -u +%H:%M) $1: module $(( $2 + 1 )) of $3"
  if [ "$1" != "running" ]; then
    if [ "$1" = "done" ]; then
      echo "Result: $5"
      case "$5" in *'"modulesFailed":0'*) exit 0;; *) echo "::warning::Some modules were left as they were; see lesson-update-report.json on the server."; exit 0;; esac
    fi
    [ "$4" = "nokey" ] && echo "::error::Claude isn't set up on the server (no API key)."
    echo "::error::The update stopped: $1"; exit 1
  fi
done
echo "Still running after 5.5 hours; it carries on inside Bethel."
