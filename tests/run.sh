#!/bin/sh
# Runs the Playwright checks against a local copy of the game (all of them take about 25 minutes).
#   tests/run.sh               every suite
#   tests/run.sh notif litter  just those suites (tests/t_notif.js, tests/t_litter.js)
#   GAME_URL=http://localhost:8765/v2/index.html tests/run.sh   the same checks against V2
# Needs Node with Playwright and a Chrome/Chromium (set CHROME=/path/to/chrome to choose one). Screenshots go to tests/shots/.
cd "$(dirname "$0")/.." || exit 1
if ! curl -s -o /dev/null http://localhost:8765/index.html; then python3 -m http.server 8765 >/dev/null 2>&1 & SERVER=$!; sleep 1; fi
SUITES=${*:-"layout icons v2cast catlist fold sheet cam fold7cam stack rush feast door star func ups got dog dogsound take reset notif chatdeal litter newsounds starhush whispermusic rushstop click twinchat starbar tutorial tutwait daysleft textsound rules stallup chatpath levels whisper linetalk lineleave soundlog sounds3"}
pass=0; fail=0
for s in $SUITES; do
  echo "##### $s"
  out=$(node "tests/t_$s.js" 2>&1)
  echo "$out" | grep -v "^    '"
  pass=$((pass + $(echo "$out" | grep -c '✓'))); fail=$((fail + $(echo "$out" | grep -c 'FAIL\|Error:')))
done
echo "passed $pass, failed $fail"
[ -n "$SERVER" ] && kill "$SERVER"
[ "$fail" -eq 0 ]
