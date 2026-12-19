#!/bin/sh
# A real PTY verifies terminal settings before and after both normal exit and Ctrl-C.
set -eu
export DASH_BIN="${1:-target/debug/lean-dashboard}"
for width in 24 96; do
  export DASH_WIDTH=$width
  out=$(mktemp)
  trap 'rm -f "$out"' EXIT
  {
    sleep 0.3
    printf '\t'
    for i in 1 2 3 4 5; do sleep 0.1; printf t; done
    sleep 0.2
    if [ "$width" = 24 ]; then printf q; else printf '\003'; fi
  } | timeout 10 script -qec '
    stty cols "$DASH_WIDTH" rows 32
    before=$(stty -g)
    "$DASH_BIN" --replay replay.json || exit 1
    test "$before" = "$(stty -g)" && echo RESTORED
  ' /dev/null >"$out"
  grep -q RESTORED "$out"
  grep -Fq '[?1049h' "$out"
  grep -Fq '[?1049l' "$out"
  grep -Fq 'PASS' "$out"
  grep -Fq "return a - b" "$out"
  grep -Fq "return a + b" "$out"
  rm -f "$out"
  echo "Restored at $width columns"
done
