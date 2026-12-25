# 新しい画面の見本（元データ）

設計シートの「画面の組み直し」の見本を作る道具。アプリからは読まない。これを手本にした本番の画面は `app/` にある（2026-12-25）。

- `ui/ui.js` `ui/ui.css` `ui/pics.js`：画面の本体、形と色、動く絵。ひとことの文は `ui.js` の `SAY`
- `ui/patch.js`：`proto2/app.js` を読みこむときだけ、音のしくみを見本から使えるようにする（ファイルは変えない）
- `looks/enamel.js`：案A「ホーローのマグ」の色と形。`looks/scenes.js` `looks/look.js` は、前に見せた全画面の画像を作る
- `ui/run.js a|b|c|d [se]`：場面ごとの画像。`ui/eight.js [se]`：トラックを8つにした画像。`uicomp.js`：説明つきにまとめる
- `ui/video.js v`（画面）と `ui/video.js a`（音）→ `ui/mux.py 0.095` で動画。`ui/sync3.py 秒` で、絵と音のずれを測る
- `ui/audit.js`（今の画面）、`ui/count.js`（見本）：さわれる物の数と大きさ

使うとき：作業用の場所に丸ごとコピーして、`looks/` で `npm i @fontsource/zen-kaku-gothic-new @fontsource/jost`。リポジトリの一番上をポート8123で配信しておく。`looks/scenes.js` は、マイクの代わりに使う短い録音 `cup.wav` も要る。
