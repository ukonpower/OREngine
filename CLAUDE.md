# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクトの目的と制約（64kb intro）
- OREngine の主目的は **64kb intro 制作**。最終成果物は player ビルド（`npm run player:build` → `dist/player/out.html`）で、その **packed サイズ** がいちばんの指標
- エディタ（React UI / server）は制作の道具。player ビルドに editor / server の関心事を持ち込まない（eslint-plugin-boundaries で機械的に防いでいる）
- core / builtin に機能を足すときは、64k のランタイムに要るものかを考える。エディタ都合の機能は editor 側に置く
- ランタイム（player に入るコード）には外部依存を足さない
- サイズへの影響は `npm run player:build` の packed（out.html）で測って判断する。minify 前のコード量や gzip 前のバンドルは、自己解凍後の大きさと食い違うので判断に使わない
- tree-shaking を壊す書き方を避ける: `import * as NS` したメンバーを `extends` しない（extends 対象は named import）、`export namespace` を使わない（個別の `export function`）

## リポジトリ構成

### パッケージとパスエイリアス
依存は下から上への一方向。
- `basepower`（`packages/basepower`）: EventEmitter・ID・共有型など。他パッケージに依存しない
- `mathpower`（`packages/mathpower`）: 数学。basepower のみに依存
- `glpower`（`packages/glpower`）: 素の WebGL ラッパー。basepower / mathpower のみに依存
- `uipower`（`packages/uipower`）: エディタ UI プリミティブとデザイントークン。react 以外に依存しない（エンジン・editor への依存は禁止）。uipower リポジトリを git subtree（`--squash`）で取り込んだもので、ソースは `packages/uipower/src`。OREngine の typecheck・lint・Storybook の対象から外しており、uipower 自身の検証（ビルド・stories・VRT）は uipower リポジトリで行う。使い方は `packages/uipower/README.md`
- `maxpower`（`packages/maxpower/webgl`）: エンジン本体（core + WebGL バックエンド）。`packages/maxpower` は `core` / `webgl` / `webgpu` / `headless` の4分割。`maxpower/webgpu` は WebGPU バックエンド
- `@or-renderer`: 選択中レンダラーのバックエンド。vite がビルド時に `maxpower/webgl` か `webgpu` へ固定する（player への WebGPU コード混入を防ぐ）。tsconfig 上は webgl 固定
- `orengine`（`packages/orengine/index.ts`）: **ランタイム専用エントリ**。エディタ関心事を含まない
- `orengine/editor`（`packages/orengine/editor/lib/index.ts`）: エディタ中核ロジック / `orengine/react`（`packages/orengine/react.tsx`）: React エントリ
- `orengine/core` / `orengine/player`: `packages/orengine/core` / `player`
- `orengine/server`（`host/server/factory.ts`）/ `orengine/host`（`host/index.ts`）/ `orengine/configs`（`host/vite/configs.ts`）
- `orengine/*` → `packages/orengine/*`

### 開発エントリ（host/）
- `host/index.ts` / `host/runner.ts` が `runDev` / `runBuildPlayer` / `runBuildStatic` を提供し、`host/app/` に全プロジェクト共通の html / src / `Resources/registry.ts` がある。bin の `orengine`（`scripts/cli`）の `dev` / `build`（`--editor` でエディタ込み）がこれでプロジェクトを動かす。`--project <dir>` を省くと実行した場所の `./project` を開き、`orengine.json` が無ければ `orengine init` を案内して止める。OREngine の中の `npm run dev` / `player:build` / `editor:build` も、`ORENGINE_PROJECT` を `--project` に渡してこの bin を呼ぶ。外部リポも `orengine/host`（`exports."./host"`）を import して使える
- 作品のリポジトリの雛形は `orengine init`、型チェック用の `.orengine/tsconfig.json` は `orengine sync`（`prepare` と `dev` / `build` の起動時に走る。OREngine の中では書かない）が作る。パスエイリアスは `host/PathAliases` の表1つから vite の alias と tsconfig の `paths` の両方を作る（OREngine 自身の `tsconfig.json` の `paths` は手で合わせる）
- `runDev` は express（ファイル I/O だけ）と vite を同じプロセスで立てる。**シーンを編集する実装は `EditorAPI`（`packages/orengine/editor/lib/EditorAPI`）だけ**で、GUI もシーン CLI もここを通る。`scenes/<name>.json` の直接編集は vite のプロジェクト watch（`host/vite/plugins/ProjectWatchReload`。シーンファイルの増減も）が検知してブラウザをリロードする。コンポーネントや `.tex` はファイルを直接編集する
- editor.json / editor.local.json の分け方は `host/server/CLAUDE.md`

