# シェーダーを書く

`Material` に GLSL の頂点シェーダーとフラグメントシェーダーを渡すと、頂点の位置と面の色をシェーダーで決められます。シェーダーはファイルを保存するとすぐに反映され、エディタを読み込み直す必要はありません。

<OpenInEditor scene="shader" />

このシーンの `Sphere` には、下の手順で書く `WaveSphere` が付いています。頂点シェーダーで表面を波打たせ、フラグメントシェーダーで色を付けた球です。

## 1. シェーダーのファイルを置く

コンポーネントのディレクトリに `shaders/` を作り、頂点シェーダーを `.vs`、フラグメントシェーダーを `.fs` で置きます。

```text
project/Resources/Components/Objects/WaveSphere/
├── index.ts
└── shaders/
    ├── waveSphere.vs
    └── waveSphere.fs
```

頂点シェーダーは、法線の向きにノイズの分だけ頂点を動かします。

```glsl
// waveSphere.vs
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

フラグメントシェーダーは、`uColor` の色と、少しつやのある表面にします。

```glsl
// waveSphere.fs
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

`vert_in` と `frag_in` が変数に初期値を入れ、`vert_out` と `frag_out` がその変数を描画に使います。この間で変数を書き換えます。

## 2. Material に渡す

シェーダーのファイルを import し、`Material` の `vert` と `frag` に渡します。uniform の値は `uniforms` に渡します。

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
			vert: MXP.hotGet( 'waveSphereVert', waveSphereVert ),
			frag: MXP.hotGet( 'waveSphereFrag', waveSphereFrag ),
			uniforms: {
				uWave: { value: 0.1, type: '1f' },
				uColor: { value: new MTP.Vector( 0.2, 0.5, 1.0 ), type: '3fv' },
			},
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material: this.material } );

		this.field( 'wave', () => this.material.uniforms.uWave.value, ( v: number ) => this.material.uniforms.uWave.value = v, { step: 0.01, min: 0, max: 1 } );
		this.field( 'color', () => this.material.uniforms.uColor.value.getElm( 'vec3' ), ( v: number[] ) => this.material.uniforms.uColor.value.setFromArray( v ), { format: { type: 'color' } } );

		if ( import.meta.hot ) {

			import.meta.hot.accept( './shaders/waveSphere.vs', ( module ) => {

				if ( module ) {

					this.material.vert = MXP.hotUpdate( 'waveSphereVert', module.default );
					this.material.requestUpdate();

				}

			} );

			import.meta.hot.accept( './shaders/waveSphere.fs', ( module ) => {

				if ( module ) {

					this.material.frag = MXP.hotUpdate( 'waveSphereFrag', module.default );
					this.material.requestUpdate();

				}

			} );

		}

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

- `uniforms` のキーは、シェーダーの `uniform` の名前と同じにします。`value` を書き換えると、次の描画から反映されます。
- `type` は値の型です。`1f` は数値1つ、`3fv` は3要素のベクトル、`1i` はテクスチャです。
- `wave` と `color` のフィールドは、uniform の値を直接読み書きします。Property パネルで値を変えると、すぐに絵が変わります。
- `import.meta.hot` の部分は、シェーダーのファイルを保存したときに、エディタを読み込み直さずにシェーダーだけを差し替えるための記述です。書かなくても動きますが、保存のたびにエディタが読み込み直されます。`hotGet` と `hotUpdate` のキーは、プロジェクトの中で重ならない名前にします。

## 3. 保存して確かめる

`index.ts` を保存すると、エディタが読み込み直されます。エンティティに **Add Component** から **Objects › WaveSphere** を付けます。`.vs` や `.fs` を書き換えて保存すると、その場で絵が変わります。

シェーダーのコンパイルに失敗すると、ブラウザの開発者ツールのコンソールにエラーが表示されます。

## 書き換える変数

頂点シェーダーで書き換える変数です。

| 変数 | 型 | 初期値 |
| --- | --- | --- |
| `outPos` | `vec3` | 頂点の位置（ローカル座標） |
| `outNormal` | `vec3` | 頂点の法線 |
| `outUv` | `vec2` | 頂点の UV |

フラグメントシェーダーで書き換える変数です。

| 変数 | 型 | 初期値 | 中身 |
| --- | --- | --- | --- |
| `outColor` | `vec4` | `vec4( 1.0 )` | 面の色です。`forward` で描くときは、これがそのまま画面の色になります。 |
| `outRoughness` | `float` | `0.5` | 表面の粗さです。 |
| `outMetallic` | `float` | `0.0` | 金属らしさです。 |
| `outEmission` | `vec3` | `vec3( 0.0 )` | 発光の色です。1 より大きい値も使えます。 |
| `outNormal` | `vec3` | 補間した法線 | ワールド座標の法線です。 |
| `outPos` | `vec3` | 補間した位置 | ワールド座標の位置です。深度もここから決まります。 |

