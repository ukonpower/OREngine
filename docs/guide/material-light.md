# マテリアルとライトを設定する

`Material` のシェーダーで面の色・粗さ・金属の度合い・発光を設定し、`Light` コンポーネントで照らします。

<OpenInEditor scene="material-pbr" />

このシーンでは、上の段に金属でない球、中の段に金属の球を、左から `roughness` が 0・0.25・0.5・0.75・1 の順に並べています。下の段の球は、左から右へ発光を強くしています。

## 1. シーンで値を変える

Hierarchy パネルで `Metal0` を選びます。Property パネルの `Shape` コンポーネントにある `roughness` を `0.6` にすると、球のハイライトが広がってぼけます。`metallic` を `0` にすると、上の段の金属でない球と同じ見え方になります。

`Shape` は、色と PBR のパラメーターをフィールドにした、このシーン用のコンポーネントです。自分のプロジェクトでは、次の手順のように、マテリアルをコードで作ります。

## 2. マテリアルを作る

次のコンポーネントは、金色の金属の球を置きます。色・粗さ・金属の度合いは、uniform でシェーダーに渡します。

```ts
// project/Resources/Components/Objects/Ball/index.ts
import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

import fragSrc from './shaders/ball.fs';

// 色・粗さ・金属の度合いを uniform で渡す球
export class Ball extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const material = new MXP.Material( {
			name: "Ball",
			phase: [ "shadowMap", "deferred" ],
			frag: fragSrc,
			uniforms: {
				uColor: { value: new MTP.Vector( 0.95, 0.75, 0.35 ), type: "3fv" },
				uRoughness: { value: 0.25, type: "1f" },
				uMetallic: { value: 1, type: "1f" },
			},
		} );

		this.entity.addComponent( MXP.Mesh, {
			geometry: new MXP.SphereGeometry( { radius: 0.5, widthSegments: 48, heightSegments: 32 } ),
			material,
		} );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

```glsl
// project/Resources/Components/Objects/Ball/shaders/ball.fs
#include <module:common>
#include <part:frag_h>

uniform vec3 uColor;
uniform float uRoughness;
uniform float uMetallic;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( uColor, 1.0 );
	outRoughness = uRoughness;
	outMetallic = uMetallic;

	#include <part:frag_out>

}
```

- `phase` は、マテリアルを描くパスです。`shadowMap` を入れると影を落とし、`deferred` を入れるとライトで照らして描きます。
- `uniforms` の値を書き換えると、次の描画から反映されます。uniform の名前は `uColor` のように、`u` と大文字で始めます。
- `#include <part:frag_in>` と `#include <part:frag_out>` の間で、下の表の変数に値を入れます。
- 軽量レンダラーのシーンでライティングするには、シェーダーに part を2つ足します。[軽量レンダラーを使う](./lite-renderer)で説明しています。

| 変数 | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `outColor` | `vec4` | `vec4( 1.0 )` | ベースカラーです。`xyz` を使います。 |
| `outRoughness` | `float` | `0.5` | 粗さです。0 で鏡のように反射し、1 で反射がいちばんぼけます。 |
| `outMetallic` | `float` | `0.0` | 金属の度合いです。1 にすると、ベースカラーが反射の色になります。 |
| `outEmission` | `vec3` | `vec3( 0.0 )` | 発光の色です。1 を超える値も使えます。 |
| `outNormal` | `vec3` | 面の法線 | 面の向きです。ライトの当たり方が変わります。 |
| `outEnv` | `float` | `1.0` | 環境マップから受ける光の強さです。 |
| `outSSS` | `float` | `0.0` | 表面下散乱の強さです。レンダラーの `pipeline/sss/enabled` が有効なときだけ効きます。 |
| `outTransmission` | `float` | `0.0` | 裏から当たった光を表へ通す割合です。 |
| `outPos` | `vec3` | 面の位置 | 面のワールド座標です。 |

## 3. ライトを置く

Hierarchy パネルの `root` を右クリックし、**Add Entity › Built-in › Light** を選びます。`Light` コンポーネントを付けたエンティティが追加されます。

ライトは、エンティティのローカルの -Y の方向を照らします。向きは、エンティティの `euler` で変えます。

