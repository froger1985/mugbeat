# CLAUDE.md — Mugbeat

作業を始める前に、必ず `docs/design.md`（設計シート）を読むこと。

## これは何か

身近な音を録って、音程を変えて、重ねていくだけで曲になる「遊びの音楽ツール」。
iPhoneのブラウザで動くWebアプリ。はじめての人にもわかる操作性で、大人が触って楽しいクオリティを目指す。専門用語は使ってよい（子供向けという前提は、2026-12-24になくした）。

## 進め方（合図）

- 合図があるまで、その段階の作業をしない。特に「実装して」と言われるまで実装しない
  - 「仕様を決めよう」→ 仕様を決める
  - 「音だけ版を実装して」→ 色の四角だけの画面で、録る・重ねる・いじるを動かす
  - 「本番の絵を作って」→ 確認用の画像まで。アプリには入れない
  - 「絵を差し替えて」→ 本番の絵をアプリに入れる
- 中身を固めてから絵を作り込む。仮版と本番版は別のリンクで両方残す
- 決まったこと・たたき台・まだ決めていないことは `docs/design.md` で区別されている。たたき台や未決の項目を、確認なしに確定扱いしない

## 必ず守ること

- 対応はiPhone（Safari）だけ
- 録った音は利用者の端末の中だけに保存する。ネットに上げない
- サーバー（PHP・Pythonなど）は使わない。静的なファイルだけで作る
- 最後の出力に音量の上限（リミッター）を必ず入れる
- 「音をとる」間はループを止める（または小さくする）。録音は雑音消しをオフにする
- 「音をとる」と「たたいて入れる」は、名前・アイコン・色を完全に分ける
- 既存の曲・ゲーム・キャラクターをそのまま再現しない

## 報告のしかた

- 改修が終わったら、毎回かならず確認用のURLを伝える
  - 本番版：https://froger1985.github.io/mugbeat/app/
  - 曲をシンプルにした試し版（保留中）：https://froger1985.github.io/mugbeat/try/
  - 新しい音だけ版：https://froger1985.github.io/mugbeat/proto2/
  - 前の音だけ版：https://froger1985.github.io/mugbeat/proto/
  - 新しい5曲の聞き比べ：https://froger1985.github.io/mugbeat/test/new.html
  - 1小節だけの曲（試作）：https://froger1985.github.io/mugbeat/test/simple.html
  - 曲調の聞き比べ：https://froger1985.github.io/mugbeat/test/songs.html
  - マイクのテスト：https://froger1985.github.io/mugbeat/test/mic.html
  - 入口：https://froger1985.github.io/mugbeat/

## 技術方針

- HTML / CSS / JavaScript（Web Audio API）
- 公開先：GitHub Pages（https が必要。マイクはhttpsのページでしか使えない）
- 個人の情報・秘密（APIキーなど）はコード・コミットに書かない
- 本番版は `app/`。音のしくみ（`engine.js`・`sound.js`）と画面（`ui.js`・`pics.js`・`style.css`）に分かれている。音だけ版（`proto2/`・`proto/`）は、そのまま残しておく
- できている曲は20曲。14曲は `songs/kits.js`（音だけ版と共用）、本番版だけの6曲は `app/songs.js`。新しい曲は `app/songs.js` に足す（音だけ版を変えないため）。足した曲の音量は `node tools/gains.js app` → `app/gains.js`。`app/songs.js`・`app/gains.js`・`app/song-worker.js` を変えたら、`app/index.html` の番号と `app/sound.js` の `V` も変える（`songs/` と同じ番号にそろえる）
- `app/` の js・css・書体を変えたら、`app/index.html` の `?v=` の番号も変える（`robo.js`・`sing.js`・`voice-worker.js` は `app/sound.js` の中、`fx-worklet.js` は `app/engine.js` の中、書体は `app/style.css` の中の番号も）。画面の文字に新しい漢字を足したら、書体を作り直す（`tools/fonts.py`。使い方はファイルの頭）
- `app/` を変えたら、`tools/test/` の試験を通してから公開する（使い方は `tools/test/README.md`）
- `try/` は、曲をシンプルにした試し版（`app/` の写し。2026-12-25 に保留）。もう一度やるときの手順は `try/README.md`。js・css を変えたら `try/index.html` の `?v=` も変える（`songs.js`・`song-worker.js` は `try/sound.js` の `V` も）
- `proto/` の js・css を変えたら、`proto/index.html` の `?v=` の番号も変える（iPhoneに古い版が残って、直した所が出ないのを防ぐ）。`proto2/` も同じ（`robo.js`・`voice-worker.js` を変えたら、`sound.js` の中の `voice-worker.js?v=` も。`fx-worklet.js` を変えたら、`app.js` の中の `fx-worklet.js?v=` も）。`songs/` を変えたときは、`app/index.html`・`proto2/index.html`・`test/new.html`・`test/simple.html`・`test/songs.html` の番号と、`app/sound.js`・`proto2/sound.js` の `V`、`app/voice-worker.js` の中の `dsp.js?v=` も変える。`songs/kits.js` の音色やリズムを変えたら、曲ごとの音量も作り直す（`node tools/gains.js` → `songs/gains.js`）
