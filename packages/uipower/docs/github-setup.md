# GitHub 運用のセットアップ

CLAUDE.md「GitHub 運用」のルール（issue・リリースブランチ・PR）を使い始めるときの手順。リポジトリ（`ukonpower/uipower`・private）は作成済みで、main は push 済み。

main・リリースブランチの保護（直接コミット禁止）は GitHub 側では設定しない。private リポジトリは GitHub Free だと ruleset・branch protection が使えないため、CLAUDE.md のルールで運用する。

## 手順

リポジトリのルートで実行する。

1. マージ方式を merge commit だけにし、マージ済みのブランチを自動で消す

   ```bash
   gh repo edit --enable-merge-commit --enable-squash-merge=false --enable-rebase-merge=false --delete-branch-on-merge
   ```

   リリースブランチを main へ squash すると、main 側にリリースブランチのコミットが祖先として残らず、次のリリースブランチとの間で履歴がずれて衝突しやすくなる。そのため merge commit に揃える。

2. 提案 issue に付けるラベル `needs-design` を作る（`enhancement` は GitHub の既定ラベルにある）

   ```bash
   gh label create needs-design --description "仕様が決まるまで着手しない" --color d93f0b
   ```

3. CLAUDE.md の `適用状態: 未適用` を `適用状態: 適用中` に書き換えて main にコミットする

4. 最初のリリースブランチを切って push する（番号は `package.json` の `version` に合わせる）

   ```bash
   git switch -c release/v0.1.0 main
   git push -u origin release/v0.1.0
   ```

## GitHub Pages（リポジトリを public にしたあと）

`.github/workflows/pages.yml` は private の間は何もしない。public にしたら、Pages の公開元を GitHub Actions にしてから main に push する（または Actions から pages を手動実行する）。

```bash
gh repo edit --visibility public --accept-visibility-change-consequences
gh api -X POST repos/ukonpower/uipower/pages -f build_type=workflow
```

公開先は `https://ukonpower.github.io/uipower/`（デモ）と `https://ukonpower.github.io/uipower/storybook/`。
