#!/bin/bash
# 本番版の試験をまとめて動かす（4本ずつ同時）。使い方は README.md
#   bash tools/test/run.sh          … Chromium で全部
#   bash tools/test/run.sh webkit   … WebKit（Safariと同じ種類）で
#   bash tools/test/run.sh "play.js fx 375 548" "monkey.js 5"   … 選んで動かす
cd "$(dirname "$0")/../.." || exit 1
export PORT=${PORT:-8123}; T=tools/test; O=$(mktemp -d)
python3 -m http.server "$PORT" >/dev/null 2>&1 & S=$!; trap 'kill $S 2>/dev/null; rm -rf "$O"' EXIT; sleep 1
kill -0 $S 2>/dev/null || { echo "ポート $PORT が使えない（PORT=番号 で変えられる）"; exit 1; }
if [ "$1" = webkit ]; then P=1; R=(xvfb-run -a -s "-screen 0 1400x1200x24" node); L=("webkit/play.js" "webkit/make.js rec" "webkit/make.js grow")
else P=4; R=(node); L=("$@"); fi
if [ ${#L[@]} = 0 ]; then
  for x in base fx rub home pad mix tone cells chord; do L+=("play.js $x"); done
  for x in rec chop sing add extra songs grow; do L+=("make.js $x"); done
  for x in edge mic tips share; do L+=("edge.js $x"); done
  L+=("play.js base 375 548" "play.js fx 375 548" "make.js rec 375 548" "make.js grow 375 548" "play.js base 375 628" "make.js grow 375 628" "play.js base 393 659" "play.js tone 430 740" "make.js add 430 740" "monkey.js 1" "monkey.js 2" "monkey.js 3" "monkey.js 4 grow" "font.js")
fi
# 1本終わるたびに次を始める（いつも P 本ずつ。後ろで配信の1つも動いているので、それを足して数える）
i=0; for x in "${L[@]}"; do while [ "$(jobs -rp | wc -l)" -gt "$P" ]; do wait -n; done; ( timeout 110 "${R[@]}" $T/$x > "$O/$i" 2>&1; echo $? > "$O/$i.code" ) & i=$((i+1)); done
while [ "$(jobs -rp | wc -l)" -gt 1 ]; do wait -n; done
bad=0; for ((j=0;j<i;j++)); do n=$(grep -c '^OK' "$O/$j"); if [ "$(cat "$O/$j.code")" = 0 ] && ! grep -q '^NG\|^FAIL\|  *NG ' "$O/$j"; then echo "OK  ${L[$j]}（$n）"; else bad=$((bad+1)); echo "NG  ${L[$j]}（終わりの番号 $(cat "$O/$j.code")）"; grep -v '^OK' "$O/$j" | cut -c1-400; fi; done
[ $bad = 0 ] && echo "全部OK（$i本）" || { echo "失敗 $bad本／$i本"; exit 1; }
