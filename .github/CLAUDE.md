# CI / GitHub Pages

- `workflows/deploy-pages.yml`: main への push でのみ、エディタデモ・Storybook・ドキュメントサイトを gh-pages ブランチのルートへデプロイ（ルート = エディタデモ、`/storybook/`、`/docs/`）。release/* への push ではデプロイしない
- `workflows/pr-preview.yml`: main 向けの PR（主に release/* → main）ごとに `/pr-preview/pr-N/` へプレビューをデプロイし、リンクを PR にコメントする。release/* 向けの PR ではデプロイしない
- サブパス配信は `BASE_PATH` 環境変数で行う