### プロジェクトディレクトリ（demo-webgl・demo-webgpu / 外部プロジェクト共通）
- 中身は `orengine.json` / `Resources/` / `scenes/` / `editor.json`（と gitignore の `editor.local.json`）/ `public/` / `editor/` だけ。ボイラープレートは `host/app/` にある
- `orengine.json`（必須。プロジェクトの目印でもあり、CLI の `isProjectDir` はこの有無で判定する）はプロジェクトで1つに決まる出力の値: `title`（player の `document.title`）/ `backend`（`webgl` | `webgpu`）。読み込みと検証は `host/ProjectConfig`。無い・不正なら dev / build の起動時にエラーで止める。API・CLI の識別子（`/api/projects/<name>`・`--project`・dev サーバーの登録簿）はディレクトリ名のままで、`title` は使わない
- 置き場所の判定は「変えると `out.html` が変わるか」。変わる値のうちシーンごとに違ってよいもの（解像度・`rendererType`・`renderer`・`timeline`）はシーンのファイル、`Resources/` や dev サーバーの起動に縛られてプロジェクトで1つに決まるもの（描画方式・タイトル）は `orengine.json`。`editor.json` はエディタの初期の配置だけ
- 参照は Vite の alias: `@or-scene`（`scenes/<scene>.json`。`scene` は `OrengineConfigOptions.scene` / `HostRunOptions.scene`、省略時 `main`）/ `@or-editor`（`editor.json`）/ `@or-resources/*` / `@or-project-editor/*`
- OREngine の中では `ORENGINE_PROJECT=<name>` で切り替える（既定は demo-webgl。npm scripts のシェルが展開して `--project` に渡すので、`.env.local` に書いても効かない）。どのプロジェクトを開くかの設定ファイルは置かない（個人の作業状態を tracked ファイルに持たせないため）。描画方式は「明示の上書き（`HostRunOptions.renderer` / `OrengineConfigOptions.renderer`・`ORENGINE_RENDERER=<webgl|webgpu|headless>`・CLI の `--renderer`）> `orengine.json` の `backend`」。上書きは headless で動かすとき・一時的に試すときのためのもの。dev 中に `backend` が書き換わったら、ターミナルに再起動を促すメッセージを出す（`host/vite/plugins/ProjectConfigWatch`。`@or-renderer` の alias は起動時に固定していて vite の restart では作り直されないため、自動では立て直さない）。個人の環境の `ORENGINE_*`（HTTPS 証明書の `ORENGINE_HTTPS_CERT` / `ORENGINE_HTTPS_KEY` など）は作品のリポジトリのルートの `.env.local`（gitignore。`orengine dev` / `build` が起動時に読む）に書く
- 作品のリポジトリのルートは `orengine` を実行した場所（cwd。`host/WorkDir`）で、OREngine を直接開いているときは OREngine のルート。dev・シーン CLI の作業ファイル（dev サーバーの登録簿とログ `.orengine/dev-servers/`、vite の依存の事前バンドル `node_modules/.vite` / `.vite-cli`）もここに書く。OREngine の置き場所から決めると、npm 版では node_modules の中になって入れ直しで消え、別の作品とも混ざるため。エンジン自身のファイル（`host/app`・`packages`・`tools`）は OREngine の場所から引く

