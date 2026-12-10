# Material

`Material` は `MXP.Serializable` を継承したクラスで、メッシュを描くシェーダーと描き方（描くフェーズ・深度・ブレンド）を持ちます。`Mesh` コンポーネントの `material` に渡して使います。このページは WebGL のレンダラーの `Material` を説明します。

次のコンポーネントは、頂点シェーダーで表面を波打たせ、フラグメントシェーダーで色を付けた球を描きます。波の大きさは、フィールド `wave` で変えられます。

```ts
// project/Resources/Components/Objects/WaveSphere/index.ts
import * as MTP from 'mathpower';
import * as MXP from 'maxpower';

import waveSphereFrag from './shaders/waveSphere.fs';
import waveSphereVert from './shaders/waveSphere.vs';

// 頂点シェーダーで表面を波打たせ、フラグメントシェーダーで色を付けた球
export class WaveSphere extends MXP.Component {

	private material: MXP.Material;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.SphereGeometry( { radius: 1, widthSegments: 128, heightSegments: 64 } );

		this.material = new MXP.Material( {
			name: 'WaveSphere',
			phase: [ 'shadowMap', 'deferred' ],
			vert: waveSphereVert,
			frag: waveSphereFrag,
			uniforms: {
				uWave: { value: 0.15, type: '1f' },
				uColor: { value: new MTP.Vector( 0.2, 0.5, 1.0 ), type: '3fv' },
			},
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material: this.material } );

		this.field( 'wave', () => this.material.uniforms.uWave.value, ( v: number ) => this.material.uniforms.uWave.value = v, { step: 0.01, min: 0, max: 1 } );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

```glsl
// project/Resources/Components/Objects/WaveSphere/shaders/waveSphere.vs
#include <module:common>
#include <part:vert_h>

uniform float uWave;

#include <module:noise_simplex>

void main( void ) {

	#include <part:vert_in>

	float n = noiseSimplex( vec4( outPos * 2.0, uTimeE * 0.5 ) );
	outPos += outNormal * n * uWave;

	#include <part:vert_out>

}
```

```glsl
// project/Resources/Components/Objects/WaveSphere/shaders/waveSphere.fs
#include <module:common>
#include <part:frag_h>

uniform vec3 uColor;

void main( void ) {

	#include <part:frag_in>

	outColor.xyz = uColor;
	outRoughness = 0.3;

	#include <part:frag_out>

}
```

- シェーダーのファイル（`.vs`・`.fs`・`.glsl`）を import すると、`#include` を解決したシェーダーのソースが文字列で得られます。
- `uniforms` に設定した uniform は、シェーダーで同じ名前で宣言して使います。

## コンストラクタ

```ts
new MXP.Material( params?: MXP.MaterialParam )
```

`params` に渡せる値です。どれも省けます。

