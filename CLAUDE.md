# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

React だけに依存するエディタ向けの UI 部品とデザイントークンのライブラリ。OREngine のエディタから切り出した（履歴は OREngine の `packages/uipower` から `git subtree split` で引き継いでいる）。

OREngine の `packages/uipower` には同じコードがまだ残っていて、OREngine はこのリポジトリを読んでいない。OREngine をこちらへ切り替える方法（git 依存・サブモジュールなど）は未定。切り替えるまでは、片方だけを直すと2つのコピーがずれる。

## 必ず守ること（IMPORTANT）

このファイルの他の項目は設計・実装の指針だが、以下はユーザーの明示的な指示がない限り例外なく守る。

- `git commit`・`git push` を実行しない
- `npm run storybook:dev`・`npm run demo:dev` を起動しない
- 利用側のプロジェクトを特定できる情報（プロジェクト名・会社名・業種や題材・その画面や仕様の言葉）を書かない。対象はコード・コメント・stories とデモの見本データ・テスト・README・コミットメッセージ・ブランチ名・issue・PR。部品の理由や使いどころはエディタ一般の言葉で書く
- `src` の本体（stories を除く）は `react` / `react-dom` 以外に依存しない。利用側に余計な依存を持ち込まないため（`eslint.config.mjs` の `no-restricted-imports` で止める）
- `src` の本体ではパスエイリアスを使わず相対パスで import する。利用側は `src` を直接読むので、このリポジトリのエイリアスは利用側で解決できない

## 開発ワークフロー

### コード変更後の確認
- コード変更後は `npm run typecheck`（tsc と全 scss のコンパイル検証）で型チェックし、`npm run lint` で ESLint の自動修正をかける
- 作業の仕上げは `npm run check`（lint:check + typecheck + test）で一括確認する。あわせて `npm run build` を通す（エイリアスや sass の loadPaths 無しでビルドが通るかの検証を兼ねる）
- 見た目に影響する変更をしたら `npm run vrt` で確認し、意図した変更なら `npm run vrt:update` で基準画像を更新する

### テスト
- `lib/` の純粋関数は Vitest で単体テストする（`tests/unit/`、`npm run test`）。DOM やポインタ操作に依存する処理は対象外
- 見た目の確認は Storybook の VRT（スクリーンショット比較）で行う

### ライブラリ利用時のドキュメント参照
新しいライブラリを追加する場合は、context7 MCPサーバーでドキュメントを調査してから実装する。

## 開発コマンド

```bash
npm run build            # ライブラリビルド（dist/uipower.js・uipower.css）
npm run storybook:dev    # Storybook 開発サーバー（port 6016）
npm run storybook:build  # Storybook の静的ビルド（storybook-static）
npm run demo:dev         # デモページの開発サーバー
npm run demo:build       # デモページのビルド（site/）
npm run pages:build      # GitHub Pages に置く一式（site/ にデモ、site/storybook に Storybook）
npm run vrt              # Storybook をビルドして VRT を実行（port 6017）
npm run vrt:update       # VRT の基準画像を更新
npm run lint             # ESLint（--fix で自動修正）
npm run lint:check       # ESLint チェックのみ
npm run typecheck        # tsc + 全 scss のコンパイル検証
npm run test             # Vitest（tests/unit の単体テスト）
npm run check            # lint:check + typecheck + test
```

## GitHub 運用（issue・ブランチ・PR）

適用状態: 未適用

`docs/github-setup.md` の手順を済ませたら、上の行を「適用中」に書き換える。「未適用」の間はこの節のルールを使わず、main で作業してよい。

main・リリースブランチの保護は GitHub 側では設定していない（private リポジトリは GitHub Free だと ruleset・branch protection が使えないため）。以下のルールで運用する。

### issue 運用
- TODO は GitHub issue で管理する。テンプレートは `.github/ISSUE_TEMPLATE/`
- issue は2種類あり、どちらも最終的に「そのまま着手できる粒度」へ収束させる
  - タスク（`task.md`）: 修正・変更の内容が決まっているもの。起票した時点で着手できる
  - 提案（`proposal.md`）: 「こうしたい」から始まるもの。`needs-design` ラベル付きで起票し、issue 上の議論で本文の「仕様」節を埋める