| フィールド | 説明 |
| --- | --- |
| `lightType` | `directional`（平行光）か `spot`（スポットライト）を選びます。 |
| `color` | 光の色です。 |
| `intensity` | 光の強さです。単位は Blender と同じで、`directional` は W/m²（Sun の Strength）、`spot` は W（Spot の Power）です。 |
| `castShadow` | 影を落とすかどうかです。 |
| `shadowMapSize` | シャドウマップの1辺のピクセル数です。大きいほど影が細かくなります。 |
| `angle` | `spot` の光の広がりの角度（ラジアン）です。円錐の頂点の角度です。 |
| `blend` | `spot` の光の縁のぼかしです。0 で縁がくっきりし、1 で中心から縁までなだらかに暗くなります。 |
| `distance` | `spot` の影を計算する距離です。光はこの距離で切れず、距離の2乗に反比例して弱くなります。 |
| `shadowDistance` | `directional` の影を落とす範囲です。カメラからこの距離までに影を落とします。 |

`spot` の光は距離の2乗で弱くなるので、`directional` より大きな `intensity` が要ります。このシーンの `Sun` は `directional` で `intensity` が 2.5 です。

## 環境マップ

金属や粗さの低い面に映り込む光と、面が周りから受ける光は、環境マップから取ります。環境マップには、空と、`phase` に `envMap` を入れたマテリアルが描かれます。

空の色は、Renderer パネルの **Sky** で設定します。

| フィールド | 説明 |
| --- | --- |
| `sky/skyColor` | 上の方向の空の色です。 |
| `sky/groundColor` | 下の方向の地面の色です。 |
| `sky/intensity` | 空の明るさの倍率です。 |

`envMap` のパスでは、シェーダーの `outColor` がそのまま環境マップに書かれ、ライトは当たりません。次のシェーダーは、`envMap` のパスでは発光の色だけを書きます。`phase` を `[ "shadowMap", "deferred", "envMap" ]` にしたマテリアルで使うと、発光する面が周りの球に映り込みます。

```glsl
#include <module:common>
#include <part:frag_h>

uniform vec3 uColor;
uniform float uEmission;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( uColor, 1.0 );
	outEmission = uColor * uEmission;

	// envMap のパスでは、outColor が環境マップにそのまま書かれる
	#ifdef IS_FORWARD

		outColor = vec4( outEmission, 1.0 );

	#endif

	#include <part:frag_out>

}
```

環境マップは、原点から見た周りの景色です。エディタのデモの `material-environment` のシーンで、映り込みの見え方を試せます。

## 透過と半透明

葉や紙のように、裏から当たった光が表へ抜ける面は、`outTransmission` を 0 より大きくします。面は不透明のままです。

背後が透けて見える面は、`phase` を `[ "forward" ]` にし、`transparent` を `true` にしたマテリアルで描きます。`outColor` の `w` が不透明度です。

```ts
// project/Resources/Components/Objects/GlassBall/index.ts
import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

import fragSrc from './shaders/glass.fs';

// 背後と混ぜて描く半透明の球
export class GlassBall extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const material = new MXP.Material( {
			name: "GlassBall",
			phase: [ "forward" ],
			frag: fragSrc,
			transparent: true,
			cullFace: true,
			uniforms: {
				uColor: { value: new MTP.Vector( 0.2, 0.55, 0.95 ), type: "3fv" },
				uOpacity: { value: 0.5, type: "1f" },
			},
		} );

		this.entity.addComponent( MXP.Mesh, {
			geometry: new MXP.SphereGeometry( { radius: 0.5, widthSegments: 48, heightSegments: 32 } ),
			material,
		} );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

```glsl
// project/Resources/Components/Objects/GlassBall/shaders/glass.fs
#include <module:common>
#include <part:frag_h>

uniform vec3 uColor;
uniform float uOpacity;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( uColor, uOpacity );

	#include <part:frag_out>

}
```

- `forward` のパスでは、`outColor` がそのまま画面に書かれ、ライトは当たりません。
- `cullFace` を `true` にすると、裏の面を描きません。半透明の面は、裏の面も描くと表の面と二重に混ざります。
- `forward` のマテリアルは、`renderOrder` の小さいものから描きます。
- `transparent` が `false`（既定）の `forward` のマテリアルは、不透明の面として描きます。SSR・SSAO・被写界深度・モーションブラーでは、`deferred` のマテリアルと同じ面として扱われます。`transparent` が `true` のマテリアルは、SSR の反射に映りません。

## ライティングしないマテリアル

ライトや影を当てず、決めた色をそのまま出すには、`deferred` のマテリアルで色を `outEmission` に入れ、ほかの値を光を受けない値にします。

```glsl
#include <module:common>
#include <part:frag_h>