| 名前 | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `name` | `string` | `''` | マテリアルの名前です。シェーダーのコンパイルエラーを表示するときに使います。 |
| `phase` | `MXP.MaterialRenderType[]` | `[ 'shadowMap', 'deferred' ]` | 描くフェーズの配列です。「[フェーズ](#フェーズ)」を見てください。 |
| `vert` | `string` | 組み込みのシェーダー | 頂点シェーダーのソースです。 |
| `frag` | `string` | 組み込みのシェーダー | フラグメントシェーダーのソースです。 |
| `uniforms` | `{ [name: string]: { value, type } }` | `{}` | シェーダーに渡す uniform です。「[uniform](#uniform)」を見てください。 |
| `defines` | `{ [name: string]: string \| number }` | `{}` | シェーダーの先頭に足す `#define` です。`{ USE_GLOW: '' }` は `#define USE_GLOW ` になります。 |
| `transparent` | `boolean` | `false` | `forward` のフェーズで、背後と混ぜて描くかどうかです。 |
| `writeGBuffer` | `boolean` | `true` | `transparent` が `true` のとき、被写界深度・モーションブラーに使う位置と速度も書くかどうかです。自分でぼかしを付ける半透明のメッシュでは `false` にします。 |
| `blending` | `'NORMAL' \| 'ADD' \| 'DIFF'` | `'NORMAL'` | 背後と混ぜる式です。`NORMAL` はアルファで重ね、`ADD` は背後の色に足し、`DIFF` は描く色と背後の色の両方に、1 から背後の色を引いた値を掛けて足します。`transparent` が `true` の `forward` と、`ui` のフェーズで使われます。 |
| `renderOrder` | `number` | `0` | `forward` のフェーズで描く順番です。小さいものから先に描きます。 |
| `drawType` | `'TRIANGLES' \| 'LINES' \| 'POINTS'` | `'TRIANGLES'` | 頂点を三角形・線・点のどれとして描くかです。 |
| `depthTest` | `boolean` | `true` | 深度のテストをするかどうかです。`false` にすると、手前のものに隠されずに描かれます。 |
| `depthWrite` | `boolean` | `true` | 深度を書くかどうかです。 |
| `cullFace` | `boolean` | `false` | `true` にすると、裏を向いた面を描きません。既定では両面を描きます。 |
| `useLight` | `boolean` | `true` | `forward`・`ui` などのフェーズで、ライトの uniform をシェーダーに渡すかどうかです。 |

## プロパティ

コンストラクタの `params` と同じ名前のプロパティ（`phase` を除く）を持ちます。値はいつでも書き換えられます。ただし、`vert`・`frag`・`defines` を書き換えたときは、`requestUpdate` を呼びます。

## メソッド

| メソッド | 説明 |
| --- | --- |
| `setVisibility( phase: MXP.MaterialRenderType[] ): void` | 描くフェーズを設定し直します。 |
| `requestUpdate(): void` | シェーダーを次に描くときにコンパイルし直します。`vert`・`frag`・`defines` を書き換えた後に呼びます。 |

## フェーズ

`phase` に入れたフェーズで、メッシュが描かれます。

| フェーズ | 描き方 |
| --- | --- |
| `deferred` | 不透明な面として描き、ライト・影・反射を付けます。ふつうのメッシュはこのフェーズで描きます。 |
| `shadowMap` | ライトから見た深度を描き、影を落とします。影を落とさないメッシュでは外します。 |
| `forward` | シェーダーが出した色で描きます。`deferred` の後に描きます。`transparent` を `true` にすると、背後と混ぜて描きます。 |
| `envMap` | 反射に使う環境マップにも描きます。空のように、ほかのメッシュに映したいものに入れます。 |
| `ui` | ポストエフェクトをかけた後の画面に、`forward` と同じシェーダーで重ねて描きます。 |

シェーダーは、描くフェーズごとに別々にコンパイルされます。そのとき、`deferred` では `IS_DEFERRED`、`forward`・`envMap`・`ui` では `IS_FORWARD`、`shadowMap` では `IS_DEPTH` が define されます。`#ifdef` でフェーズごとに処理を分けられます。

[軽量レンダラー](../../guide/lite-renderer)では、`deferred` のマテリアルを、ライトの計算までシェーダーの中で行って描きます。

## uniform

`uniforms` の値は `{ value, type }` の形です。`type` は次のどれかです。

- `'1f'`・`'2f'`・`'3f'`・`'4f'`・`'1fv'`・`'2fv'`・`'3fv'`・`'4fv'`（`float`・`vec2`〜`vec4`）
- `'1i'`・`'2i'`・`'3i'`・`'4i'`・`'1iv'`・`'2iv'`・`'3iv'`・`'4iv'`（`int`・`ivec2`〜`ivec4`、テクスチャ）
- `'Matrix2fv'`・`'Matrix3fv'`・`'Matrix4fv'`（`mat2`〜`mat4`）

`value` には、数値・真偽値・`MTP.Vector`・`MTP.Matrix`・テクスチャと、それらの配列を入れられます。`MTP.Vector` は、`type` の先頭の数字の数だけ要素を渡します。テクスチャは `type` を `'1i'` にします。

`value` は描くたびに読まれます。`material.uniforms.uWave.value = 0.3` のように書き換えると、次の描画に反映されます。`requestUpdate` を呼ぶ必要はありません。

`Engine` がすべてのマテリアルに渡す uniform（`uTime` など）は、[Engine](./engine#シェーダーに渡す値) を見てください。

## 動き

- シェーダーのソースの先頭には、`#version 300 es` と `precision highp float;` が付けられます。シェーダーのファイルには書きません。
- `Mesh` の `material` を設定しないときは、レンダラーの既定のマテリアルで描きます。
- WebGPU のレンダラーの `Material` は、シェーダーを WGSL で `wgsl` に渡すなど、コンストラクタの引数が異なります。

## 関連ページ

- [シェーダーを書く](../../guide/shader): `#include` の書き方と、シェーダーを保存して描画に反映する手順です。
- [マテリアルとライトを設定する](../../guide/material-light): エディタでマテリアルとライトを設定する手順です。
- [Mesh](../components/mesh): ジオメトリとマテリアルを組にして描くコンポーネントです。
- [Geometry](./geometry): マテリアルで描く頂点のデータを持つクラスです。
