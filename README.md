# OREngine

OREngine (オーアールエンジン) は 64KB Intro 制作のための 3D エンジンです。TypeScript で実装されており、WebGL / WebGPU のレンダラー、コンポーネントベースのシーン構築、キーフレームアニメーション、シェーダーで音を作る音楽（Music）、React 製エディタ、64KB 配布形式（自己解凍 HTML）へのビルドパイプラインを備えています。

![OREngine screen shot](./screenshot/OREngine.png)

### 描画の例

`npm run scene-shots` で撮っている、エンジンの仕組みごとのシーンです（WebGL）。

| PBR マテリアル | 複数のライト | SSR |
| --- | --- | --- |
| ![material-pbr](./tests/scene-shots/material-pbr-webgl.png) | ![light-multi](./tests/scene-shots/light-multi-webgl.png) | ![post-ssr](./tests/scene-shots/post-ssr-webgl.png) |
| **SSAO** | **Compute** | **軽量レンダラー** |
| ![post-ssao](./tests/scene-shots/post-ssao-webgl.png) | ![compute](./tests/scene-shots/compute-webgl.png) | ![renderer-lite](./tests/scene-shots/renderer-lite-webgl.png) |

## デモ

- エディタデモ: https://ukonpower.github.io/OREngine/
- Storybook (エディタ UI カタログ): https://ukonpower.github.io/OREngine/storybook/

## 自分のリポジトリで使う

OREngine は npm パッケージとしては公開しておらず、git submodule として組み込んで利用します。作品リポジトリ側にはプロジェクトデータ（シーン・コンポーネント）と起動スクリプトだけを置き、開発サーバー・エディタ・ビルドはすべて submodule 側の `orengine/host` が提供します。

### 1. セットアップ

Node.js 24 系で動作します。submodule を追加してセットアップスクリプトを実行するだけです。

```bash
git submodule add https://github.com/ukonpower/OREngine.git orengine
(cd orengine && npm install)
npx tsx orengine/scripts/init.ts
npm install
```

`init.ts` が利用側リポジトリに以下を生成します（既存のファイルは上書きしません）。

- `project/` — プロジェクトデータ（`orengine.json` / `scenes/<name>.json` / `editor.json` / `Resources/` / `public/`。エディタ拡張の `editor/` は必要になったら自分で作ります）。エディタの操作の状態（開いているシーン・選択・パネルの配置など）は `editor.local.json` に書かれるので、`.gitignore` に入れてください
- `tsconfig.json` — パスエイリアスを submodule に向けた TypeScript 設定
- `package.json` — `dev` / `player:build` / `editor:build` の scripts と、実行に必要な `tsx`（依存パッケージはすべて OREngine 側が持ちます）

### 2. 開発

```bash
npm run dev
```

エディタ付き開発サーバーが起動します。`project/scenes/*.json` やコンポーネントのファイルを直接編集すると、変更検知でブラウザが自動リロードされます。シーンはエディタの Scene パネルから切り替え・新規作成できます。

`project/Resources/Components/<グループ>/<名前>/index.ts` に `MXP.Component` を継承したクラスを export すると、コンポーネントとして自動で認識されます。

描画方式（WebGL / WebGPU）と player のタイトルは、プロジェクトの `orengine.json` に書きます。このファイルは必須で、無いと dev・ビルドの起動時にエラーで止まります。

```json
{
	"title": "my-intro",
	"backend": "webgpu"
}
```

- `title`: player の `document.title`
- `backend`: `webgl` か `webgpu`。dev サーバーの起動中に書き換えたときは、dev サーバーを立て直すと反映されます

出力の解像度（`resolution/width` / `resolution/height`。既定は 1920x1080）は、`timeline/*` と同じくシーンのファイルに書きます。エディタでは Renderer パネルの Resolution で変えられます。

#### 軽量レンダラー