- `needs-design` が付いている間は実装に着手しない。ラベルが外れている＝着手可
- 実装は issue に対応するブランチを切って行い、PR 本文に `Refs #<issue番号>` を書く
- PR のマージ先はリリースブランチなので、`Closes #N` を書いても自動クローズされない。PR がマージされたら issue を手動でクローズする

### ブランチ運用
- `main` からリリースブランチ `release/vX.Y.Z` を切る
- `main`・リリースブランチへ直接コミットしない（ユーザーが明示的に指示した場合を除く）。作業はリリースブランチから対応ブランチを切って行う。名前は内容に合わせて `feature/xxx`・`fix/xxx`・`improve/xxx`・`chore/xxx` にする
- 作業開始時に、現在のブランチが作業内容と食い違っている場合（リリースブランチ上にいる場合も含む）は、最新のリリースブランチから新しく対応ブランチを切ってから作業する
- 対応ブランチは PR 経由でリリースブランチへマージする
- マージ後、リモートの head ブランチは GitHub の設定で自動削除される。ローカルのブランチは `git fetch --prune` してから `git branch -d <branch>` で消す
- 緊急修正のみ `hotfix/xxx` を `main` から切り、PR 経由で `main` へ直接マージする
- リリースは、リリースブランチを PR 経由で `main` へマージして行う。マージ後に GitHub のリリース（タグ `vX.Y.Z`）を作成する
- リリース前に `package.json` の `version` をリリース番号に合わせる（`npm version X.Y.Z --no-git-tag-version` で `package-lock.json` ごと更新し、PR 経由でリリースブランチへ入れる）
- PR のマージはすべて merge commit で行う（squash・rebase はリポジトリ設定で無効にする）
- バージョン番号はセマンティックバージョニングに従う。番号を提案するときは変更内容から major / minor / patch を判断する

### PR の書き方
- 本文は変更ファイル一覧の羅列ではなく、実装の中心になるコードを引用しながら説明する。「何を・なぜ・どう実現したか」を、その判断が表れているコード片で示す
- 公開 API（`src/index.ts` から出しているもの）を追加・変更した場合は、利用側から見た使い方のコードを載せる
- 引用するコードは PR の差分からそのまま抜く。本文用に書き直したり簡略化しすぎたりしない

### CI
- PR ごとに `.github/workflows/ci.yml` が `npm run check`・`npm run build`・`npm run storybook:build`・`npm run demo:build` を実行する
- 落ちてもマージは止まらない（private リポジトリは GitHub Free だと required status checks を設定できないため）。結果を PR 上で確認してからマージする
- VRT は CI に載せていない（基準画像は macOS のローカルで撮ったもので、Linux では一致しないため）
- main への push で `.github/workflows/pages.yml` がデモページと Storybook を GitHub Pages に置く。リポジトリが private の間はジョブごと飛ばす（GitHub Free の private リポジトリでは Pages が使えないため）

## プロジェクト構成

### ディレクトリ構造

```
src/
  index.ts            # 公開 API。外に出すものはすべてここから export する
  components/
    ui/               # feature に依存しない部品（Button, Block, InputSlider, ArrowIcon 等）
      {ComponentName}/
        index.tsx
        index.module.scss
        index.stories.tsx
  features/           # 状態を持つ機能（Provider + Context + hooks の組）
    {FeatureName}/
      index.tsx               # メインコンポーネント（<Popover /> 等）【公開】
      components/             # その feature の状態を使う部品【公開】
      hooks/                  # カスタム Hooks【公開】
      providers/              # Context Provider【公開】
      contexts/               # React Context 定義【内部】
      lib/                    # 純粋関数・型【内部】
  hooks/              # feature 横断で共有する Hooks（useAnchoredPosition, useMobileDevice, useTabDrag, useTabLongPress）
  lib/                # feature 横断で共有する非 React ロジック（pointerDrag, layoutTree, tabDropTarget）
  styles/             # トークン（CSS 変数 --or-*）・mixin・ページ全体へのスタイル
.storybook/           # Storybook の設定と decorators（stories からは @storybook-support/* で読む）
demo/                 # GitHub Pages に置くデモページ。部品は公開 API（src/index.ts）からだけ読む
tests/unit/           # lib/ の単体テスト（Vitest）
tests/vrt/            # VRT（Playwright）と基準画像
```

