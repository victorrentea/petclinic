#!/usr/bin/env bash
# Stop             -> idle-nag.sh start : 4m30s after the agent's turn ends, say it out loud
# UserPromptSubmit -> idle-nag.sh cancel: the human came back in time, stay quiet
exit 0 # disabled: too annoying. Delete this line to bring the nag back.
set -u
DELAY_SECONDS=270
MESSAGE="Master, come back, you are losing money."

session_id=$(jq -r '.session_id // "default"' 2>/dev/null || echo default)
pid_file="${TMPDIR:-/tmp}/claude-idle-nag-$session_id.pid"

cancel_timer() {
  [ -f "$pid_file" ] && kill "$(cat "$pid_file")" 2>/dev/null
  rm -f "$pid_file"
}

case "${1:-}" in
  start)
    command -v say >/dev/null || exit 0
    cancel_timer
    nohup bash -c '
      trap "kill \$sleeper 2>/dev/null; exit" TERM
      sleep '"$DELAY_SECONDS"' & sleeper=$!
      wait $sleeper && say "'"$MESSAGE"'"
      rm -f "'"$pid_file"'"
    ' >/dev/null 2>&1 &
    echo $! > "$pid_file"
    ;;
  cancel)
    cancel_timer
    ;;
esac
exit 0