G バッファ・SSAO・環境マップ・後処理を使わないシーンは、deferred を通らない軽量レンダラーで描くとフレーム時間とコードを減らせます。シーンのファイルに 1 行足すと、エディタと player がこのレンダラーで描きます（エディタでは Renderer パネルの type でも切り替えられます）。WebGL だけの機能で、WebGPU では通常のレンダラーで描きます。

```json
"rendererType": "lite"
```

自前のシェーダーをライティングさせるときは、part を 2 つ入れます（入れていないシェーダーは `outColor` がそのまま出ます）。例は `demo-webgl` の `shape.fs` です。

```glsl
#include <part:frag_h>

// ...

	// 軽量レンダラー（rendererType が lite のシーン）では、ここでライト・影・環境光・トーンマップまで済ませる
	#include <part:lite_out>
	#include <part:frag_out>
```

#### 音楽（Music）

builtin の `Music` コンポーネントをシーンに置くと、トラックごとに楽器の GLSL から曲の全サンプルを作り、タイムラインに合わせて鳴らします。帯（クリップ）とノートは Music パネルのタイムラインとピアノロールで編集します。

楽器は `project/Resources/Library/Instruments/<名前>/` に `index.ts` と `index.glsl` を置くと、ディレクトリ名で選べるようになります。

```ts
// builtin の楽器 packages/orengine/builtin/Library/Instruments/Metronome/index.ts
import shader from './index.glsl';

import type { Instrument } from 'orengine/builtin';

const instrument: Instrument = { shader };

export default instrument;
```

`index.glsl` には、帯ごとに音を作る `vec2 trackSound( Song s )` か、ノート 1 つぶんの音を作る `vec2 noteSound( Note n, float t )` を書きます（`Song` などは自動で足されます）。

```glsl
// packages/orengine/builtin/Library/Instruments/Metronome/index.glsl
// 拍の頭ごとに短いクリックを鳴らす。小節（4拍）の頭だけ1オクターブ高くする
vec2 trackSound( Song s ) {

	// 拍の頭からの秒
	float t = fract( s.clipBeat ) * s.beatSec;

	float freq = 880.0;

	if ( mod( floor( s.clipBeat ), 4.0 ) < 0.5 ) {

		freq = 1760.0;

	}

	float o = sin( t * freq * 6.28318530718 ) * exp( - t * 60.0 );

	return vec2( o * 0.3 );

}
```

例は `demo-webgl` の `scenes/music.json` と `Resources/Library/Instruments/` です。

#### エディタ拡張（`project/editor/`）

作品ごとの制作補助ツール（値づくりの補助、外部 API や外部プロセスの呼び出しなど）を、エディタのパネルとサーバーの API route として足せます。`project/editor/` は任意のディレクトリで、player ビルドには一切入りません。

`project/editor/Panels/<名前>/index.tsx` で `panel` を export すると、パネルのタブ「+」の一覧に出ます。

```tsx
import { useState } from 'react';

import { type PanelDefinition } from 'orengine/react';
import { Button, Panel } from 'uipower';

const Sample = () => {

	const [ message, setMessage ] = useState( '' );

	const run = async () => {

		const res = await fetch( '/api/ext/hello' );
		const data = await res.json();
		setMessage( data.message );

	};

	return <Panel><Button onClick={run}>Run</Button>{message}</Panel>;

};

export const panel: PanelDefinition = { id: 'sample', title: 'Sample', content: <Sample /> };
```

`project/editor/server.ts` を置くと、default export に express の `Router` が渡され、足した route が `/api/ext/*` に生えます（サーバーは tsx 上で動くので `.ts` のまま読み込まれます。変更の反映には開発サーバーの再起動が必要です）。

```ts
import type { EditorServerExtension } from 'orengine/server';

const extension: EditorServerExtension = ( router, ctx ) => {

	router.get( '/hello', ( _req, res ) => {

		// ctx.projectDir 配下でファイルを読む・子プロセスを起動する等
		res.json( { message: ctx.projectDir } );

	} );

};

export default extension;
```

#### フィールド UI（`Resources/Components/<…>/editor.tsx`）