### シーン
- 1プロジェクトは `scenes/<name>.json` を複数持てる。各ファイルは自己完結（`name` / `rendererType` / `scene` / `renderer` / `resolution/*` / `timeline/*`）で、共有するのは `Resources/` だけ。シーンは Blender の Scene と同じく「1つの出力の単位」で、出力の解像度（`Engine` の `resolution/width` / `resolution/height`。既定 1920x1080。値が入ると `setSize` する）もシーンが持つ。エディタ・player・shot はこの解像度で描く。シーン名 = ファイル名（英数字・`-`・`_`。サーバーとエディタの両方で同じ制限）
- player / static ビルドは `ORENGINE_SCENE=<name>`（省略時 `main`）の1シーンだけを焼き込む。ランタイムにシーンの概念は無く、実行時に別シーンを読むなら利用側が JSON を用意して `engine.load()` を呼ぶ
- 未保存の判定と確認ダイアログ（シーンの切り替え・リロード時）は `packages/orengine/editor/CLAUDE.md`

### コンポーネントとライブラリ
- `<project>/Resources/Components/<グループ>/<名前>/index.ts`（builtin は `packages/orengine/builtin/Components/...`）に `export class Xxx extends MXP.Component` を置くと自動で登録される（`import.meta.glob`。登録名はクラス名。`_` で始まるディレクトリは対象外）
- コンポーネントが種類と名前で引く部品（Cloner の並べ方・楽器など）は `Library/<種類>/<名前>/index.ts` に `export default` で置く。player に入る仕組みは `packages/orengine/builtin/Library/CLAUDE.md`

### 機能ごとの仕様（触る前に読む）
| 触るもの | 読むもの |
|---|---|
| シーン CLI（`npx orengine <command>`）を使う・AgentBridge | `packages/orengine/editor/lib/AgentBridge/CLAUDE.md` |
| プロジェクトの `editor/`・フィールド UI・コンポーネントパネル | `packages/orengine/editor/features/OREditor/lib/CLAUDE.md` |
| 点の編集・複数選択・親の付け替え | `packages/orengine/editor/lib/CLAUDE.md` |
| キーフレーム（Animation・`curves`・KeyEditor・BLidge のカーブ） | `packages/orengine/editor/lib/KeyFrameField/CLAUDE.md` |
| Cloner | `packages/orengine/builtin/Components/Utility/Cloner/CLAUDE.md` |
| Music・楽器 / Music パネル・ピアノロール | `packages/orengine/builtin/Components/Utility/Music/CLAUDE.md` / `packages/orengine/editor/features/OREditor/features/Music/CLAUDE.md` |
| HDR（露出・トーンマップ・ブルーム） | `packages/maxpower/webgl/Renderer/PipelinePostProcess/CLAUDE.md` |
| 軽量レンダラー（`rendererType: "lite"`） | `packages/maxpower/webgl/LiteRenderer/CLAUDE.md` |
| editor の React 層（components / features）・未保存の確認 | `packages/orengine/editor/CLAUDE.md` |
| WGSL のファイル・include・HMR | `packages/maxpower/webgpu/CLAUDE.md` |
| プロファイラー（Profiler パネル・`profile`・`GLTimer` / `GPUTimer`） | `packages/orengine/editor/lib/Profiler/CLAUDE.md` |
| scene-shots / render-correctness | `tests/scene-shots/CLAUDE.md` / `tests/render-correctness/CLAUDE.md` |
| CI・GitHub Pages | `.github/CLAUDE.md` |
| 利用者向けドキュメントサイト（`docs/`。VitePress） | `docs/CLAUDE.md` |

## 開発ワークフロー

### ルール
- `git commit` / `git push` は頼まれたときだけ行う
- `npm run dev` は本人が立てて使うもの。自分では起動せず、立っているものも止めない。シーン CLI（3400 番台）・scene-shots（3300 番台）・render-correctness が自分用に立てて閉じる dev サーバーはこれに当たらない
- 公開リポジトリなので、issue・PR（本文・タイトル・コメント）に OREngine 以外のプロジェクトの内容（名前・パス・コード・作品の中身・作業状況）を書かない。外で見つけた問題は OREngine の中で説明・再現できる形に書き直して起票する
- コミットメッセージは日本語
- 完了の基準: `npm run typecheck` と `npm run lint` が通っている（lint の自動修正は `npm run lint -- --fix`）
- エンジン（`packages/maxpower` / `glpower` / `mathpower`、`packages/orengine` の core / builtin、GLSL / WGSL とそのビルド）を変えたときの完了の基準: 影響のあるシーンを `npm run scene-shots` で撮り、変化が意図どおりと確かめている。描画の崩れは型チェックでもテストでも捕まらないため。指示を待たずに撮る。撮るシーンの選び方・見比べ方・報告に書くことは `tests/scene-shots/CLAUDE.md`

