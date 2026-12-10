---
name: orengine
description: >
  OREngine でコンポーネントを開発し、シーンを組むためのワークフロースキル（WebGL / GLSL と WebGPU / WGSL の両バックエンド対応）。
  シーンは dev サーバー経由でエディタタブを操作するシーン CLI（npx orengine-cli）で
  観測・編集する（EditorAPI を通るので undo が効き、書き込みはその場でファイルへ保存される）。
  タブが無ければ CLI が headless Chromium で代わりに開き、dev サーバーが無ければ自分用の dev サーバーを立てる。
  見た目のあるオブジェクトはカスタムコンポーネント内で Geometry + Material + Mesh を組み立てるか、
  BLidge が作った Mesh にマテリアルを差し込む。
  Use when user asks to "シーンを作って", "エンティティを追加", "オブジェクトを配置",
  "ライトを追加", "カメラを配置", "シーンを修正", "コンポーネントを追加",
  "アニメーションを付けて", "キーフレームを打って",
  "コンポーネントを作成", "シェーダーを作成", "シェーダーを書いて", "WGSL を書いて",
  "シーンを確認", "シーンを保存", or mentions scene construction, entity manipulation,
  component development, GLSL / WGSL shader programming, or 3D object placement in OREngine.
  Do NOT use for general TypeScript/JavaScript questions, GLSL / WGSL syntax reference,
  developing the OREngine engine itself, or non-OREngine 3D engine work.
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(npx orengine-cli:*), Bash(npm run typecheck:*), Bash(git diff:*), Bash(python3:*)
metadata:
  author: ukonpower
  version: 6.0.0
---

# OREngine スキル

OREngine でコンポーネントを作り、シーンを組むためのスキル。エンジン自体の開発は対象外。

## 最初に: パスとバックエンド

### パスの書き方

このスキルのパスとコマンドは **OREngine リポジトリのルートから** 書いている。

- OREngine の中で作業しているとき: そのまま（`packages/maxpower/...`）
- 外部プロジェクト（OREngine を `orengine/` に submodule で取り込んだ構成。例: ORShorts）: 先頭に `orengine/` を付けて読む（`orengine/packages/maxpower/...`）
- シーン CLI はどちらでも `npx orengine-cli`（OREngine の package.json の bin。外部プロジェクトは自分の package.json に `"bin": { "orengine-cli": "orengine/scripts/cli/bin.js" }` を書く）
- `<projectDir>` はプロジェクトディレクトリ（`orengine.json` / `Resources/` / `scenes/` / `editor.json` があるところ）。OREngine 内なら `demo-webgl/` / `demo-webgpu/`、ORShorts なら `project/`

### バックエンドの判定

コンポーネントとシェーダーの書き方はバックエンドで違う。作業の前にどちらかを決める。

| 手がかり | WebGL | WebGPU |
|---|---|---|
| 既存コンポーネントの import | `import * as MXP from 'maxpower'` | `import * as MXP from 'maxpower/webgpu'` |
| シェーダーファイル | `.vs` / `.fs`（GLSL） | `.wgsl` |
| `<projectDir>/orengine.json` の `backend` | `"webgl"` | `"webgpu"` |

- 既存コンポーネントがあるなら、その import が一番確か（プロジェクトのバックエンドは1つ。ORShorts は WebGPU のみ）
- **該当するほうだけ読む**。WebGL なら `references/shader-glsl.md`、WebGPU なら `references/shader-wgsl.md`。`references/component-development.md` も該当するほうのサンプルだけ見ればよい
- WebGPU プロジェクトで `'maxpower'` を import しない（WebGL 版を指す）

## 何をどこで読むか