今ある feature は2つ。

- `Popover`: 浮き要素（メニューなど）の開閉。`PopoverProvider` の中で `usePopover` を使い、`<Popover />` に描く
- `InputWindow`: SP での数値・文字の入力窓。`InputNumber` / `InputText` / `Vector` はこれを使うので、この feature の `components/` に置いている

### レイヤー依存ルール

依存方向は以下の一方向のみ:

```
index.ts → features → components/ui → hooks / lib
```

- feature の公開 API は `index.tsx`・`components/`・`hooks/`・`providers/` のみ。`contexts/`・`lib/` は内部実装であり、feature 外から import しない。`index.ts` からも export しない（利用側は Provider と hooks を通して使う）
- `components/ui/` から `features/` を import しない。feature の状態を使う部品は、その feature の `components/` に置く
- 兄弟 feature 間の直接 import はしない
- stories と `.storybook/` は feature の公開 API・ui・hooks・lib と `.storybook/` を import してよい

上記は `eslint-plugin-boundaries` で機械的にチェックしている（`eslint.config.mjs`）。新しいレイヤー・ディレクトリを追加する場合は `boundaries/elements` の定義も更新する。

### 部品の置き場所の判断基準

1. 特定 feature の状態（Context）を使う → `features/{FeatureName}/components/`
2. 状態を共有する仕組み（Provider と Context）そのものを持つ → `features/{FeatureName}/` を新しく作る
3. どちらでもない → `components/ui/`

## コーディング規約

### 書式
- OREngine と同じ書式（タブインデント・`( a, b )` のように括弧の内側に空白・import の並び順）。`eslint.config.mjs` の mdcs と `import/order` で揃える。OREngine の `packages/uipower` と diff で比べやすくするため、OREngine から切り替わるまではこの書式を変えない

### 可読性の原則
コードは書く回数より読まれる回数の方がはるかに多い。文字数・行数の短さは評価しない。上から順に読めば処理が追える平易な書き方を選ぶ。これは好みの問題ではなく、生成コードを人がレビューできる状態に保つための要件。

OREngine から持ってきたコードには三項演算子・メソッドチェーンが残っている。新しく書くコードと、手を入れた箇所に以下を適用する。

- 三項演算子（`a ? b : c`）は使わない。`if`/`else` か早期 `return` で書く。JSX 内の分岐も、`return` の前に `if` で分けるか、表示内容を変数に入れてから JSX に渡す
- メソッドチェーンは使わない。`.map().filter()` のように配列メソッドを連結しない。配列操作は1ステップごとに意味のある名前の変数に受け、処理が2行以上になるなら `for...of` で書く。`reduce` は使わない
- 論理演算子で文を実行する書き方（`cond && doSomething()`）はしない。`if` で書く。デフォルト値の `??` は可
- 1行に1つの処理。中間結果には意味のある名前をつけて変数に受ける
- ネストは早期 `return`（ガード節）で浅くする

### 共通化の判断基準
- 共通化を検討するのは、同じものが3つ程度出てきてから。判断の軸は数ではなく「本当に同じものか」「共通化した方が読みやすいか」
- 共通化するとコードが読みにくくなるなら、コード量が増えても重複のままにする
- 共通化した関数・コンポーネントの中で呼び出し元ごとの分岐（フラグ引数・boolean props）が必要になったら、それは共通化すべきでない別物である
- 先回りの汎用化はしない。今の用途に必要な形だけを実装する

### Hooks の設計原則
- Hooks は状態管理と React のライフサイクルのみを担当する。ロジックは純粋関数として `lib/` に置く