### issue 運用
- TODO は GitHub issue（テンプレは `.github/ISSUE_TEMPLATE/`）。**タスク**（`task.md`）は起票した時点で着手できる。**提案**（`proposal.md`）は `needs-design` 付きで起票し、議論で「仕様」節を埋める。`needs-design` が付いている間は実装しない
- 複数 PR に分かれる提案は、仕様が固まってから子 issue を切って親から参照する
- PR 本文に `Refs #<issue番号>` を書く。マージ先がリリースブランチで自動クローズされないので、マージされたら issue を手でクローズする

### ブランチ運用
- `main` からリリースブランチ `release/vX.Y.Z` を切り（切るのは本人）、作業はそこから対応ブランチ（`feature/xxx` 等）を切って PR でマージする。`main` / リリースブランチへの直接コミットはしない（branch protection もある）
- 今のブランチが作業内容と合わない（リリースブランチ上にいる場合も含む）ときは、最新のリリースブランチから対応ブランチを切ってから作業する
- 緊急修正だけは `hotfix/xxx` を `main` から切り、`main` へ PR でマージする
- マージは merge commit のみ。マージ後のローカルブランチは `git fetch --prune` してから `git branch -d` で消す（リモートは自動で消える。release/* も main へのマージで消えるが、リリース時点のコードはタグ `vX.Y.Z` で残る）
- リリースはリリースブランチを `main` へ PR でマージし、GitHub にリリースを作る。その前に `npm version X.Y.Z --no-git-tag-version` で version を合わせて PR で入れる。番号はセマンティックバージョニング（提案するときは変更内容から major / minor / patch を判断する）

### PR の書き方
- 変更ファイルの羅列ではなく、**実装の核になるコードを差分からそのまま引用して**「何を・なぜ・どう」を説明する（本文用に書き直すと説明と実装が食い違うため）
- 利用者が触る API（`orengine` のランタイム API、コンポーネントの拡張点、エディタから使う関数など）を足した・変えたときは、利用側の呼び出し例を載せる

### コマンド
```bash
npx orengine setup   # shader_minifier（CI と同じ 1.6.0）+ mono と Playwright の Chromium を入れる（macOS / Linux。置き場は host/ShaderMinifier）
npm run dev          # 開発サーバー（express + vite）。本人が使う
npm run wgpu         # WebGPU + demo-webgpu の開発サーバー
npm run player:build # player のビルドと自己解凍 html へのパック（dist/player/out.html）
npm run editor:build # エディタ込み HTML（GitHub Pages のデモ）
npm run storybook:dev # Storybook（port 6006）
npm run docs:dev     # ドキュメントサイト（VitePress。他のホストからも開ける）。/editor/ で作業中のコードのエディタのデモ（static）も配信し、ドキュメントのリンクはそこを開く
npm run docs:build   # ドキュメントサイトのビルド（docs/.vitepress/dist）
npm run vrt          # Storybook の VRT。見た目を変えたら実行し、意図した変更なら vrt:update で基準を更新
npm run scene-shots  # demo の全シーンを tests/scene-shots へ撮る（ローカル Mac 専用。SCENES=foo,bar で絞る）
npm run render-correctness # 描画の正しさのテスト（ローカル Mac 専用）
npm run lint
npm run typecheck    # 型チェック + 全 scss のコンパイル検証
```
- stories はコンポーネントと同居（`packages/orengine/editor/**/*.stories.tsx`）。Storybook の設定は `.storybook/`、VRT は `tests/vrt/`（Playwright）

## コーディング規約

### 実装方針
- 動く最小のコードを書く。将来を見越した抽象化・設定オプション・汎用化は、必要になってから書く
- 後方互換は考えない（旧 API のエイリアス・deprecated ラッパー・移行用の分岐を書かない）。要るときは本人が指示する
- 使われなくなったコード・フィールド・型は消す
- 同じ機能に二つの経路（REST とファイル直編集の併存など）を作らない

### 命名規則
- クラス / インターフェース / 型は PascalCase、メソッド / 関数 / 変数は camelCase
- protected フィールドは `_` プレフィックス（`_entity`）、private フィールドはサフィックス `_` かプレフィックスなし（`fields_`）
- **公開モジュール（非 React 層）は PascalCase ディレクトリ + `index.ts`**。1ファイルで収まるもの・interface だけのもの・関数だけのものも同じ。関数だけのモジュールのディレクトリ名は関数名ではなく名詞にする（`setupCameraPostProcess.ts` → `CameraPostProcess/index.ts`）
- カテゴリディレクトリ: 役割で分ける層は lowercase（`engine/` `editor/` `lib/` `components/` `features/` `hooks/` …）、同種のモジュールを集める層は PascalCase の複数形（`Components/` `Geometries/` `Resources/`）。兄弟が1つしかない中間層は作らない
- React コンポーネントは PascalCase の関数コンポーネントで `ComponentName/index.tsx` + `index.module.scss`（BEM 風ネスト）。hooks / contexts / providers / lib はディレクトリを掘らず直置き（`hooks/useOREditor.ts`）
- 名前空間 import: `import * as BSP from 'basepower'` / `MTP`（mathpower）/ `GLP`（glpower）/ `MXP`（maxpower）。extends する対象は named import で取る

### コメント
- 何をしているかはコードで伝え、コメントは「なぜ」の補足に使う
- 変更履歴を説明するコメント（`// 〜を追加` `// 旧実装を削除`）は書かない。差分は git で追える
- 関数の先頭に、何をする関数かを一行で書く
- 大きなファイルの区切りは次の形式（短いファイルには不要）

