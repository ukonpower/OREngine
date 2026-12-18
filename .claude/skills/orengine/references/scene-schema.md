# シーン JSON（`scenes/<name>.json`）

`<projectDir>/scenes/<name>.json` を読んで確かめる・差分を見るための資料。Claude はシーンの編集にシーン CLI を使い、このファイルは直接書き換えない（書き換えるとタブが full-reload され、未保存の変更が消える）。

型の定義は `packages/orengine/core/ProjectSerializer/index.ts`（`OREngineProjectData` / `OREngineDataEntity` / `OREngineDataEntityComponent`）。

## 全体

`demo-webgl/scenes/main.json` の形（`scene` の中身は省略）:

```json
{
	"name": "demo-webgl",
	"scene": {
		"name": "root",
		"uuid": "0",
		"components": [ ... ]
	},
	"renderer": {
		"sky/skyColor": [ 1, 1, 1 ],
		"sky/groundColor": [ 0.3, 0.3, 0.3 ],
		"sky/intensity": 1,
		"pipeline/motionBlur/enabled": true,
		"pipeline/motionBlur/power": 1,
		"pipeline/ssr/enabled": true,
		"pipeline/ssao/enabled": true,
		"pipeline/dof/enabled": true,
		"pipeline/lightShaft/enabled": true,
		"pipeline/exposure/ev": 0,
		"pipeline/toneMap/enabled": true,
		"pipeline/toneMap/type": "aces",
		"pipeline/bloom/enabled": true,
		"pipeline/bloom/threshold": 1,
		"pipeline/bloom/brightness": 0.1
	},
	"timeline/duration": 600,
	"timeline/fps": 60
}
```

- 1ファイル = 1シーンで自己完結している。シーン名はファイル名（`name` はエンジンの表示名で、シーン名とは別）
- `scene`: ルートエンティティ。uuid は常に `"0"`
- `renderer`: レンダラーの field（空の色・ポストエフェクトの on/off 等）。キーはバックエンドで違う（`demo-webgpu/scenes/main.json` には `pipeline/lightShaft/intensity` 等が増えている）。CLI の `settings renderer` / `set-setting renderer <path> <value>` で読み書きする
  - `pipeline/exposure/ev`: 露出（EV）。ブルームの抽出とトーンマップの前に色へ 2^EV を掛ける。トーンマップを切っても掛かる
  - `pipeline/exposure/auto` / `speedUp` / `speedDown` / `min` / `max`: 自動露出（既定オフ・3・1・-6・6）。画面の明るさの平均（幾何平均）が 0.18 に来る EV（min〜max）へ寄せる。速さは EV/秒 で、画面が明るくなったときは speedUp、暗くなったときは speedDown（目標まで 1.5 EV 以内は指数で寄せる。UE の Eye Adaptation と同じ）。自動のとき `ev` は補正として足す。軽量レンダラーには無い
  - `pipeline/toneMap/type`: トーンマップの式。`aces`（既定。ACES のフィット）/ `agx`（Blender の AgX の近似）/ `neutral`（Khronos PBR Neutral）。player にはシーンが選んだ式だけが入る
  - `pipeline/bloom/threshold` / `brightness`: 露出を掛けた後の明るさがしきい値を超えた分に brightness を掛けて足す
- `resolution/width` / `resolution/height`: 出力の解像度（既定 1920x1080。無ければ既定値で読む）。エディタ・player・`shot` がこの大きさで描く。`set-setting scene resolution/width <値>` で変える
- `timeline/duration` / `timeline/fps`: タイムラインの長さ（フレーム数）と fps。`set-setting scene timeline/duration <値>` で変える
- `curves`: キーフレームのカーブ（カーブ ID → `{ name?, k, h? }`）。`k` は BLidge v2 形式で、時刻は秒×60 の差分。読むときは CLI の `curves` / `curve-get`（時刻を秒の絶対値に開いた JSON）を使う。フィールドとのリンクはエンティティの `Animation` コンポーネントの `links`。キーフレームがなければ無い。Blender（BLidge）のアニメーションは実行時に `blidge:` で始まる ID のカーブとして表に入るが、保存されない（CLI の `curves` では `readOnly: true`。Blender 側で編集する）

## エンティティ

```jsonc
{
	"name": "Cube",
	"uuid": "…",                 // UUID v4。CLI の add-entity が作る
	"pos": [ 0, 1, 0 ],          // 省略時 [0, 0, 0]。親からの相対
	"rot": [ 0, 0, 0 ],          // euler（ラジアン）。省略時 [0, 0, 0]。CLI では euler
	"scale": [ 1, 1, 1 ],        // 省略時 [1, 1, 1]
	"components": [ … ],
	"childs": [ … ]              // 子エンティティ
}
```

初期値と同じ `pos` / `rot` / `scale` は保存時に省かれる。

## コンポーネント

```jsonc
{
	"name": "Camera",            // 登録名（クラス名）
	"uuid": "…",
	"props": {                   // field() で登録した path と値
		"fov": 30,
		"focus/mode": "target",
		"focus/target": "blidge:CamDof"
	}
}
```

- `props` のキーは CLI の `get` の `fields[].path` と同じ。field に登録されていないキーは読み込み時に無視される
- 実在しない `name` はエラーにならず `unresolvedComponents` として保持される（`errors` に出る）

## BLidge のエンティティに付けたコンポーネント

BLidge / glb が作ったエンティティ（`tree` で `initiator: "script"`）は `scene` のツリーに載らない。そこに付けたコンポーネントは root の `BLidgeClient` の `props.attachments` に、**エンティティ名**をキーにして保存される。

```json
"attachments": [
	{
		"name": "OREngineCube",
		"components": [
			{ "name": "OREngineCube", "uuid": "056176b4-e208-42ce-bd17-5ea264f09d86" }
		]
	}
]
```

BLidge のエンティティの uuid は `blidge:<Blender での名前>` で、entity 参照の field（`lookAt/target` 等）にはこの形で入る。

## 差分を見る・戻す

```bash
git diff <projectDir>/scenes/
```

タブ上の未保存の操作は `undo`（タブ接続時）で戻す。保存済みのファイルを戻すのはユーザーに確認してから行う。
