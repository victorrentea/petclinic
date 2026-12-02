#!/usr/bin/env bash
# Async hook: 4m45s after Claude asks a question (PreToolUse AskUserQuestion), shows a
# permission prompt (Notification permission_prompt) or ends its turn (Stop), if nothing
# happened in the session meanwhile, ring a bell and say "Master, you are losing money. Come back."
# 4m45s = just before the 5-minute prompt cache expires: come back later and the next turn re-pays the whole context.
# "Nothing happened" = the transcript wasn't written to: an answer, a prompt or a tool result writes it.
# Only the latest alarm of a session may ring, so a question + its permission prompt never ring twice.
# Needs jq. macOS: afplay + say. Linux: paplay + spd-say/espeak, else the terminal bell.
set -uo pipefail
DELAY="${LOSING_MONEY_DELAY:-285}"
MESSAGE="${LOSING_MONEY_MESSAGE:-Master, you are losing money. Come back.}"
STATE="${TMPDIR:-/tmp}/claude-losing-money"

read -r session transcript < <(jq -r '"\(.session_id // "-") \(.transcript_path // "-")"' 2>/dev/null) || exit 0
[ "$session" != - ] && [ -f "$transcript" ] || exit 0

mkdir -p "$STATE"
token="$$-$(date +%s)"
echo "$token" > "$STATE/$session"

modified() { stat -f %m "$1" 2>/dev/null || stat -c %Y "$1"; }
started=$(date +%s)
sleep "$DELAY"
[ "$(cat "$STATE/$session" 2>/dev/null)" = "$token" ] || exit 0   # a newer alarm owns the session
(( $(modified "$transcript") > started + 10 )) && exit 0           # the user came back meanwhile

if command -v afplay >/dev/null; then
  afplay "${LOSING_MONEY_SOUND:-/System/Library/Sounds/Glass.aiff}"
  say "$MESSAGE"
else
  paplay "${LOSING_MONEY_SOUND:-/usr/share/sounds/freedesktop/stereo/bell.oga}" 2>/dev/null || printf '\a' > /dev/tty
  spd-say -w "$MESSAGE" 2>/dev/null || espeak "$MESSAGE" 2>/dev/null
fi
exit 0
