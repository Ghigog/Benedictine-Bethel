#!/usr/bin/env bash
# Runs a build command in CI. On failure, its last lines become an error annotation,
# so the cause shows on the pull request without opening the logs.
log="$(mktemp)"
"$@" 2>&1 | tee "$log"
code=${PIPESTATUS[0]}
if [ "$code" -ne 0 ]; then
  tail -n 40 "$log" | sed 's/%/%25/g' | awk 'BEGIN{ORS="%0A"} {print}' > "$log.tail"
  echo "::error title=$1 failed ($code)::$(cat "$log.tail")"
fi
exit "$code"
