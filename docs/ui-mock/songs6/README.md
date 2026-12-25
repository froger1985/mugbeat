# 曲調の候補6つ（元データ）

設計シートの「曲調を足す」の、聞き比べの動画を作る道具。アプリからは読まない。**2026-12-25 に6曲とも本番版へ入れた（`app/songs.js`）。これからは、そちらを直す。**

- `cand.js`：6曲ぶんの音の並びと、新しい音色（オルガンの「ンチャ」・マリンバ・ログドラム・オルガンベース・サンバの低いドラム）。アプリに入れるときは、選んだ曲を `songs/kits.js`、音色を `songs/dsp.js` へ移す
- 足した音（`extra`）が初めから入っている曲が3つある。今のアプリには、曲のほうから足した音を入れるしくみがないので、`app/engine.js` の `applySong` も直す（`make.py` に直し方がある）

```
python3 docs/ui-mock/songs6/make.py /tmp/cand && cd /tmp/cand && python3 -m http.server 8150 &      # http://127.0.0.1:8150/app/?song=dub
node vid6.js dub 5 0 1 && node label6.js "dub|1|ダブ|説明|#2f6b3c" && python3 mux6.py dub              # out/dub.mp4
```