| やりたいこと | 読むところ |
|---|---|
| シーンに何かを置く / 並べる / 動かす | Flow 1（シーン CLI） |
| シーンを作る・切り替える / renderer・timeline・解像度を変える | Flow 1 の「シーンの一覧・作成・切り替え」「設定」 |
| キーフレームでフィールドを動かす | Flow 1 の「キーフレーム」 |
| 見た目のあるオブジェクトを作る | Flow 2 → `references/component-development.md` |
| シェーダーを書く | `references/shader-glsl.md` / `references/shader-wgsl.md` |
| 結果を確認する | Flow 3（`tree` / `errors` / `shot`） |
| ビルトインのカメラ・ライト等を使う | `references/components-catalog.md` |
| シーン JSON を読む・差分を見る | `references/scene-schema.md` |
| 生成テクスチャ（`.tex`） | `references/texture-schema.md` |
| 動かない・表示されない | `references/troubleshooting.md` |

## 操作の前に状態を見る

推測で `set` すると、名前パス・コンポーネント名・フィールドの path の食い違いで失敗したり、本人が画面で変えた値を上書きしたりするので、先に CLI で今の状態を見る。

```bash
npx orengine-cli status       # 接続先・シーン名・選択・再生時刻（フレームと秒）・コードの版（code.upToDate）・未保存（unsaved）・本人が画面で変えた値の数（userChanges）
npx orengine-cli changes      # 本人が画面で変えた値（シーン CLI の最後の書き込みから）。userChanges が 1 以上なら作業の前に見る
npx orengine-cli tree         # 全エンティティ（uuid・名前パス・ワールド座標・向き・境界ボックス・コンポーネント）
npx orengine-cli components   # 登録済みコンポーネント名とフィールド定義（path・型・選択肢）
npx orengine-cli get root/Camera                    # hidden のフィールドと uuid を外した短い形。--all で書式・選択肢・uuid も
npx orengine-cli get root/Camera Camera --field fov # 値だけ
```

エンティティの名前パス / uuid、実在するコンポーネント名、フィールドの path と現在値を CLI で確かめてから編集する。コンポーネントのフィールドはこのスキルに書き写していないので、`components` / `get` で見る。

- 名前パスはルートエンティティの名前から始まり、大文字小文字を区別する
- ルートの名前はシーンごとに違う（demo の `main.json` は `root`、テンプレート・エディタで新規作成したシーンは `Root`）。このスキルの例は `root/...` で書いているので、`tree` の先頭の `path` を見て読み替える
- `tree` には BLidge / glb が作ったエンティティ（`initiator: "script"`）も出る。これらはシーン JSON に載らない
- 接続先は立っている dev サーバーから CLI が選ぶ（本人のタブが最後にフォーカスされたもの）。毎回 stderr の `[orengine-cli] 接続先: …` の1行にどれへ繋いだかが出るので、触りたいプロジェクトか確かめる。違えば `--project <ディレクトリ>` で絞る
- dev サーバーが1台も無ければ、CLI が自分用の dev サーバー（3400 番台。本人のものとぶつからない）を立てて使う。10 分コマンドを送らなければ自分で閉じ、`npx orengine-cli dev stop` で今すぐ閉じられる。本人の dev サーバーは止めない・触らない。自分用のものでは headless のページを開いたままにするので、undo がコマンドをまたいで効く
- コードを保存した直後のコマンドは、タブがリロード・HMR を反映してシーン（BLidge のエンティティなど後から作られるものも）を読み込み終えるまで CLI 側で待つ。`sleep` を挟まない。本人のタブが未保存の確認でリロードを止めているときはエラーで理由が返る
- 複数の書き込みは `npx orengine-cli batch` にまとめる（1行1コマンド。途中で失敗したら全部取り消し、成功したら undo 1回ぶん）
- コマンド一覧は `npx orengine-cli help`

## Flow 1: シーン編集（シーン CLI）

```bash
npx orengine-cli add-entity root --name KeyLight                  # コンポーネントの無いエンティティ（--name 省略時は Empty）。uuid と path を返す
npx orengine-cli add-component root/KeyLight Light                # ライト・カメラも add-component で付ける（Light / Camera）
npx orengine-cli set root/KeyLight position 3,3,3                 # エンティティのフィールド: name / position / euler / scale
npx orengine-cli set root/KeyLight Light intensity 2              # コンポーネントのフィールドは <component> を挟む
npx orengine-cli add-component root/Box MyBox                     # 名前は components の name
npx orengine-cli remove-component root/Box MyBox
npx orengine-cli reparent root/Box root/Group                    # 親を付け替える（ワールド座標を保つ。名前がぶつかれば Box.001）
npx orengine-cli remove-entity root/Box
npx orengine-cli undo                                             # / redo
```

