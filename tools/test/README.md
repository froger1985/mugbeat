# 本番版（`app/`）の試験

ブラウザを画面なしで動かして、本物のタッチと同じ操作で `app/` を試す。`app/` を変えたら、公開する前に全部通す。

```
bash tools/test/run.sh                               # Chromium で全部（2〜3分）
bash tools/test/run.sh webkit                        # WebKit（Safariと同じ種類）で
bash tools/test/run.sh "play.js fx 375 548"          # 1つだけ（幅375・高さ548）
APP=try bash tools/test/run.sh "play.js base"        # 試し版（try/）で。保存の入れ物が違うので make.js songs・edge.js share は対象外
```

| ファイル | 試すこと |
|---|---|
| `play.js` | 鳴らす・うつわ・段を選ぶ・エフェクト・スクラッチ・パッド・ミキサー・↺・音色・パターン・コード |
| `make.js` | 録音・加工・チョップ・うたう・足す・移す・はじめから足した音が付いている曲・保存・1から作る |
| `edge.js` | 変なタイミング、マイクが使えないとき、つぎに試すこと、音だけ版との行き来 |
| `monkey.js` | 約30秒でたらめに触る。止めると静かになるか、エラーが出ないか |
| `font.js` | 用意した書体以外で出ている文字がないか |
| `perf.js` | 重さ。`run.sh "perf.js app 6"`（CPUを6倍遅く）。「★音の余裕」が0より小さいと、音が遅れる |
| `same.js` | 曲ごとの音の大きさ（音だけ版と比べられるのは、共用の14曲）。`run.sh "same.js app 0 7" "same.js proto2 0 7"` で、音だけ版と比べる |
| `webkit/` | 同じことを WebKit で（iPhoneの幅の枠の中に開く） |

- 要るもの：Node.js と Playwright（Chromium）、Python 3。WebKit は `apt install webkit2gtk-driver xvfb` と `pip install pillow`
- 画像は、パソコンの一時フォルダの `mugbeat-test/` にできる
- 音は自分の耳で、指の触り心地はiPhoneで確かめる（ここでは「エラーが出ない・決めたとおりに動く」までしか分からない）
