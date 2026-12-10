# PostProcessPipeline

カメラのエンティティに付けて、レンダラーの後処理が終わった画像に、自分で書いたシェーダーのパスをかけるコンポーネントです。エディタには登録されていないので、コンポーネントのコードから付けます。

<OpenInEditor scene="post-user" />

このシーンでは、`Camera` に付いた `Finalize` コンポーネントが、`PostProcessPipeline` にレンズ歪み・色収差・周辺減光のパスを足しています。

## メソッド

| メソッド | 説明 |
| --- | --- |
| `add( ...params: MXP.PostProcessPipelinePassParam[] )` | パスを足します。足した順に実行します。 |
| `remove( param: MXP.PostProcessPipelinePassParam )` | `add` で渡したパスを外します。 |
| `rebuild()` | パスを作り直します。`add` で渡したオブジェクトの `frag` を書き換えたときや、`uniforms` にキーを足したときに呼びます。 |

## パスの設定

`add` には、次のキーを持つオブジェクトを渡します。

| キー | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `name` | 文字列 | なし | パスの名前です。プロファイラーに表示されます。 |
| `frag` | 文字列 | 入力をそのまま書き出すシェーダー | パスのフラグメントシェーダーです。 |
| `uniforms` | オブジェクト | なし | シェーダーへ渡す uniform です。キーは `uStrength` のように、`u` と大文字で始めます。 |
| `defines` | オブジェクト | なし | シェーダーの先頭に足す `#define` です。キーは大文字と `_` だけで書きます。 |
| `resolutionRatio` | 数値 | `1` | 画面の解像度に掛ける倍率です。`0.5` にすると、縦横半分の大きさで描きます。 |
| `passThrough` | 真偽値 | `false` | `true` にすると、このパスの出力を次のパスへ渡しません。次のパスは、このパスの前のパスの出力を受け取ります。 |

パスのシェーダーでは、次の値を使えます。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `uBackBuffer0` | `sampler2D` | 前のパスの出力です。最初のパスでは、レンダラーの後処理が終わった画像です。 |
| `vUv` | `vec2` | 画面の UV です。 |
| `uPPResolution` | `vec2` | このパスの描画先の大きさ（ピクセル）です。 |
| `uPPPixelSize` | `vec2` | このパスの描画先の1ピクセルの大きさ（`1.0 / uPPResolution`）です。 |

`uTime` などのほかの uniform は、[シェーダーを書く](../../guide/shader)のページにあります。

## 動き

- 最初のパスに渡る画像は、トーンマップ・FXAA までの後処理が終わったものです。
- `passThrough` ではないパスのうち、最後のパスの出力が画面に表示されます。
- エディタのビューポートでほかの視点から見ているときも、シーンを描く `Camera` のエンティティに付いた `PostProcessPipeline` のパスをかけます。
- `uniforms` に入れたオブジェクトの `value` を書き換えると、次の描画から書き換えた値を使います。`rebuild()` は要りません。
- 軽量レンダラー（`rendererType: "lite"`）では、パスをかけません。

::: warning 注意
player ビルドでは、`uniforms` と `defines` のキーのうち、上の表の形に合わないものは名前が変わります。名前が変わると、シェーダーに値が渡りません。
:::

## コードから使う

レンズ歪み・色収差・周辺減光のパスを足すコンポーネントです。カメラのエンティティに付けます。同じエンティティに `PostProcessPipeline` がまだ無ければ付けます。

```ts
// project/Resources/Components/PostProcess/Finalize/index.ts
import * as MXP from 'maxpower';

import finalizeFrag from './shaders/finalize.fs';

// レンズ歪み・色収差・周辺減光をかけるパスを、同じエンティティの PostProcessPipeline に足す
export class Finalize extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		let pipeline = this.entity.getComponent( MXP.PostProcessPipeline );

		if ( ! pipeline ) {

			pipeline = this.entity.addComponent( MXP.PostProcessPipeline );

		}

		const param: MXP.PostProcessPipelinePassParam = { name: 'finalize', frag: finalizeFrag };

		pipeline.add( param );

		// 同じ PostProcessPipeline にはほかのコンポーネントのパスも載るので、自分のパスだけを外す
		this.once( 'dispose', () => {

			pipeline.remove( param );

		} );

		if ( import.meta.hot ) {

			import.meta.hot.accept( './shaders/finalize.fs', ( module ) => {

				if ( module ) {

					param.frag = module.default;

				}

				pipeline.rebuild();

			} );

		}

	}

}
```

- コンポーネントを外したときに、`dispose` のイベントで自分のパスを `remove` します。`PostProcessPipeline` ごと外すと、同じエンティティのほかのコンポーネントが足したパスも消えます。
- `import.meta.hot` の節は、`finalize.fs` を保存したときに、`frag` を書き換えて `rebuild()` を呼びます。エディタを読み込み直さずに、シェーダーの変更が画面に反映されます。

```glsl
// project/Resources/Components/PostProcess/Finalize/shaders/finalize.fs
#include <module:common>
#include <module:random>
#include <module:noise_simplex>

uniform sampler2D uBackBuffer0;

in vec2 vUv;

layout (location = 0) out vec4 outColor;

vec2 lens_distortion(vec2 r, float alpha) {
    return r * (1.0 - alpha * dot(r, r));
}

void main( void ) {
	vec3 col = vec3( 0.0, 0.0, 0.0 );
	vec2 uv = vUv;
	vec2 cuv = uv - 0.5;
	float w = 0.05;

	float d;
	float s = 0.98; 

	#pragma loop_start 8
		d = -float( LOOP_INDEX ) / 8.0 * w;
        col.x += texture( uBackBuffer0, lens_distortion( cuv * s, d * 0.0 ) + 0.5 + vec2( (float( LOOP_INDEX ) / 8.0 - 0.5 ) * 0.002, 0.0 ) ).x;
        col.y += texture( uBackBuffer0, lens_distortion( cuv * s, d * 3.0 ) + 0.5 ).y;
        col.z += texture( uBackBuffer0, lens_distortion( cuv * s, d * 6.0 ) + 0.5 ).z;
	#pragma loop_end
	col.xyz /= 8.0;

	float len = length(cuv);
	col *= smoothstep( 1.2, 0.3, len );
	
	outColor = vec4( col, 1.0 );

}
```

::: info WebGPU
WebGPU では、パスのシェーダーを `frag` ではなく `wgsl` に WGSL で渡します。`rebuild()` はありません。WGSL のファイルを変えたときは、エディタを読み込み直します。
:::

## 関連ページ

- [ポストエフェクトをかける](../../guide/post-effect)
- [シェーダーを書く](../../guide/shader)
- [サンプル](../../samples/#ポストエフェクト): ポストエフェクトのシーンです。