コンポーネントのフィールドごとに、プロパティパネルの表示を自作の React UI（canvas も可）に差し替えられます。コンポーネントの `index.ts` と同じディレクトリに `editor.tsx` を置き、`defineFieldUIs` の結果を `fieldUIs` として export します。`editor.tsx` はエディタのエントリからだけ読み込まれるので、player ビルドには入りません。

```tsx
// project/Resources/Components/Effect/Wave/editor.tsx
import { NumberScope } from '@or-project-editor/FieldUIs/NumberScope';
import { defineFieldUIs } from 'orengine/react';

import { Wave } from '.';

export const fieldUIs = defineFieldUIs( Wave, {
	speed: NumberScope,       // フィールドパス → UI 部品
	'color/ramp': Gradient,
} );
```

UI 部品はただの React 部品で、`FieldUIProps<値の型>` を受け取ります。import すれば別のコンポーネントのフィールドにも使えます。

```tsx
// project/editor/FieldUIs/NumberScope/index.tsx
import { useEditorFrame, type FieldUIProps } from 'orengine/react';

export const NumberScope = ( { value, setValue, beginEdit, target, path, opt, engine, editor }: FieldUIProps<number> ) => {

	// エディタの毎フレームの処理の後に呼ばれる。canvas はここで描く（自前の requestAnimationFrame は回さない）
	useEditorFrame( () => { /* target.getField( path ) や engine を読んで描く */ } );

	// ドラッグ等の連続した変更は beginEdit() → set( v ) → commit() で undo 1回ぶん。1回で終わる変更は setValue( v )
	// ...

};
```

- props: `value`（今の値）/ `setValue` / `beginEdit`（`set` / `commit` / `cancel` を持つ編集の窓口）/ `target`（コンポーネント）/ `path` / `opt`（フィールドの opt）/ `engine` / `editor`
- 対応はクラスの完全一致で引きます（継承したクラスには引き継がれません）
- サンプルは `demo-webgl/Resources/Components/Samples/Objects/FieldUISample/`（UI 部品は `demo-webgl/editor/FieldUIs/NumberScope/`）

#### コンポーネントパネル（`Resources/Components/<…>/editor.tsx`）

特定のコンポーネント専用のパネルを、フィールド UI と同じ `editor.tsx` から足せます。`defineComponentPanel` の結果を `panel` として export すると、パネルのタブ「+」の一覧に出ます。選択中（アクティブ）のエンティティがそのクラスのコンポーネントを持つときだけ UI が描かれ、持たないときは空の表示になります。

```tsx
// project/Resources/Components/Effect/Wave/editor.tsx
import { defineComponentPanel, useEditorFrame, type ComponentPanelProps } from 'orengine/react';

import { Wave } from '.';

const WavePanel = ( { target, entity, engine, editor }: ComponentPanelProps<Wave> ) => {

	// 編集は editor.api.setField( target, path, v ) か、ドラッグなら editor.api.beginEdit( target, path )
	// ...

};

export const panel = defineComponentPanel( Wave, { id: 'wave', title: 'Wave', category: 'Effect', ui: WavePanel } );
```

- props: `target`（選択中のエンティティが持つコンポーネント）/ `entity` / `engine` / `editor`
- パネルの枠（`Panel`）は orengine 側で付くので、UI は中身だけを返します
- 対応はフィールド UI と同じくクラスの完全一致で引きます

### 3. ビルド

```bash
npm run player:build # 64KB 配布形式の自己解凍 HTML → project/dist/player/out.html
npm run editor:build # エディタ込み HTML → project/dist/static/
```

生成された scripts は `orengine/scripts/cli/bin.js`（`orengine dev` / `orengine build`）を呼んでいるだけです。プログラムから制御したい場合は `orengine/host` の `runDev` / `runBuildPlayer` / `runBuildStatic` を import して使えます（`renderer` / `port` / `apiPort` / `basePath` / `https` を指定可能）。

### 4. ツールの準備（player ビルドとシーン CLI の headless に必要）