書き込みはすべてエディタの `EditorAPI` を通るので、GUI の操作と同じ扱いになる。

### 保存と接続先

書き込み系コマンド（`undo` / `redo` を含む）は、接続先によらず**その場で `scenes/<name>.json` へ保存される**。応答は保存が終わってから返るので、直後にファイルを読んでも反映済み。ユーザーに Ctrl+S を頼む必要は無い。

- 書き込んだタブに CLI 以前の未保存の変更（ユーザーの GUI 操作）があれば、それも一緒に保存される
- 保存のあと、書き込んだタブ以外のエディタタブはリロードされる（そのタブの未保存の変更は消える）
- 保存に失敗すると `タブには反映しましたが、ファイルへの保存に失敗しました` のエラーになる

接続先は `status` の `connection` と、各書き込みの出力の先頭の `connection`（`{ "connection": "tab", "uuid": ..., ... }`）で分かる。違いは undo だけ。

- `"tab"`（ユーザーのタブ）: GUI の Ctrl+Z / `undo` で戻せる（undo 履歴は GUI と共有なので、`undo` はユーザーの操作も戻しうる）
- `"headless"`（タブが無く CLI が Chromium で開いた）: 1コマンドごとにブラウザを閉じるので `undo` / `redo` は効かない。取り消すには逆の操作（`remove-entity` 等）をする

接続先はコマンドごとに決まり、作業の途中でユーザーがタブを開くと headless から tab へ黙って切り替わる。

### 書き込みの注意

- `set` の値はフィールドの型で解釈される: 数値 / ベクトル・色は `1,2,3` か `[1,2,3]`（要素数は現在値と同じ）/ `true`・`false` / 文字列 / select は選択肢の値 / entity 参照は対象の uuid（`tree` で調べる。`null` で外す）
- `euler` はラジアン。`position` は親からの相対（`tree` の `position` / `forward` / `up` はワールド）
- 存在しないエンティティ・コンポーネント名・path はエラーになり、`candidates` に候補が出るので選び直す
- 同名の兄弟がいると名前パスが複数に一致してエラーになる。uuid で指定する。`add-entity` の名前が兄弟と衝突すると `Name.001` のように採番されるので、戻り値の `path` を使う
- 編集できる範囲は GUI と同じ。BLidge / glb が作ったエンティティ（`initiator: "script"`）には子を足せず、削除もできない。コンポーネントを付けることはでき、BLidgeClient の `attachments` にエンティティ名で紐づいて保存される（`references/component-development.md` の「BLidge の Mesh に差し込む」）
- コンポーネントファイルの追加・編集や `scenes/<name>.json` / `editor.json` の書き換えはタブをリロードする。CLI の書き込みは保存済みなので消えないが、リロード中のコマンドはタイムアウトしうる。コンポーネントを作る作業（Flow 2）を先に済ませ、リロード後に CLI で配置する
- `scenes/<name>.json` の直接編集は人間の手段。Claude は CLI を使う

### シーンの一覧・作成・切り替え

1プロジェクトは `scenes/<name>.json` を複数持てる。CLI の編集対象は常に「タブ（か headless）が今開いているシーン」なので、別のシーンを編集するときは先に `scene-open` する。

```bash
npx orengine-cli scenes                          # 一覧・タブが開いているシーン（opened）・editor.local.json の最後に開いたシーン（lastOpened）
npx orengine-cli scene-get main                  # シーンファイルの中身
npx orengine-cli scene-create short1 --open      # 空のシーンを作って開く（--from main で main を複製）
npx orengine-cli scene-open main                 # タブが開くシーンを切り替える
npx orengine-cli scene-delete short1             # 開いているシーンは削除できない
```

