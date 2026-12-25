# エフェクトの見本（元データ）

設計シートの「スクラッチの考え直し」「ビルドアップの決まる瞬間」「グルーヴの絵を押すと戻る」の、音の出る見本を作る道具。アプリからは読まない。

- `lab-worklet.js`：音の部品。`spin`（巻き戻す）と `cut`（型でこする）。速く読んでもざらつかない読み方（`fine`）もここ
- `lab-engine.js`：曲とのつなぎ。`spin`＝案1、`spinT`＝案2、`voice`＝案3
- `make.py`：`app/` を作業用フォルダに写して、上の2つを差しこむ。ビルドアップの直しと、グルーヴの ↺ もここ
- `cap.js`（鳴らして録る）`vid.js`（1場面を録る）`label.js`（見出し）`mux.py`（絵と音を合わせる）

```
python3 docs/ui-mock/effects/make.py /tmp/lab && cd /tmp/lab
python3 -m http.server 8130 &          # http://127.0.0.1:8130/app/?lab=spinT で触れる（&rz=1 でビルドアップの直し）
node vid.js spinT hanabi h2 && node label.js "h2|案2|ドラムは残して、巻き戻す" && python3 mux.py h2     # out/h2.mp4
```