### ファイル命名規則
- **コンポーネント**: `ComponentName/index.tsx` + `index.module.scss` + `index.stories.tsx`
- **Hooks**: `useXxx.ts`（例: `usePopover.ts`）
- **Provider / Context**: `XxxProvider.tsx` / `XxxContext.tsx`
- **Lib**: `camelCase.ts`（例: `pointerDrag.ts`）
- **feature ディレクトリ**: PascalCase（例: `Popover/`）。その他のディレクトリは camelCase（`hooks/`, `contexts/`）
- 不要な index.ts（バレルファイル）は作らない。公開 API の集約は `src/index.ts` だけで行う

### スタイリング
- コンポーネントのスタイルは `*.module.scss`
- 色・文字サイズ・余白・角丸・寸法・重なり順は `src/styles/_globals.scss` の CSS 変数 `--or-*` で決め、各部品は `var(--or-*)` で参照する
- 共有の partial は相対パスで `@use '../../styles' as *;` のように読む。利用側は `src` を直接ビルドするので、sass の loadPaths に頼ると利用側の設定が要るため
- `src/styles/style.scss` はページ全体へのスタイル（リセット・`html` / `body` など）も当てる。部品のスタイルからページ全体へ影響するものを足すときは README の「ページ全体へのスタイル」も更新する

#### 色のトークン
色は部品の用途ではなく、「何に塗るか」×「どれだけ目立たせるか」の2軸で決める。新しい部品でも、用途から既存の段を選べるようにするため。前景（明るいほど目立つ）と面（手前ほど目立つ）では目立たせる向きが逆なので、1本の物差しにはまとめない。

| 何に塗るか | 段（目立つ順） |
|---|---|
| 前景（文字・アイコン・つまみなど地の上に乗るもの） | `fg-strong` / `fg-default` / `fg-subtle` / `fg-disabled` |
| 面（奥行き、手前から奥へ） | `surface-raised` / `surface-panel` / `surface-sunken`、浮いて出る面は `surface-overlay` |
| 反応（操作に応じて変わる面） | `hover` / `selected` / `focus` |

色が必要になったら、次の順に判断する。

1. まず既存の段から選ぶ。何に塗るかで行を決め、目立たせ方で段を決める。各段の使いどころは `_globals.scss` の注釈にある
2. 半透明や中間色は新しい値を書かず、既存の不透明トークンから `color-mix()` で作る（例: `--or-bg-float`）。色の出どころを1つに保つため
3. 既存の段では足りないときだけ段を足す。名前は軸の語（`fg-*` / `surface-*` など）で付け、部品名・用途名（`--or-tab-bg` など）は使わない。どの部品のどこに使うかを1行の注釈で書く。注釈が無いと、段の使い分けがあいまいになる（整理前の `text-muted` と `text-dim` がそうだった）
4. 役割が違えば、値が同じでも名前を分けてよい（`surface-overlay` と `surface-sunken`）。逆に、役割が同じなのに値だけ変えたい色は、新しい段を足さず既存の段の値を見直す
5. 強調度では表せない意味を持つ色（キーの状態 `state-*`・`key-*`、軸 `axis-*`、強調 `accent`・`accent-danger`、作業の状態 `status-*`）だけは用途の名前で置く。この枠に足すのは「その色であること自体に意味がある」ものに限る

- 部品の scss に色の値（`#xxx`・`rgb()`）を直接書かない
- 段を足したり変えたりしたら、README の「トークン」の表も直す

### SVG・アイコン
- SVG マークアップはアイコンコンポーネントの中にだけ置く。命名は `{Name}Icon`、ファイルは `components/ui/{Name}Icon/index.tsx`
- 単色アイコンは `fill`/`stroke` を `currentColor` にし、色は使う側の CSS で制御する。サイズは `size` prop で受ける

### コメントの書き方
- 何をしているかはコード自体で伝える。コメントは **なぜ** そうしているか（背景・制約・その選択の理由）に使う
- 関数・コンポーネントの先頭に、それが何をするものかを一行で書く
- 実装差分・変更履歴のコメント（`// 〜を追加`, `// 旧実装を削除`）は書かない