- `scenes` / `scene-get` はファイルを読むだけで、タブも headless も使わない
- `scene-create` / `scene-delete` はその場でファイルに反映される（Ctrl+S 不要）。シーン操作は undo に載らない
- `scene-open`（と `scene-create --open`）はタブに未保存の変更があるとエラーで止まる。ユーザーに Ctrl+S を頼んでから切り替える
- `scene-open` はシーンファイルを保存し直さない（開くだけで差分は出ない）。開いたシーンは editor.local.json の `scene` に残り、次のコマンドの headless は切り替え先のシーンを開く

### コンポーネントのフィールドを消した・名前を変えたとき

- シーンファイルに残った古い値は、保存しても消えない（黙って落とさないよう、定義に無い値も書き戻している）。`errors` の `unknownFields` / `unknown-fields` に出るので、要らないと確かめてから `drop-unknown-fields` で消す（開いているシーンの分。使っているシーンごとに `scene-open` して行う）
- 既定値を変えても置き済みのシーンの値は変わらない。変えたいシーンには `set` で入れる

```bash
npx orengine-cli unknown-fields        # 開いているシーンの、定義に無いフィールドの値
npx orengine-cli drop-unknown-fields   # それを消して保存する（undo では戻らない）
```

### 設定（renderer / scene / editor）

```bash
npx orengine-cli settings                                       # 全部。settings renderer のように絞れる
npx orengine-cli set-setting scene timeline/duration 300        # フレーム数
npx orengine-cli set-setting scene resolution/width 1080        # 出力の解像度（シーンごと）
npx orengine-cli set-setting renderer pipeline/ssao/enabled false
```

- `renderer`（空の色・ポストエフェクト等）と `scene`（`timeline/duration` / `timeline/fps` / `resolution/width` / `resolution/height`）は開いているシーンのファイルに、`editor`（`viewports/<id>/resolutionScale` / `frameLoop/*`）は gitignore の `editor.local.json` に入る。出力の `file` が保存先
- path は `settings` の `fields` で確かめる。renderer の path はバックエンドで違う。値の解釈・undo・保存の扱いは `set` と同じ
- 解像度はシーンごとに持つ（既定 1920x1080）。縦長の版は、シーンを複製して `resolution/*` を変える
- 描画方式（`backend`）と player のタイトル（`title`）は `<projectDir>/orengine.json` にある。CLI では変えられない。`backend` を書き換えたら dev サーバーの立て直しが要る（本人の dev サーバーなら本人に頼む）

### キーフレーム

エンティティ・コンポーネントのフィールドにキーを打つと、player でも再生される。カーブ（キー列）はシーンの `curves` に、フィールドとカーブの結びつき（リンク）はエンティティの `Animation` コンポーネントに入る。どちらも CLI が作るので、`Animation` を `add-component` したり `links` を `set` したりはしない（`set … Animation links` はエラー）。

```bash
npx orengine-cli key-insert root/Box position --time 0                         # 今の値でキーを打つ（数値配列は全要素）
npx orengine-cli key-insert root/Box position --time 2 --value 0,3,0           # 値を指定して打つ
npx orengine-cli key-insert root/KeyLight Light intensity --time 1 --value 5  # コンポーネントのフィールドは <component> を挟む
npx orengine-cli key-insert root/Box euler/1 --time 4 --value 3.14             # 要素1つだけ（euler/1 = y）
npx orengine-cli key-delete root/Box position --time 2
npx orengine-cli curves                                                        # カーブの一覧（ID・名前・キー数・使っているフィールド）
npx orengine-cli curve-get c2                                                  # カーブの中身（JSON）
npx orengine-cli curve-set c2 '<curve-get と同じ形の JSON>'                    # キーの移動・値・補間・ハンドルをまとめて書き換える
npx orengine-cli curve-paste root/Box2 position/1 c2 --link                    # 同じカーブを共有する（--copy は複製して独立させる）
npx orengine-cli curve-unlink root/Box2 position/1                             # 共有をやめる（複製して指し直す）
npx orengine-cli curve-link-settings root/Box position/1 --scale 2 --offset 0.5 --name bounce   # 値 = カーブ × scale + offset
```

