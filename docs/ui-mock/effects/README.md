# エフェクトの見本（元データ）

設計シートの「エフェクトの見直し・2回目」の、音の出る見本を作る道具。アプリからは読まない。スクラッチの案3とグルーヴの ↺ は、このあと本番版に入れた（2026-12-25）。見本は、入れる前の `app/`（コミット 77bb1dc）をもとに作る。

- `lab-worklet.js`：音の部品。`spin`（巻き戻す）と `cut`（型でこする）。速く読んでもざらつかない読み方（`fine`）もここ
- `lab-engine.js`：曲とのつなぎ。`spin`＝案1、`spinT`＝案2、`voice`＝案3
- `make.py`：`app/` を作業用フォルダに写して、上の2つを差しこむ。ビルドアップの直しと、グルーヴの ↺ もここ
- `cap.js`（鳴らして録る）`vid.js`（1場面を録る）`label.js`（見出し）`mux.py`（絵と音を合わせる）

```
mkdir -p /tmp/base && git archive 77bb1dc app songs | tar -x -C /tmp/base
python3 docs/ui-mock/effects/make.py /tmp/lab /tmp/base && cd /tmp/lab
python3 -m http.server 8130 &          # http://127.0.0.1:8130/app/?lab=spinT で触れる（&rz=1 で1つめ、&rz=2 で2つめのビルドアップの直し）
node vid.js spinT hanabi h2 && node label.js "h2|案2|ドラムは残して、巻き戻す" && python3 mux.py h2     # out/h2.mp4
```
