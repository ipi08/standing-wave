#!/bin/sh
# Runs standing-wave-machine.scd headless with this project's sclang config (no quarks), and on
# Ctrl-C stops both sclang and the audio server it started. Usage: audio/run.sh
# [test] [mute]. Uses $SCLANG, else sclang on PATH, else SuperCollider.app's copy.
here="$(cd "$(dirname "$0")" && pwd)"
sclang="${SCLANG:-$(command -v sclang || echo /Applications/SuperCollider.app/Contents/MacOS/sclang)}"

# In daemon mode sclang ignores Ctrl-C, and when it is stopped its audio server
# keeps running (and sounding). So this script stops both itself.
"$sclang" -D -l "$here/sclang_conf.yaml" "$here/standing-wave-machine.scd" "$@" &
sclang_pid=$!

stop() {
  server_pid=$(pgrep -P "$sclang_pid" scsynth)
  kill -TERM "$sclang_pid" 2>/dev/null
  if [ -n "$server_pid" ]; then kill -TERM "$server_pid" 2>/dev/null; fi
}
trap 'stop; wait "$sclang_pid" 2>/dev/null; exit 130' INT TERM

wait "$sclang_pid"
