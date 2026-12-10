# BLidgeClient

Blender から BLidge で送ったシーンを読み込み、エンティティとして並べるコンポーネントです。Blender のオブジェクトの位置・カメラ・ライト・アニメーションを、エディタのシーンに取り込みます。

## フィールド

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `mode` | 選択 | `websocket` | シーンの読み込み方です。`websocket` は、Blender と WebSocket でつなぎ、Blender で編集した内容をその場で受け取ります。`json` は、プロジェクトの `public/blidge-scene.json` を読みます。 |
| `gltf` | 真偽値 | `false` | メッシュの形を glTF ファイルから読みます。 |
| `gltfPath` | 文字列 | `/scene.glb` | `gltf` が `true` のときに読む glTF ファイルのパスです。`/` で始まるパスは、プロジェクトの `public/` からのパスです。 |
| `websocket/url` | 文字列 | `ws://localhost:3100` | 接続先の URL です。`mode` が `websocket` のときだけ表示されます。 |
| `attachments` | 配列 | `[]` | Blender から読み込んだエンティティに、エディタで追加したコンポーネントです。Property パネルには表示されません。 |

`mode` が `websocket` のときは、Property パネルに **Reconnect** ボタンが表示されます。押すと、`websocket/url` に接続し直します。

## 動き

### エンティティの作り方

- Blender のシーンは、`BLidgeClient` を付けたエンティティの子の `blidgeRoot` の下に作られます。エンティティの名前は、Blender のオブジェクトの名前です。
- 読み込み直すたびに、Blender に無くなったオブジェクトのエンティティは削除されます。
- Blender から読み込んだエンティティは、シーンファイルに保存されません。読み込むたびに、Blender のシーンから作られます。

### 追加したコンポーネントの保存

- Blender から読み込んだエンティティにエディタで追加したコンポーネントは、`attachments` にエンティティの名前ごとに保存されます。読み込み直すたびに、同じ名前のエンティティに付け直されます。
- Blender でオブジェクトの名前を変えると、そのオブジェクトに追加していたコンポーネントは付け直されません。そのままシーンを保存すると、`attachments` からも消えます。

### アニメーション

- Blender のアニメーションは、キーフレームと同じ仕組みで再生されます。player ビルドでも再生されます。
- Blender でキーを打った軸は、エディタで打ったキーより Blender の値が優先されます。
- Blender で打ったキーは、エディタでは編集できません。Blender で編集します。

### Blender との同期

- `mode` が `websocket` のとき、Blender のタイムラインで再生・停止・時刻の移動をすると、エディタのタイムラインも同じように動きます。
- Blender でオブジェクトを選ぶと、エディタでも同じエンティティが選ばれます。

### player ビルド

- player ビルドでは WebSocket で接続しません。`mode` が `websocket` のままだと、player ビルドでは何も読み込まれません。player ビルドの前に `mode` を `json` にします。
- `mode` が `json` のとき、`public/blidge-scene.json` の中身は `out.html` に含まれます。
- `gltf` が `true` のとき、player ビルドでも実行時に `gltfPath` のファイルを読み込みます。glTF ファイルは `out.html` に含まれないので、`out.html` と一緒に配信します。

## 関連ページ

- [Blender からシーンを送る](../../guide/blidge): Blender とエディタをつなぐ手順です。
- [BLidger](./blidger): Blender から読み込んだエンティティに付くコンポーネントです。
- [Animation](./animation): キーフレームの再生の仕組みです。