- 時刻は秒。`--time` は `timeline/fps` のコマに揃えられる（出力の `time` が実際に打った時刻）。タブの再生時刻は動かない
- 数値配列（`position` / `euler` / `scale` / 色 等）は要素ごとに別のカーブになる。出力の `curves` が要素ごとのカーブ ID。要素1つは `<path>/<番号>` で指す。`curve-paste` / `curve-unlink` / `curve-link-settings` は要素1つ単位なので番号が必須
- 1本のカーブの同じ時刻に置けるキーは1つ。同じ時刻に `key-insert` すると値が置き換わる
- カーブの JSON: `{ "name"?: 名前, "keys": [ { "time": 秒, "value": 値, "interpolation": "BEZIER" | "LINEAR" | "CONSTANT", "handleType": "AUTO_CLAMPED" | "AUTO" | "VECTOR" | "ALIGNED" | "FREE", "left": [ 秒, 値 ], "right": [ 秒, 値 ] } ] }`
  - ハンドルは絶対座標。`AUTO_CLAMPED` / `AUTO` / `VECTOR` は前後のキーから置き直されるので `left` / `right` を省略してよい。`ALIGNED` / `FREE` は必須
  - `curve-set` は中身ごと差し替える（`name` を書かなければ名前が外れる）。`curve-get` の出力を書き換えて渡すのが確実。時刻はコマに揃えない
  - キーのコピペは、`curve-get` で読んだキーを別のカーブの JSON に足して `curve-set` する
  - `keys` を空にすると、そのカーブを使っているフィールドのアニメーションが外れる
- `curves` の値の見え方: フィールドの値 = カーブの値 × `scale` + `offset`。`key-insert` の値はフィールドの値で渡せば、CLI がカーブ側の値に逆算する
- Blender（BLidge）で付けたキーフレームは `blidge:` で始まる ID のカーブ（`curves` で `readOnly: true`）で、CLI からは編集できない（Blender 側で直す）。Blender のカーブがある要素には `key-insert` もできない。`curve-get` で読む・`curve-paste --copy` で自分のカーブとして複製することはできる
- 動きの確認は `shot --time <秒>` を複数の時刻で撮る

## Flow 2: コンポーネント開発

見た目のあるオブジェクトはコンポーネントで作る。Geometry / Material はシーン JSON の `props` では作れない（`Mesh` を CLI で付けても形は入らない）。マテリアルやシェーダーを単体で作る API・ファイル形式も無い。

作り方は2つある（どちらを使うかの判断は `references/component-development.md`）:

- **自分で Mesh を足す**: コンストラクタで Geometry + Material を作り、`this.entity.addComponent( MXP.Mesh, { geometry, material } )`
- **BLidge の Mesh に差し込む**: Blender（BLidge）が作ったエンティティの `Mesh` を `getComponent` で取り、`mesh.material` を差し替える

### 配置

`<projectDir>/Resources/Components/<グループ>/<名前>/index.ts` に `export class <名前> extends MXP.Component` を置くと自動で登録される（`host/app/Resources/registry.ts` の `import.meta.glob`）。登録名は export したクラス名。先頭が `_` のディレクトリは対象外。シェーダーは同じディレクトリの `shaders/` に置く。

### 最小サンプル（自分で Mesh を足す）

WebGL:

```ts
import * as MXP from 'maxpower';

export class CubeMesh extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.CubeGeometry( { width: 1, height: 1, depth: 1 } );

		const material = new MXP.Material( {
			name: 'CubeMesh',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

WebGPU（ORShorts の `project/Resources/Components/Objects/CubeMesh` に dispose を足したもの）:

```ts
import * as MXP from 'maxpower/webgpu';

