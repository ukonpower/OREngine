# player ビルドを作る

player ビルドは、シーンを再生する HTML ファイル1つ（`out.html`）を作ります。64KB intro として提出するのは、この `out.html` です。

## 1. ビルドする

作品のリポジトリのルートで、次のコマンドを実行します。

```bash
npm run player:build
```

`project/scenes/main.json` のシーンが、`project/dist/player/out.html` に出力されます。`project/dist/player/` は、ビルドのたびに中身を消してから作り直されます。

| ファイル | 内容 |
| --- | --- |
| `project/dist/player/out.html` | 自己解凍する HTML。提出するファイルです。 |
| `project/dist/player/index.js` | 圧縮する前の JavaScript |
| `stats.html` | player ビルドに含まれたコードの内訳。リポジトリのルートに作られます。 |

## 2. 大きさを確かめる

ログの最後に、圧縮する前と後の大きさが表示されます。

```text
Compressing the file...
Input size: 114,968 bytes
Output size: 31,785 bytes (27.647 %)
Done ✓
```

`Output size` が `out.html` の大きさです。64KB intro では、この値を 65,536 バイト以内に収めます。大きさを減らす方法は、[サイズを減らす](./reduce-size)で説明しています。

ログに `ShaderBuilder: minify をスキップしました` と表示されたときは、シェーダーが minify されていません。`out.html` は本来の大きさより大きくなります。[インストール](../getting-started/installation)の手順 2 で shader_minifier をインストールします。

## 3. HTTP で配信して開く

`out.html` は、ファイルを直接ブラウザで開くと読み込みに失敗します。HTTP で配信して開きます。次のコマンドは、Python の HTTP サーバーで `project/dist/player/` を配信します。

```bash
python3 -m http.server --directory project/dist/player 8080
```

ブラウザで `http://localhost:8080/out.html` を開きます。

1. シェーダーをコンパイルしている間、画面の中央に進み具合の線が表示されます。
2. コンパイルが終わると、**Full Screen** と **Play** が表示されます。**Full Screen** を押すと全画面に切り替わり、**Play** を押すと再生が始まります。
3. タイムラインの終わり（Timeline パネルの `duration`）まで再生すると、`Press Esc to exit` が表示されます。

player は、シーンの解像度で描画した画面を、ウィンドウに収まる大きさで表示します。縦横の比は変わりません。ブラウザのタブには、`project/orengine.json` の `title` が表示されます。

## 解像度を変える

解像度はシーンごとに決めます。エディタの Renderer パネルの Resolution で変えると、シーンのファイルに `resolution/width` / `resolution/height` が保存されます。書かれていないシーンは 1920×1080 で描画します。

```json
"resolution/width": 1080,
"resolution/height": 1920
```

## 焼き込むシーンを選ぶ

player ビルドには、シーンを1つだけ含めます。`main` 以外のシーンを出力するときは、環境変数 `ORENGINE_SCENE` にシーンの名前を指定します。次のコマンドは、`project/scenes/intro.json` を出力します。

```bash
ORENGINE_SCENE=intro npm run player:build
```

## レンダラーを選ぶ

player は、`project/orengine.json` の `backend` の描画方式（`webgl` か `webgpu`）で作られます。

シーンの `rendererType` が `lite` のときは、軽量レンダラーで再生する player が作られます。指定は要りません。軽量レンダラーは [軽量レンダラーを使う](./lite-renderer)で説明しています。

## 含まれるもの

`out.html` には、シーンを再生するのに使うものだけが含まれます。

- シーンに置いたコンポーネント。ログの `[PlayerRegistry] bundling components:` の行に、含まれたコンポーネントの名前が表示されます。
- シーンのコンポーネントが使うライブラリ（`Cloner` の並べ方・楽器など）。ログの `[PlayerRegistry] bundling library:` の行に表示されます。
- シーンが選んだトーンマップの式。ほかの式のシェーダーは含まれません。
- `BLidgeClient` を置いたシーンでは、`project/public/blidge-scene.json`。

シーンに置いたコンポーネントが見つからないときは、ビルドが `[PlayerRegistry] component "<名前>" (scene) not found` で止まります。コンポーネントのファイルを消したときや、クラスの名前を変えたときは、シーンから外すか置き直します。

`project/public/` のファイル（glTF ファイルなど）は `out.html` に含まれません。`project/dist/player/` にコピーされるので、使うときは `out.html` と一緒に配信します。

::: warning 注意
エディタで正しく動いていても、player ビルドでは壊れることがあります。player ビルドではプロパティの名前とシェーダーの名前が短く書き換えられるためです。コンポーネントやシェーダーを変えたら、player ビルドを HTTP で配信して開き、エディタと同じように再生されるかを確かめます。壊れやすい書き方は [サイズを減らす](./reduce-size)で説明しています。
:::

## 関連ページ

- [サイズを減らす](./reduce-size): `out.html` を小さくする方法と、player ビルドで壊れる書き方です。
- [クイックスタート](../getting-started/quickstart): シーンを作ってから player ビルドで出力するまでの手順です。
- [Blender からシーンを送る](./blidge): BLidge のシーンを player ビルドに含めるときの設定です。
