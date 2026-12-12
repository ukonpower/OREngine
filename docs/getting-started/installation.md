# インストール

OREngine は、作品のリポジトリに依存パッケージとして追加して使います。追加の方法は次の2つです。どちらで追加しても、作品のリポジトリのファイル構成と、`npm run dev` などのコマンドは同じです。

| 追加の方法 | 向いている人 |
| --- | --- |
| [npm で追加する](#npm-で追加する)（GitHub のリリースのタグを指定します） | 作品を作るだけの人 |
| [git submodule で追加する](#git-submodule-で追加する) | OREngine のコードを直しながら作品を作る人 |

## 必要な環境

- Node.js 24
- Git
- macOS または Linux。ツールをインストールする `orengine setup` は、この2つに対応しています。

## npm で追加する

### 1. 作品のリポジトリを作成する

`orengine init` で、作品のリポジトリのファイルを作成します。次のコマンドは、`my-intro` ディレクトリを作成し、v0.0.5 の OREngine を使う設定を書き込みます。

```bash
npx github:ukonpower/OREngine#v0.0.5 init my-intro
cd my-intro
```

- `v0.0.5` は使うバージョンです。バージョンの一覧は [GitHub Releases ↗](https://github.com/ukonpower/OREngine/releases) にあります。
- 作成されるファイルは、[作品のリポジトリのファイル構成](#作品のリポジトリのファイル構成)で説明しています。
- 今いるディレクトリに作成するときは、`my-intro` を省きます。すでにあるファイルは上書きしません。
- `orengine init` は `git init` を実行しません。git で管理するときは、`git init` を実行します。

`package.json` がすでにあるときは、`orengine init` は `package.json` を書き換えません。足りない scripts があるときは、足す内容が表示されるので、`package.json` の `scripts` に書き足します。OREngine と `typescript` の依存は表示されないので、次のコマンドで追加します。`typescript@^5.6.3` は、`orengine init` が新しく作成する `package.json` に書く指定と同じです。

```bash
npm install -D github:ukonpower/OREngine#v0.0.5 typescript@^5.6.3
```

### 2. 依存パッケージをインストールする

```bash
npm install
```

OREngine と、その実行に使うパッケージがインストールされます。インストールの後に、TypeScript の設定 `.orengine/tsconfig.json` が作成されます。

### 3. ツールをインストールする

次の3つをインストールします。

- シェーダーを minify する shader_minifier
- shader_minifier の実行に使う mono
- [シーン CLI](../guide/scene-cli) がエディタのタブの無いときに使う、Playwright の Chromium

```bash
npx orengine setup
```

mono が無いときは、macOS では Homebrew で、Linux では `sudo apt-get` でインストールします。macOS で Homebrew が無いときはエラーで止まるので、先に [Homebrew ↗](https://brew.sh) をインストールします。Linux では、sudo のパスワードを聞かれることがあります。すでにインストールされているものは、インストールし直しません。

shader_minifier は次の場所に置かれます。

| OS | 場所 |
| --- | --- |
| macOS | `~/Library/Caches/orengine/shader_minifier/<版>/` |
| Linux | `$XDG_CACHE_HOME/orengine/shader_minifier/<版>/`（`XDG_CACHE_HOME` が無いときは `~/.cache/orengine/...`） |

shader_minifier を実行できない環境でも、エディタと player ビルドは動きます。ただし、シェーダーが minify されないので、`out.html` は本来の大きさより大きくなります。

### 4. エディタを起動する

開発サーバーを起動します。

```bash
npm run dev
```

ターミナルに表示された URL（既定では `http://localhost:3000`）をブラウザで開くと、次のエディタが表示されます。3000 番のポートが使われているときは、空いている次の番号で起動します。

![何も置いていないシーンを開いたエディタ](../images/install-editor.png)

## git submodule で追加する

OREngine を作品のリポジトリの `orengine/` に submodule として追加し、npm の workspaces で依存パッケージとして使います。`orengine/` のコードを直すと、作品の開発サーバーとビルドにそのまま反映されます。

コマンドは、すべて作品のリポジトリのルートで実行します。作品のリポジトリは、`git init` 済みのディレクトリです。

### 1. submodule を追加する

OREngine を `orengine/` に追加し、使うバージョンのタグに切り替えます。

```bash
git submodule add https://github.com/ukonpower/OREngine.git orengine
git -C orengine checkout v0.0.5
```

### 2. package.json を作成する

作品のリポジトリのルートに、次の `package.json` を作成します。`workspaces` に書いた `orengine/` が、依存パッケージ `orengine` としてインストールされます。

```json
{
  "name": "my-intro",
  "private": true,
  "workspaces": [ "orengine" ],
  "scripts": {
    "dev": "orengine dev",
    "build": "orengine build",
    "build:editor": "orengine build --editor",
    "prepare": "orengine sync"
  }
}
```

`package.json` がすでにあるときは、`workspaces` と `scripts` の4つを追加します。

### 3. 依存パッケージをインストールする

```bash
npm install
```

OREngine の依存パッケージも、作品のリポジトリの `node_modules/` にインストールされます。`orengine/` の中で `npm install` を実行する必要はありません。

### 4. プロジェクトを作成する

`orengine init` で、`project/`・`tsconfig.json`・`.gitignore` を作成します。`package.json` はすでにあるので、書き換えません。

```bash
npx orengine init
```

### 5. ツールをインストールして、エディタを起動する

npm で追加したときの[手順 3](#_3-ツールをインストールする) と[手順 4](#_4-エディタを起動する) と同じです。

```bash
npx orengine setup
npm run dev
```

## 作品のリポジトリを clone する

作品のリポジトリを別の場所や別のマシンに clone したときは、ルートで `npm install` を実行します。`.orengine/tsconfig.json` も作成されます。

npm で追加したときは、次のコマンドを実行します。

```bash
git clone <作品のリポジトリの URL> my-intro
cd my-intro
npm install
```

submodule で追加したときは、`--recurse-submodules` を付けて clone します。

```bash
git clone --recurse-submodules <作品のリポジトリの URL> my-intro
cd my-intro
npm install
```

`--recurse-submodules` を付けずに clone したときは、`git submodule update --init` を実行してから `npm install` を実行します。

shader_minifier・mono・Chromium は、作品のリポジトリの外に置かれます。そのマシンで初めて使うときは、`npx orengine setup` も実行します。

`.env.local` は git で管理しないので、clone した先にはありません。使っていたときは、作り直します。

## 作品のリポジトリのファイル構成

npm で追加したときも、submodule で追加したときも、作品のリポジトリは次の構成になります。

```text
my-intro/
├─ package.json           # scripts と、OREngine の依存
├─ package-lock.json
├─ tsconfig.json          # .orengine/tsconfig.json を extends します
├─ .gitignore
├─ project/               # プロジェクト
│  ├─ orengine.json       # 描画方式と player のタイトル
│  ├─ scenes/main.json    # シーン
│  ├─ Resources/
│  │  ├─ Components/      # コンポーネント。サンプルの SampleCube があります
│  │  ├─ Geometries/
│  │  └─ Textures/
│  ├─ public/
│  └─ editor.json         # エディタの初期の配置
├─ .orengine/             # orengine コマンドが作成するファイル
├─ .env.local             # 自分の環境の設定（任意）
└─ orengine/              # OREngine（submodule で追加したときだけ）
```

| パス | 置くもの |
| --- | --- |
| `project/` | シーン・コンポーネント・テクスチャなど、作品のデータ。git で管理します。 |
| `tsconfig.json` | TypeScript の設定。`.orengine/tsconfig.json` を extends します。自分の設定を足すときは、このファイルに書きます。 |
| `.orengine/` | `orengine` コマンドが作成するファイルです。TypeScript の設定（`tsconfig.json`）と、開発サーバーの情報が置かれます。手で書き換えません。git で管理しません。 |
| `.env.local` | 人によって違う設定を、環境変数の形で書きます。git で管理しません。 |

`project/orengine.json` は必須です。無いと、`npm run dev` とビルドがエラーで止まります。

### package.json の scripts

| script | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバーを起動し、エディタを開けるようにします |
| `npm run build` | シーンを [player ビルド](../guide/player-build)にして、`project/dist/player/out.html` に出力します |
| `npm run build:editor` | エディタごとシーンを `project/dist/static/` に出力します |
| `prepare` | `npm install` の後に `orengine sync` を実行し、`.orengine/tsconfig.json` を作成し直します |

`.orengine/tsconfig.json` には、OREngine のモジュールを import するためのパスが書かれます。`npm install` の後と、`npm run dev`・`npm run build` の起動時に作成し直されるので、OREngine のバージョンを上げても古いままにはなりません。

### .env.local

`npm run dev` とビルドは、起動時に作品のリポジトリのルートの `.env.local` を読みます。次の例は、開発サーバーの HTTPS の証明書を指定します。

```bash
ORENGINE_HTTPS_CERT=/path/to/server.crt
ORENGINE_HTTPS_KEY=/path/to/server.key
```

シェルで指定した環境変数は、`.env.local` の値より優先されます。

### .gitignore

`orengine init` は、次の `.gitignore` を作成します。

```text
node_modules
dist
.orengine/
.env.local
editor.local.json
tmp
stats.html
```

| パス | 内容 |
| --- | --- |
| `dist` | player ビルドと `build:editor` の出力（`project/dist/`） |
| `.orengine/` | `orengine` コマンドが作成するファイル |
| `.env.local` | 自分の環境の設定 |
| `editor.local.json` | エディタの操作の状態（開いているシーン・選択・パネルの配置など） |
| `tmp` | シェーダーの minify の作業ファイル |
| `stats.html` | player ビルドに含まれたコードの内訳 |

## 型チェックする

`tsc` で型チェックします。`typescript` は、npm で追加したときは `orengine init` が書く devDependencies から、submodule で追加したときは OREngine の依存としてインストールされます。

```bash
npx tsc --noEmit
```

## うまくいかないとき

### `orengine.json がありません` と表示される

`npm run dev` とビルドは、`project/orengine.json` のあるディレクトリをプロジェクトとして開きます。`project/` が無いときは、`npx orengine init` で作成します。別の場所のプロジェクトを開くときは、`--project` でディレクトリを指定します。

```bash
npx orengine dev --project path/to/project
```

### `ShaderBuilder: minify をスキップしました` と表示される

shader_minifier を実行できていません。`npx orengine setup` をやり直します。

以前の `npm run shader-minifier:setup` でインストールした shader_minifier は `~/Documents/application/shader_minifier/` にあり、今は使われません。`npx orengine setup` を実行すると、新しい場所にインストールされます。

shader_minifier を別の場所に置いたときは、実行するコマンドを環境変数 `ORENGINE_SHADER_MINIFIER` で指定します。次の行を `.env.local` に書きます。

```bash
ORENGINE_SHADER_MINIFIER="mono /path/to/shader_minifier.exe"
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
