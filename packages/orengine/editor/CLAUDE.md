# editor（packages/orengine/editor）

## editor の React 層構造（components / features）
`packages/orengine/editor` の React 層は vibecoding-template-next の feature 設計に合わせる。

```
editor/
├── components/
│   └── pages/    # 画面コンポーネント（features を組み立てる組成層。EditorPage 等）
├── features/     # 機能単位（PascalCase・再帰構造）。トップレベルは OREditor（エディタ本体）と OREngine（エンジン供給）のみ
│   └── {FeatureName}/
│       ├── index.tsx + index.module.scss  # メインコンポーネント（主要UIがある場合のみ）【公開】
│       ├── components/   # 機能専用サブコンポーネント（ComponentName/index.tsx）【公開】
│       ├── hooks/        # カスタムHooks（useXxx.ts 直置き）【公開】
│       ├── providers/    # Context Provider 実装（XxxProvider.tsx 直置き）【公開】
│       ├── contexts/     # React Context 定義（XxxContext.tsx 直置き）【内部】
│       ├── lib/          # 非Reactロジック（レンダラー・純ロジック・型定義）【内部】
│       └── features/     # 子feature（再帰構造。親の内部実装）【内部】
├── hooks/        # feature 横断で共有する Hooks（useLayout）
├── contexts/     # feature 横断で共有する Context 定義
├── styles/       # エディタ固有のデザイントークン（tokens.scss。ページと Storybook の入口で読む）
└── lib/          # エディタ中核の非React層（Editor クラス・gizmo・入力等。dir+index.ts 形式）
```

汎用UIコンポーネント（Button / Panel / Input 等）とデザイントークン・共有Sass partial は `uipower` パッケージにあり、editor からは `import { Panel } from 'uipower'` で参照する（相対パスで `packages/uipower` を指さない）。

- uipower に置くのは意味が汎用のトークン・アイコンだけ。キーフレーム・タイムライン・ビューポートのようにエディタの機能に固有のトークンは `styles/tokens.scss`、エディタ固有のアイコンはその意味を持つ feature の `components/`（例: `Hierarchy/components/MeshIcon`。ほかの feature からは公開の `components/` として import する: `KeyFrame/components/KeyframeIcon` を Timeline が使う）に置く

- 【公開】= feature 外から import してよい、【内部】= feature 内からのみ。依存方向のルールは eslint-plugin-boundaries（`eslint.config.mjs` の editor ブロック）で機械強制されるので、違反は lint エラーで分かる
- ある feature の中でしか使わない機能は、その feature の `features/` に子 feature として置く（例: `OREditor/features/Screen/features/CameraPad`）。複数 feature での共有が必要になった Hooks・Context は editor 直下の `hooks/`・`contexts/` へ昇格する
- feature の主要UIは `{FeatureName}/index.tsx` に置く。`features/Timeline/components/Timeline/` のように feature 名を二重に掘らない
- Context は「定義を `contexts/`、Provider 実装を `providers/`」に分離する。Context 値の生成ロジックは `hooks/useXxxContext.ts` に置く
- 外部への公開面は `packages/orengine/react.tsx` に個別 export で集約する（`features/index.ts` のような中継バレルは作らない）
- scss から共有 partial を参照するときは相対パスではなく `@use 'styles' as *` を使う（uipower の `styles/` が解決先。vite の sass `loadPaths` と `npm run typecheck` の `--load-path` で解決するので、両者は一致させること）

## 未保存の確認
- 判定は `Editor.unsaved`: コマンド履歴の変化（undo / redo も含む）で true、`editor.save()` とシーンの読み込み（`engine` の `loaded`）で false。`save()` は書き出した時点で外す（書き込みの完了は待たない）。シーン CLI の `scene-open` の可否（`AgentCommandContext.unsaved`）も同じ値を読む
- リロード・タブを閉じる・別 URL への遷移: `installUnsavedGuard`（`lib/UnsavedGuard`）が `beforeunload` でブラウザの確認を出す。`OREditorProvider` が `onSave` を渡されたページ（`EditorPage`）でだけ付ける（`EditorPageStatic` は保存先が無いので出さない）。`?agent-headless` のページでは付けない
  - vite の `full-reload`（`ProjectWatchReload` の外部編集の検知・AgentBridge の保存元以外へのリロード・コードの変更）も `location.reload()` なので、未保存なら同じ確認が出る。そこで「このページにとどまる」を選ぶとタブはファイルより古い内容のままになり、保存すると外からの変更を上書きする
- Scenes ウィンドウでの切り替え・新規作成: 未保存ならフッターに `Discard unsaved changes …?` を出し、Discard で開く（新規作成は確認の後で作る）。開いているシーンの削除は確認しない（シーンごと消す操作なので）
- シーンの切り替えは `engine.load()` の差し替えで、未保存の変更は捨てられる。エディタは editor.local.json の `scene` キー（最後に開いたシーン）か一覧の先頭を開く
