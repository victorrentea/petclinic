#!/usr/bin/env bash
# PreToolUse hook (Edit|Write): the first .java write of a session is denied, and the
# deny reason carries the java-code-style skill body. Claude then redoes the edit with
# the rules in view — guaranteed, unlike a skill's description-driven loading.
# Later .java writes in the same session pass untouched.
set -uo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)" || exit 0

python3 -c '
import sys, json, os, re, tempfile
try:
  d = json.load(sys.stdin)
except Exception:
  raise SystemExit
path = (d.get("tool_input") or {}).get("file_path") or ""
if not path.endswith(".java"):
  raise SystemExit
marker = os.path.join(tempfile.gettempdir(), "claude-java-style-" + (d.get("session_id") or "nosession"))
if os.path.exists(marker):
  raise SystemExit
skill = os.path.join(sys.argv[1], ".claude", "skills", "java-code-style", "SKILL.md")
body = re.sub(r"\A---\n.*?\n---\n", "", open(skill, encoding="utf-8").read(), flags=re.S).strip()
open(marker, "w").close()
print(json.dumps({"hookSpecificOutput": {
  "hookEventName": "PreToolUse",
  "permissionDecision": "deny",
  "permissionDecisionReason": "Not applied yet: first Java edit this session. Apply these rules, "
                              "then redo the edit:\n\n" + body}}))
' "$REPO_ROOT"