// 1m 角の立方体メッシュを既定マテリアルで描く
export class CubeMesh extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.CubeGeometry( {
			width: 1,
			height: 1,
			depth: 1,
		} );

		const material = new MXP.Material( {
			name: 'CubeMesh',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

シェーダーを渡さないと既定のシェーダー（WebGL: `packages/maxpower/webgl/Material/shaders/basic.{vs,fs}`、WebGPU: `packages/maxpower/webgpu/Material/shaders/basic.wgsl`）で描かれる。独自シェーダー・HMR・uniform・ライフサイクルは `references/component-development.md`。

### 手順

1. `index.ts`（と必要ならシェーダー）を作る。数値の `field()` には `step` / `min` / `max`（整数なら `int`）を必ず付ける（`references/component-development.md` の「数値フィールドの step / min / max / int」）
2. `npm run typecheck`（外部プロジェクトで script が無ければ、型チェックの方法をユーザーに確認する）
3. dev サーバー起動中ならファイルの追加を検知してタブがリロードされる（タブ上の未保存の変更は消える）
4. `components` に名前が出るのを確かめ、`add-entity` → `add-component <entity> <名前>` で置く
5. `errors` と `shot` で確認する（Flow 3）

## Flow 3: 結果の確認

1. `tree` で位置・向き・境界ボックスを見る。`forward` はローカル -Z（カメラの視線）、`up` はローカル +Y。**ライトは `up` が光源へ向かう向き**（光はその逆向きに進む）
2. `errors` でシェーダーのコンパイルエラー（GLSL / WGSL）・GPU のエラー・コンソールのエラー・解決できなかったコンポーネントを見る
3. 見た目は `shot` で PNG に書き出し、Read で見る。出力先は `tmp/shot/` の下（OREngine・ORShorts とも `tmp/` は gitignore 済み）

```bash
npx orengine-cli shot tmp/shot/scene.png                                   # シーンカメラ・今の時刻
npx orengine-cli shot tmp/shot/cam.png --camera root/MainCamera            # シーン内の別のカメラ
npx orengine-cli shot tmp/shot/top.png --from 0,10,0.01 --to 0,0,0         # 観測用の一時カメラ（シーンには残らない）
npx orengine-cli shot tmp/shot/t2.png --time 2                             # 時刻 2 秒
npx orengine-cli shot tmp/shot/f58.png --frame 58                          # フレーム 58（fps によらず 秒 × 60）
npx orengine-cli shot tmp/shot/gbuf.png --view gBuffer_1                   # パスの出力（ラベルはバックエンドごとに違う。一覧は views）
npx orengine-cli frames tmp/shot/seq --start 0 --end 120 --step 2          # 連続したコマ。tmp/shot/seq/sheet.png に番号入りで並ぶ
npx orengine-cli img diff tmp/shot/a.png tmp/shot/b.png --out tmp/shot/d.png   # 2枚の差（crop / pixel / stats / sheet もある）
npx orengine-cli profile --time 2                                          # 重さ: CPU の工程ごと・GPU のパスごとの時間（60 フレームの平均・最大。ms）
```

- **重さは `profile` で測る**。直す前と後で同じ `--time` で測って比べる。`interval` はフレームの間隔、`gpu.passes` は時間の長い順。WebGL は測っている間 GPU を待つので、`interval` は普段より長くなる（`cpu` からは待った分を除いている）

- **動き・ループ・ちらつきは静止画を何枚か撮るだけで判断しない**。`frames` で連続したコマを撮り、`sheet.png` を見て、`jumps`（隣のコマとの差が急に大きい箇所）と `largest` を確かめる。ループの継ぎ目は尺をまたいで撮る（尺 600 なら `--start 596 --end 603`）。「継ぎ目なくつながる」と報告する前に `jumps` が空であることを確かめる
- 画像の比較・切り抜き・1画素の色は `img` で行う（magick・sips・PIL を使わない）
- 撮った絵が一色（真っ黒など）なら CLI が stderr で知らせ、出力が `flat: true` になる。シェーダーを疑う前に、カメラ・読み込み・`errors` を見る

- `shot` はタブの再生時刻・再生状態・選択・エディタカメラを変えない。観測のためにカメラエンティティを `set` で動かさず、`--from` / `--to` を使う
- 画像サイズはシーンの `resolution/*`（最終出力の解像度）で決まる。`--size <幅>x<高さ>` で別の大きさにできる（シーンの解像度は変わらない）。Screen パネルの大きさには依存しない
- `--time T` は「時刻 T-1/60 → T の2ステップだけ進めて描いた状態」で、「T まで再生した状態」ではない。時刻で決まるもの（BLidge のアニメーション・`uTime` を使うシェーダー）と前ステップとの差で決まるもの（モーションブラー）は正しく出るが、GPUCompute やシミュレーションのように経過を積み上げるものは出ない。省略時はタブの今の時刻で1ステップ進める
- `--view` は `final`（省略時。本番と同じ）かパスのラベル。WebGL は `camera/deferred_1`、WebGPU は `gBuffer_1` のような生の名前で、一致しなければエラーの `candidates` に一覧が出る
- stdout には `path` / `width` / `height` / `view` / `time` / `frame` / `camera` / `userChanges` / `flat` が出る。PNG は出力先にだけ書かれる
- 読み込みに時間のかかるもの（外部のメッシュ・画像）を持つコンポーネントは、その Promise を `MXP.addRenderWait( promise )` で登録する。`shot` / `frames` はそれが終わってからコマを進めるので写る（登録しないと、後から現れたものが写らない・真っ黒になる）。シーンの読み込み直後のコマンドもこれを待つ

## Examples

### 立方体・ライト・カメラを置く

1. Flow 2 のサンプルで `CubeMesh` を作り、`npm run typecheck`
2. `components` に `CubeMesh` が出てから:

```bash
npx orengine-cli add-entity root --name Cube
npx orengine-cli add-component root/Cube CubeMesh
npx orengine-cli add-entity root --name Light
npx orengine-cli add-component root/Light Light
npx orengine-cli set root/Light position 3,3,3
npx orengine-cli add-entity root --name MainCamera
npx orengine-cli add-component root/MainCamera Camera
npx orengine-cli set root/MainCamera position 5,3,5
npx orengine-cli add-component root/MainCamera LookAt
npx orengine-cli set root/MainCamera LookAt target <Cube の uuid>
```

3. ライトの向きは `euler` を `set` し、`tree` の `up` が光源側（ライト位置 − 照らしたい点の向き）を向いたかで確かめる
4. `errors` と `shot` で確認する

### 時間で動くシェーダー

1. コンポーネントの `shaders/` にシェーダーを書き、Material に渡す（`references/shader-glsl.md` / `references/shader-wgsl.md`）。時間は GLSL なら `uTime`、WGSL なら `frame.uTime`
2. `errors` でコンパイルエラーを見る
3. `shot --time` を変えて複数枚撮り、動きを確かめる

## Guardrails

- シーンの編集はシーン CLI。コンポーネント・シェーダー・`.tex` はファイルを直接編集する
- CLI の書き込みはその場で保存され、ユーザーのタブの未保存の変更も一緒に保存される。書き込んだタブ以外のエディタタブはリロードされる
- 名前・path・フィールドは CLI（`components` / `get`）で確かめる。推測で `set` しない
- コンポーネント・シェーダーを編集したら `npm run typecheck`、シーンを変えたら `errors` と `shot`
- `npm run dev` を勝手に起動しない
- 同じ問題が3回続けて直らなければ `references/troubleshooting.md` を見る

## Common Issues

| 症状 | 対処 |
|---|---|
| CLI が `dev サーバーが起動していません` / `接続できません` | ユーザーに dev サーバーの起動を頼む |
| CLI が `headless Chromium で開こうとしましたが、失敗しました` | ユーザーに `npx playwright install chromium` を頼む（GPU の無い環境では headless は動かない） |
| CLI の書き込みが消えた | 書き込みは保存済みのはず。`git diff <projectDir>/scenes/` で確かめ、無ければ保存が失敗している（`references/troubleshooting.md`） |
| コンポーネントが一覧に出ない | import やシェーダーの読み込みで失敗している。`npm run typecheck` と `errors` を見る |
| `set` が path のエラーになる | `candidates` か `get` の `fields[].path` から選ぶ。`field()` で登録していないプロパティは CLI でも JSON でも変えられない |

詳細は `references/troubleshooting.md`。
