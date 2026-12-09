# アップデート

OREngine のバージョンは、作品のリポジトリの submodule が指すコミットで決まります。新しいバージョンに上げるときは、submodule を更新し、OREngine の依存パッケージをインストールし直します。

::: warning 注意
OREngine は、古い書き方を動かし続けるための互換のコードを残しません。バージョンを上げると、コンポーネントのコードやシーンのファイルを書き換える必要があることがあります。
:::

## 1. リリースノートを読む

上げる前に、[GitHub Releases ↗](https://github.com/ukonpower/OREngine/releases) で、今のバージョンから上げる先のバージョンまでのリリースノートを読みます。リリースノートの「破壊的変更」の節に、書き換えが必要な変更が書かれています。

今の submodule のバージョンは、次のコマンドで確かめられます。

```bash
git -C orengine describe --tags
```

タグの付いたコミットなら `v0.0.4` のように表示されます。タグより後のコミットなら、`v0.0.4-49-gbf5103f2` のように、最後のタグからのコミット数とコミットの ID が続きます。

## 2. submodule を更新する

リリースのタグを指定して上げる場合は、次のコマンドを実行します。`v0.0.4` は、上げる先のバージョンに置き換えます。

```bash
git -C orengine fetch --tags
git -C orengine checkout v0.0.4
```

main ブランチの最新のコミットに上げる場合は、次のコマンドを実行します。OREngine の main ブランチには、リリースと緊急の修正だけがマージされます。

```bash
git submodule update --remote orengine
```

## 3. 依存パッケージをインストールする

OREngine の依存パッケージをインストールし直します。

```bash
(cd orengine && npm install)
```

`npm run dev` でエディタを開いてシーンが表示されることと、`npm run player:build` が通ることを確かめます。

## 4. submodule の更新をコミットする

作品のリポジトリで、submodule が指すコミットの変更をコミットします。

```bash
git add orengine
git commit -m "OREngine を v0.0.4 に更新"
```