player ビルドのシェーダー圧縮に [Shader Minifier](https://github.com/laurentlb/Shader_Minifier) を、シーン CLI がエディタのタブの無いときに開く headless のブラウザに Playwright の Chromium を使用します。macOS / Linux は `orengine setup` で Shader Minifier（1.6.0）・Mono・Chromium をまとめて導入できます。入っているものは入れ直しません。

```bash
(cd orengine && npx orengine setup)
```

Shader Minifier はツール用のキャッシュの場所（macOS は `~/Library/Caches/orengine/`、Linux は `$XDG_CACHE_HOME/orengine/`（既定 `~/.cache/orengine/`））に配置されます。以前の `npm run shader-minifier:setup` で `~/Documents/application/shader_minifier/` に入れていた場合は、`orengine setup` を実行し直すか、下の `ORENGINE_SHADER_MINIFIER` で元の場所を指定してください（元のファイルは使わなくなれば消して構いません）。

Windows は shader_minifier.exe を取得し、Path を設定してください。配置場所を変えたい場合は、環境変数 `ORENGINE_SHADER_MINIFIER` に実行コマンド全体を指定します。

```bash
ORENGINE_SHADER_MINIFIER="mono /path/to/shader_minifier.exe" npm run player:build
```

Shader Minifier が見つからない環境では minify をスキップして生の GLSL にフォールバックします（警告が出ます。packed サイズは本番相当になりません）。

## OREngine 自体を開発する

このリポジトリを直接 clone して開発する場合のコマンドです。

```bash
npm install
npx orengine setup  # Shader Minifier・Mono・Playwright の Chromium（macOS / Linux。入っていれば何もしない）
npm run dev   # WebGL レンダラー + demo-webgl で開発サーバー起動
npm run wgpu  # WebGPU レンダラー + demo-webgpu で開発サーバー起動
```

アクティブなプロジェクトは環境変数で切り替えます。レンダラーはプロジェクトの `orengine.json` の `backend` で決まり、`ORENGINE_RENDERER` を渡すとそれより優先されます（headless で動かすとき・一時的に試すとき）。`ORENGINE_PROJECT` に未存在の名前を指定すると、テンプレートから新しいプロジェクトが生成されます（`backend` は `ORENGINE_RENDERER` の webgl / webgpu、無ければ webgl）。

```bash
ORENGINE_PROJECT=<name> npm run dev                        # デフォルトは demo-webgl
ORENGINE_RENDERER=<webgl|webgpu|headless> npm run dev      # orengine.json の backend を上書きする
```

WebGPU の dev サーバーは HTTPS で立ち、証明書は自己署名のものが自動生成されます。mkcert 等で作った証明書を使う場合はパスを環境変数で渡します。

```bash
ORENGINE_HTTPS_CERT=/path/to/server.crt ORENGINE_HTTPS_KEY=/path/to/server.key npm run dev
```

### ビルド

```bash
npm run player:build # 64KB 配布形式の自己解凍 HTML → dist/player/out.html
npm run editor:build # エディタ込み HTML → dist/static/
```

player ビルドで出力される `out.html` の packed サイズが 64KB Intro の最重要指標です。

### その他のコマンド

| コマンド | 内容 |
| --- | --- |
| `npm run storybook:dev` | Storybook 開発サーバー (port 6006) |
| `npm run scene-shots` | エンジンの仕組みごとのシーンを WebGL / WebGPU で撮り、`tests/scene-shots` の PNG と比べる |
| `npm run uipower:build` | エディタの UI 部品 uipower を単独のパッケージとしてビルド |
| `npm run vrt` | スクリーンショット比較テスト (VRT) の実行 |
| `npm run vrt:update` | VRT の基準スクリーンショット更新 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript 型チェック + scss コンパイル検証 |

## ライセンス

このプロジェクトは [MIT License](./LICENSE) の下で公開されています。

64KB へのパックには [compeko](https://gist.github.com/0b5vr/09ee96ca2efbe5bf9d64dad7220e923b) (0b5vr) と [Shader Minifier](https://github.com/laurentlb/Shader_Minifier) (Ctrl-Alt-Test) を利用しています。
