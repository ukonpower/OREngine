# インストール

OREngine は、作品のリポジトリに git submodule として追加して使います。次の手順で submodule を追加し、プロジェクトを作成して、エディタを起動します。

![手順を終えて開いたエディタ](../images/install-editor.png)

*手順を終えて開いた、何も置いていないシーンのエディタ*

## 必要な環境

- Node.js 24
- Git
- macOS または Linux。手順 2 のセットアップスクリプトは、この2つに対応しています。
- shader_minifier と mono。手順 2 でインストールします。

## 手順

コマンドは、すべて作品のリポジトリのルートで実行します。作品のリポジトリは、`git init` 済みのディレクトリです。

### 1. submodule を追加する

OREngine を `orengine/` に追加し、OREngine の依存パッケージをインストールします。

```bash
git submodule add https://github.com/ukonpower/OREngine.git orengine
(cd orengine && npm install)
```

### 2. shader_minifier をインストールする

シェーダーを minify する shader_minifier と、その実行に使う mono をインストールします。

```bash
(cd orengine && npm run shader-minifier:setup)
```

shader_minifier 1.6.0 は `~/Documents/application/shader_minifier/` に置かれます。mono が無いときは、macOS では Homebrew で、Linux では apt-get でインストールします。

OREngine は、開発サーバーでもシェーダーを minify します。minify で壊れるシェーダーに、開発中に気づくためです。shader_minifier を実行できないときは、警告を表示し、minify せずに続けます。このとき、player ビルドの `out.html` は本来の大きさより大きくなります。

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

ターミナルに表示された URL（既定では `http://localhost:3000`）をブラウザで開くと、エディタが表示されます。3000 番のポートが使われているときは、空いている次の番号で起動します。

## 作成されるファイル

`init.ts` は次のファイルを作成し、`package.json` に scripts を追加します。

```text
your-repo/
├─ orengine/                  # OREngine（submodule）
├─ project/
│  ├─ scenes/main.json        # シーン
│  ├─ Resources/
│  │  ├─ Components/          # コンポーネント。サンプルの SampleCube があります
│  │  ├─ Geometries/
│  │  └─ Textures/
│  ├─ public/
│  └─ editor.json             # エディタの設定（出力の解像度）
├─ tsconfig.json              # import のパスを orengine/ に向けた TypeScript の設定
└─ package.json               # scripts に dev / player:build / editor:build を追加
```

- `project/` と `tsconfig.json` がすでにあるときは、作成しません。
- `package.json` には、同じ名前の script が無いときだけ追加します。devDependencies には、scripts の実行に使う `tsx` を追加します。
- OREngine の依存パッケージは、すべて `orengine/` 側にインストールされます。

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

shader_minifier を別の場所に置いたときや、Linux で実行できないときは、実行するコマンドを環境変数 `ORENGINE_SHADER_MINIFIER` で指定します。Linux では、手順 2 で置いた場所を指定する必要があります。

```bash
ORENGINE_SHADER_MINIFIER="mono ~/Documents/application/shader_minifier/shader_minifier.exe" npm run dev
```

### WebGPU で起動する

環境変数 `ORENGINE_RENDERER` に `webgpu` を指定します。

```bash
ORENGINE_RENDERER=webgpu npm run dev
```

WebGPU のときは、開発サーバーが自己署名の証明書を使って HTTPS で起動します。ブラウザに証明書の警告が表示されたら、そのページへ進みます。