## シェーダーで使える値

`vert_h` と `frag_h` に、次の uniform と varying の宣言が含まれています。自分で宣言し直さずに使います。

| 名前 | 中身 |
| --- | --- |
| `uTime` | タイムラインの時刻（秒）です。再生中だけ進みます。 |
| `uTimeE` | エンジンが動き始めてからの時間（秒）です。停止中も進みます。 |
| `uTimeF` / `uTimeEF` | `uTime` / `uTimeE` の小数部です。 |
| `uResolution` | 描画の解像度です。 |
| `vUv` / `vNormal` / `vPos` | フラグメントシェーダーに渡る UV・法線・位置です。 |

64KB intro の動きは `uTime` から決めると、タイムラインのどの時刻へ移っても同じ絵になります。このページの例は、停止中も動いて見えるように `uTimeE` を使っています。

## include

`#include <module:名前>` で関数と定数を、`#include <part:名前>` でシェーダーの部品を読み込みます。module は、1つのシェーダーに何回書いても1回だけ読み込まれます。

| include | 中身 |
| --- | --- |
| `<module:common>` | `PI` などの定数・`saturate`・イージング・`hsv2rgb` |
| `<module:noise_simplex>` | `noiseSimplex( vec3 )` / `noiseSimplex( vec4 )` |
| `<module:noise_value>` | `noiseValue( vec3 )` / `fbm( vec3 )` |
| `<module:noise_cyclic>` | `noiseCyc( vec3 )` |
| `<module:random>` | `random( vec2 )` / `hash( vec3 )` |
| `<module:rotate>` | `rotate( float )`（2次元の回転行列） |
| `<module:sdf>` | `sdSphere` や `sdBox` などの距離関数 |

存在しない名前を include すると、ビルドがエラーで止まります。

## player ビルドで壊れない書き方

シェーダーは、エディタで動かすときも player ビルドと同じく、shader_minifier で短く書き換えてから使われます。書き換えで壊れる書き方があるので、次の点を守ります。

::: warning 注意
- uniform の名前は `uWave` のように、`u` と大文字で始めます。player ビルドでは、この形の名前だけが短い名前への書き換えから外れます。ほかの形の名前は、TypeScript 側の `uniforms` のキーと食い違い、値が渡らなくなります。
- uniform を引数に渡して module の関数を呼ぶときは、その uniform の宣言を module の include より前に書きます。後ろに書くと、書き換えた後のシェーダーのコンパイルに失敗します。
- シェーダーの中に `//[` と `//]` を書かないでください。shader_minifier の命令として扱われ、名前の書き換えが食い違います。
:::

## GPU で計算する

パーティクルの位置のように、毎フレーム GPU で計算して次のフレームへ引き継ぐ値は、[`GPUCompute`](../reference/components/gpu-compute) で扱います。計算はフラグメントシェーダーで書き、結果はテクスチャとして描画のシェーダーへ渡します。[サンプル](../samples/#GPU-の計算)の compute のシーンが、この形で動いています。

## WebGPU で書く

WebGPU のプロジェクトでは、シェーダーを WGSL で書きます。GLSL との違いは次のとおりです。

| 項目 | WebGL（GLSL） | WebGPU（WGSL） |
| --- | --- | --- |
| import | `import * as MXP from 'maxpower'` | `import * as MXP from 'maxpower/webgpu'` |
| ファイル | `.vs` と `.fs` | `.wgsl` 1つ |
| `Material` に渡す引数 | `vert` と `frag` | `wgsl` |
| 頂点を動かさないとき | `vert` を省く | `MXP.standardVertexWgsl` を前に連結する |
| uniform の読み方 | `uniform` で宣言した名前 | `material.<キー>` |
| 時刻 | `uTime` | `frame.uTime` |
| 保存してすぐ反映する | `hotUpdate` して `requestUpdate()` | `wgsl` を差し替えて `MXP.requestShaderReload()` |

## 関連ページ

- [コンポーネントを作成する](./component): シェーダーを使うコンポーネントの書き方です。
- [`Material`](../reference/api/material): `Material` の引数と、`phase` の種類のリファレンスです。
- [ポストエフェクトをかける](./post-effect): 画面全体にかけるシェーダーの書き方です。
- [サイズを減らす](./reduce-size): player ビルドの大きさを減らす書き方です。
