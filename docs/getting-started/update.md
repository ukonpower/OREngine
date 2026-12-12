# アップデート

OREngine のバージョンは、npm で追加したときは `package.json` の `orengine` の依存が指すタグで、submodule で追加したときは submodule が指すコミットで決まります。

::: warning 注意
OREngine は、古い書き方を動かし続けるための互換のコードを残しません。バージョンを上げると、コンポーネントのコードやシーンのファイルを書き換える必要があることがあります。
:::

## 1. リリースノートを読む

上げる前に、[GitHub Releases ↗](https://github.com/ukonpower/OREngine/releases) で、今のバージョンから上げる先のバージョンまでのリリースノートを読みます。リリースノートの「破壊的変更」の節に、書き換えが必要な変更が書かれています。

今のバージョンは、npm で追加したときは次のコマンドで確かめられます。

```bash
npm ls orengine
```

submodule で追加したときは、次のコマンドで確かめられます。

```bash
git -C orengine describe --tags
```

タグの付いたコミットなら `v0.0.5` のように表示されます。タグより後のコミットなら、`v0.0.5-12-g3f7a0acd` のように、最後のタグからのコミット数とコミットの ID が続きます。

## 2. OREngine を上げる

### npm で追加したとき

上げる先のバージョンのタグを指定して、インストールし直します。`v0.0.5` は、上げる先のバージョンに置き換えます。

```bash
npm install -D github:ukonpower/OREngine#v0.0.5
```

`package.json` の `orengine` の依存と `package-lock.json` が書き換わります。`.orengine/tsconfig.json` は、次に `npm run dev` か `npm run build` を実行したときに作成し直されます。すぐに作成し直すときは、`npx orengine sync` を実行します。

### submodule で追加したとき

submodule を上げる先のバージョンのタグに切り替え、作品のリポジトリのルートで `npm install` を実行します。`v0.0.5` は、上げる先のバージョンに置き換えます。

```bash
git -C orengine fetch --tags
git -C orengine checkout v0.0.5
npm install
```

`npm install` は、OREngine の新しい依存パッケージをインストールし、`.orengine/tsconfig.json` を作成し直します。

main ブランチの最新のコミットに上げるときは、`git -C orengine checkout v0.0.5` の代わりに次のコマンドを実行します。OREngine の main ブランチには、リリースと緊急の修正だけがマージされます。

```bash
git submodule update --remote orengine
```

## 3. 動作を確かめる

`npm run dev` でエディタを開いてシーンが表示されることと、`npm run build` が通ることを確かめます。

## 4. 変更をコミットする

npm で追加したときは、`package.json` と `package-lock.json` をコミットします。

```bash
git add package.json package-lock.json
git commit -m "OREngine を v0.0.5 に更新"
```

submodule で追加したときは、submodule が指すコミットの変更と `package-lock.json` をコミットします。

```bash
git add orengine package-lock.json
git commit -m "OREngine を v0.0.5 に更新"
```

## v0.0.4 以前の submodule の構成から移る

v0.0.4 以前は、`orengine/` の中で `npm install` を実行し、`orengine/scripts/init.ts` で `tsconfig.json` と scripts を作成していました。v0.0.5 からは、[git submodule で追加する](./installation#git-submodule-で追加する)の構成で使います。次の手順で移ります。

### 1. submodule を上げる

```bash
git -C orengine fetch --tags
git -C orengine checkout v0.0.5
```

### 2. OREngine の中の node_modules を消す

`orengine/node_modules/` に古いバージョンの依存パッケージが残っていると、作品のリポジトリの `node_modules/` より先に読み込まれます。

```bash
rm -rf orengine/node_modules
```

### 3. package.json を書き換える

`package.json` の `scripts` の `dev`・`player:build`・`editor:build`（`tsx orengine/scripts/run.ts ...` や `node orengine/scripts/cli/bin.js ...`）を消し、`workspaces` と新しい `scripts` を書きます。devDependencies の `tsx` は要らないので消します。`bin` に `orengine` を書いていたときは、それも消します。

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

player ビルドのコマンドは、`npm run player:build` から `npm run build` に変わります。エディタごと出力するコマンドは、`npm run editor:build` から `npm run build:editor` に変わります。

### 4. tsconfig.json を書き換える

`tsconfig.json` を次の内容にします。`paths` と `typeRoots` は `.orengine/tsconfig.json` に書かれるので、`tsconfig.json` には書きません。自分で足した設定があるときは、`extends` の後に書き足します。

```json
{
  "extends": "./.orengine/tsconfig.json"
}
```

### 5. orengine.json を作成する

v0.0.5 から、`project/orengine.json` が必須になりました。描画方式（`webgl` か `webgpu`）と player のタイトルを書きます。

```json
{
	"title": "my-intro",
	"backend": "webgl"
}
```

### 6. 解像度をシーンに設定する

v0.0.5 から、出力の解像度はシーンごとに決めます。`project/editor.json` の `resolution/width`・`resolution/height` は使われなくなったので消します。

解像度を書いていないシーンは、1920×1080 で描画します。1920×1080 以外の解像度にしていたときは、手順 8 の後に `npm run dev` で開いたエディタで、シーンごとに Renderer パネルの **Resolution** を設定し、シーンを保存します。設定した値は、シーンのファイルに `resolution/width`・`resolution/height` として保存されます。

### 7. .env.local と .gitignore を直す

`orengine/.env.local` に書いていた設定は、作品のリポジトリのルートの `.env.local` に移します。OREngine の中の `.env.local` は読まれません。

`.gitignore` に次の行を足します。すでにある行は足しません。

```text
node_modules
dist
.orengine/
.env.local
editor.local.json
tmp
stats.html
```

### 8. 依存パッケージをインストールする

作品のリポジトリのルートで `npm install` を実行します。`.orengine/tsconfig.json` が作成されます。

```bash
npm install
```

`npm run dev` でエディタが開くことと、`npm run build` が通ることを確かめてから、変更をコミットします。