uniform vec3 uColor;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	outEmission = uColor;
	outMetallic = 1.0;
	outRoughness = 1.0;
	outEnv = 0.0;

	#include <part:frag_out>

}
```

前の節の `forward` のマテリアルも、ライトを当てずに `outColor` を出します。

## テクスチャを作る

シェーダーで描いたテクスチャを、`.tex` ファイルで定義できます。`project/Resources/Textures/` に置いた `.tex` は、ファイル名をテクスチャ名として登録されます。

次の2つのファイルは、時間で動くノイズのテクスチャ `noiseCyclicAnime` を作ります。1つ目は `project/Resources/Textures/noiseCyclicAnime.tex` です。

```json
{
	"frag": "./shaders/noiseCyclic.fs",
	"resolution": [
		512,
		512
	],
	"filter": "linear",
	"updateEveryFrame": true
}
```

```glsl
// project/Resources/Textures/shaders/noiseCyclic.fs
#include <module:common>
#include <module:noise_cyclic>

layout (location = 0) out vec4 outColor;
in vec2 vUv;
uniform float uTimeE;

void main( void ) {

	vec3 n = noiseCyc( vec3( vUv * 3.0, uTimeE * 0.5 ) );
	outColor.xyz = n;

}
```

`uTimeE` は、タイムラインを止めていても進む時刻（秒）です。タイムラインの時刻に合わせて動かすときは、`uTime`（タイムラインの時刻の秒）を使います。

| 項目 | 説明 |
| --- | --- |
| `frag` | テクスチャを描くシェーダーです。`.tex` からの相対パスで書きます。 |
| `resolution` | テクスチャの大きさです。省略すると `[ 1024, 1024 ]` です。 |
| `filter` | `linear`（既定）か `nearest` です。 |
| `updateEveryFrame` | `true` にすると、毎フレーム描き直します。`false` では、読み込みのときに1回だけ描きます。 |
| `textures` | ほかの `.tex` を読むときに書きます。`{ "uSrc": "noise" }` のように、シェーダーの uniform の名前とテクスチャ名を並べます。uniform の名前は `u` と大文字で始めます。 |

作ったテクスチャは、Property パネルと同じ枠の **Textures** タブで一覧できます。

コンポーネントからは、`Engine.resources.getTexture( テクスチャ名 )` で取得し、uniform の `type` を `"1i"` にして渡します。

```ts
// project/Resources/Components/Objects/NoisePlane/index.ts
import * as MXP from 'maxpower';
import { Engine } from 'orengine';

import fragSrc from './shaders/noisePlane.fs';

// noiseCyclicAnime のテクスチャを貼った板
export class NoisePlane extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const material = new MXP.Material( {
			name: "NoisePlane",
			frag: fragSrc,
			uniforms: {
				uNoiseTex: { value: Engine.resources.getTexture( "noiseCyclicAnime" ), type: "1i" },
			},
		} );

		this.entity.addComponent( MXP.Mesh, {
			geometry: new MXP.PlaneGeometry( { width: 2, height: 2 } ),
			material,
		} );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

```glsl
// project/Resources/Components/Objects/NoisePlane/shaders/noisePlane.fs
#include <module:common>
#include <part:frag_h>

uniform sampler2D uNoiseTex;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( texture( uNoiseTex, vUv ).xyz, 1.0 );

	#include <part:frag_out>

}
```

::: warning 注意
`project/Resources/Textures/` の `.tex` は、シーンで使っていなくても、すべて player ビルドに含まれます。使わない `.tex` は消すか、ファイル名の先頭に `_` を付けます。`_` で始まるファイルとディレクトリは読み込まれません。
:::

## 関連ページ

- [Mesh](../reference/components/mesh): ジオメトリとマテリアルを付けて描くコンポーネントです。
- [Light](../reference/components/light): `Light` コンポーネントのフィールドです。
- [Material](../reference/api/material): `Material` のコンストラクタの引数とプロパティです。
- [ポストエフェクトをかける](./post-effect): 露出・トーンマップ・ブルームなど、描いた後の画面にかける処理です。
- [サンプル](../samples/#マテリアル): マテリアルの見え方を比べるシーンです。
