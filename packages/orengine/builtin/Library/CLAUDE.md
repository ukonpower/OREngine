# ライブラリ（コンポーネントが名前で引く部品）

- `Engine.resources.addLibraryItem( kind, name, item )` / `getLibraryItem<T>( kind, name )` / `getLibraryItemNames( kind )`。中身の型は使うコンポーネントが決める
- builtin は `packages/orengine/builtin/Library/<種類>/<名前>/index.ts`、プロジェクトは `<project>/Resources/Library/<種類>/<名前>/index.ts` に `export default` で置くと、ディレクトリ名で登録される（同じ種類・名前はプロジェクトが上書き）
- player ビルドは、シーンで使われているものだけを焼き込む。コンポーネントの `index.ts` と同じディレクトリに `player.ts` を置き、`collectLibraryRefs( props ) → { kind, name }[]` を export すると、`PlayerRegistry` がシーンに置かれたそのコンポーネントの props ごとに呼ぶ。`player.ts` は Node（tsx）から直接読まれるので、ブラウザ向けのモジュールを import しない