```ts
/*-------------------------------
	XXXXX
-------------------------------*/
```

## player ビルドで壊れやすいもの

### GLSL（shader_minifier）
シェーダーは `#include` を解決した完成形を shader_minifier で一括 minify する（`host/vite/plugins` の ShaderBuilder）。dev でも minify するのは、minifier による破壊を保存→リロードですぐ気づくため。
- モジュール / part を断片のまま minify する方式へ戻さない
- include は `#include <module:名前>` / `#include <part:名前>`。`webgl/ShaderParser` の `shaderModules/名前.module.glsl` / `shaderParts/名前.part.glsl` を置くだけで解決され、解決できない include はビルドエラーになる。module は1シェーダーに1回だけ入り、part は入れ子にできる
- minifier は、どの呼び出しでも同じ uniform を渡している関数の引数をその uniform の直接参照に置き換える。その関数より後ろで uniform を宣言しているとコンパイルに失敗するので、uniform を引数に渡して module の関数を呼ぶシェーダーは、宣言（`frag_h`）を module より前に include する（`lite_out` を入れるシェーダーはすべて該当）
- ソースに `//[` `//]`（minifier の verbatim マーカー）を書かない（区間内だけ改名されず宣言側と食い違う）
- uniform 構造体のフィールド名（CPU 側の `'directionalLight[0].direction'` 形式の参照）はローダーが抽出して保護している。この形式の参照を増やしたら minify 後の描画を確かめる
- minify 結果の構文検証は `glslangValidator`（`brew install glslang`）に最終結合形を食わせる。ダンプは `tmp/shader-minified/`

### プロパティ名の改名（terser）
- player の terser は `u[A-Z]…` / 大文字と `_` のみ / `__` 始まり以外のプロパティ名（protected の `_xxx` や引用符付きキーも）を改名する。WGSL は minify しないので、WGSL に出てくる識別子は自動で外している（`WgslLoader` → `configs.ts` の `playerTerser`）。uniform / varying / storage / texture の辞書キーを WGSL の名前として使えるのはこのため
- そのため、文字列で JS のオブジェクトを引く表（`obj[ 'deferred' ]` / `TYPES[ type ]`）は改名で壊れる。文字列で引く表は `Map` で持つ
- フィールド名 `a/b` の区切りごとの名前も改名から外している（`host/vite/sceneScan.ts`。Cloner の `params/<キー>` のようにキーからフィールド名を組み立てるため）
- player は dev で動いても壊れることがあるので、ランタイムを触ったら player ビルドを HTTP で配信して開いて確かめる
