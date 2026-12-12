# インストール

OREngine は、作品のリポジトリに git submodule として追加して使います。次の手順で submodule を追加し、プロジェクトを作成して、エディタを起動します。

## 必要な環境

- Node.js 24
- Git
- macOS または Linux。手順 2 の `orengine setup` は、この2つに対応しています。
- shader_minifier・mono・Playwright の Chromium。手順 2 でインストールします。

## 手順

コマンドは、すべて作品のリポジトリのルートで実行します。作品のリポジトリは、`git init` 済みのディレクトリです。

### 1. submodule を追加する

OREngine を `orengine/` に追加し、OREngine の依存パッケージをインストールします。

```bash
git submodule add https://github.com/ukonpower/OREngine.git orengine
(cd orengine && npm install)
```

### 2. ツールをインストールする

次の3つをインストールします。

- シェーダーを minify する shader_minifier
- shader_minifier の実行に使う mono
- [シーン CLI](../guide/scene-cli) がエディタのタブの無いときに使う、Playwright の Chromium

```bash
(cd orengine && npx orengine setup)
```

mono が無いときは、macOS では Homebrew で、Linux では apt-get でインストールします。すでにインストールされているものは、インストールし直しません。

shader_minifier は次の場所に置かれます。

| OS | 場所 |
| --- | --- |
| macOS | `~/Library/Caches/orengine/shader_minifier/<版>/` |
| Linux | `$XDG_CACHE_HOME/orengine/shader_minifier/<版>/`（`XDG_CACHE_HOME` が無いときは `~/.cache/orengine/...`） |

shader_minifier を実行できない環境でも、エディタと player ビルドは動きます。ただし、シェーダーが minify されないので、`out.html` は本来の大きさより大きくなります。

### 3. プロジェクトを作成する

`init.ts` でプロジェクトのファイルを作成し、作品のリポジトリの依存パッケージをインストールします。

```bash
npx tsx orengine/scripts/init.ts
npm install
```

### 4. エディタを起動する

開発サーバーを起動します。

```bash
npm run dev
```

ターミナルに表示された URL（既定では `http://localhost:3000`）をブラウザで開くと、次のエディタが表示されます。3000 番のポートが使われているときは、空いている次の番号で起動します。

![何も置いていないシーンを開いたエディタ](../images/install-editor.png)

## 作成されるファイル

`init.ts` は次のファイルを作成し、`package.json` に scripts を追加します。

```text
your-repo/
├─ orengine/                  # OREngine（submodule）
├─ project/
│  ├─ orengine.json           # 描画方式と player のタイトル
│  ├─ scenes/main.json        # シーン
│  ├─ Resources/
│  │  ├─ Components/          # コンポーネント。サンプルの SampleCube があります
│  │  ├─ Geometries/
│  │  └─ Textures/
│  ├─ public/
│  └─ editor.json             # エディタの初期の配置
├─ tsconfig.json              # import のパスを orengine/ に向けた TypeScript の設定
└─ package.json               # scripts に dev / player:build / editor:build を追加
```

- `project/` と `tsconfig.json` がすでにあるときは、作成しません。
- `project/orengine.json` は必須です。無いと、`npm run dev` とビルドがエラーで止まります。
- `package.json` には、同じ名前の script が無いときだけ追加します。devDependencies には、scripts の実行に使う `tsx` を追加します。

| script | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバーを起動し、エディタを開けるようにします |
| `npm run player:build` | シーンを `project/dist/player/out.html` に出力します |
| `npm run editor:build` | エディタごとシーンを `project/dist/static/` に出力します |

## .gitignore に追加するもの

次のファイルとディレクトリは、エディタとビルドが作成します。作品のリポジトリの `.gitignore` に追加します。

```text
node_modules/
project/editor.local.json
project/dist/
tmp/
stats.html
```

| パス | 内容 |
| --- | --- |
| `project/editor.local.json` | エディタの操作の状態（開いているシーン・選択・パネルの配置など） |
| `project/dist/` | player ビルドと `editor:build` の出力 |
| `tmp/` | シェーダーの minify の作業ファイル |
| `stats.html` | player ビルドに含まれたコードの内訳 |

## うまくいかないとき

### `ShaderBuilder: minify をスキップしました` と表示される

shader_minifier を実行できていません。手順 2 をやり直します。

以前の `npm run shader-minifier:setup` でインストールした shader_minifier は `~/Documents/application/shader_minifier/` にあり、今は使われません。手順 2 の `orengine setup` を実行すると、新しい場所にインストールされます。

shader_minifier を別の場所に置いたときは、実行するコマンドを環境変数 `ORENGINE_SHADER_MINIFIER` で指定します。

```bash
ORENGINE_SHADER_MINIFIER="mono ~/Documents/application/shader_minifier/shader_minifier.exe" npm run dev
```

### WebGPU で起動する

`project/orengine.json` の `backend` を `webgpu` にします。`title` は player のタイトルです。

```json
{
	"title": "my-intro",
	"backend": "webgpu"
}
```

開発サーバーの起動中に `backend` を書き換えたときは、開発サーバーを止めて起動し直します。書き換えるとターミナルにメッセージが表示されます。

一時的に別の描画方式で起動するときは、環境変数 `ORENGINE_RENDERER` に `webgl` か `webgpu` を指定します。`orengine.json` より優先されます。

WebGPU のときは、開発サーバーが自己署名の証明書を使って HTTPS で起動します。ブラウザに証明書の警告が表示されたら、そのページへ進みます。
