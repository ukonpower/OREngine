# CI / GitHub Pages

- `workflows/deploy-pages.yml`: main への push でのみ、エディタデモ・Storybook・ドキュメントサイトを gh-pages ブランチのルートへデプロイ（ルート = エディタデモ、`/storybook/`、`/docs/`）。release/* への push ではデプロイしない
- `workflows/pr-preview.yml`: main 向けの PR（主に release/* → main）ごとに `/pr-preview/pr-N/` へプレビュー（本番と同じ配置で、エディタデモ・`/storybook/`・`/docs/`）をデプロイし、リンクを PR にコメントする。release/* 向けの PR ではデプロイしない
- サブパス配信は `BASE_PATH` 環境変数で行う
- ドキュメントサイトの「エディタのデモで開く」は、ビルドではドキュメントの1つ上の階層（同じデプロイのエディタデモ）を開く（`docs/.vitepress/config.ts`）。本番・プレビューともこの配置を崩さない
