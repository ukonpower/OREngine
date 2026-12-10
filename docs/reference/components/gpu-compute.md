# GPUCompute

[`GPUComputePass`](../components/gpu-compute-pass) を順に実行して、GPU で計算を1回ずつ進めるクラスです。パーティクルの位置のように、前の結果から次の結果を求める計算に使います。コンポーネントではないので、コンポーネントのコードの中で作ります。

<OpenInEditor scene="compute" />

このシーンでは、`ComputeParticles` の箱の位置を、`GPUCompute` で計算しています。

## コンストラクタ

`new MXP.GPUCompute( { passes } )` で作ります。

| 引数 | 型 | 説明 |
| --- | --- | --- |
| `passes` | `MXP.GPUComputePass[]` | 実行するパスです。配列の順に実行します。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `compute( renderer: MXP.Renderer )` | `passes` を順に1回ずつ実行します。`updateImpl` の中で、`event.renderer` を渡して呼びます。 |
| `dispose()` | 使い終わったときに呼びます。 |

## 動き

- 計算は、`compute` を呼んだときだけ進みます。止めたいときは呼びません。
- `compute` を呼ぶたびに、各パスのシェーダーの `uDeltaTime` に、前に呼んだときからの経過時間（秒）が入ります。値は最大で 1/60 です。
- 同じ `GPUCompute` の後のパスで前のパスの結果を読む方法は、[`GPUComputePass`](../components/gpu-compute-pass) のページにあります。

## コードから使う

原点のまわりを回る8個の点を GPU で計算し、その位置に箱を描くコンポーネントです。1回の計算で、位置と速度の2枚のテクスチャを書きます。

```ts
// project/Resources/Components/Particles/Orbiters/index.ts
import * as MTP from 'mathpower';
import * as MXP from 'maxpower';
import { Engine } from 'orengine';

import orbitCompute from './shaders/orbit.glsl';
import particlesFrag from './shaders/particles.fs';
import particlesVert from './shaders/particles.vs';

const COUNT = 8;

// 原点のまわりを回る 8 個の点を GPU で計算し、箱を並べて描く
export class Orbiters extends MXP.Component {

	private _gpu: MXP.GPUCompute;
	private _delta: { value: number, type: '1f' };

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const engine = this.engine as Engine;

		this._delta = { value: 0, type: '1f' };

		// 1 回の計算で、COUNT x 1 のテクスチャ 2 枚（位置と速度）を書く
		const pass = new MXP.GPUComputePass( engine.renderer.backend, {
			name: 'orbiters',
			size: new MTP.Vector( COUNT, 1 ),
			dataLayerCount: 2,
			frag: orbitCompute,
			uniforms: { uDelta: this._delta },
		} );

		// 初期値。layer 0 が位置、layer 1 が速度
		pass.initTexture( ( layer, x ) => {

			const angle = x / COUNT * Math.PI * 2;

			if ( layer === 0 ) return [ Math.cos( angle ) * 1.4, 0, Math.sin( angle ) * 1.4, 0 ];

			return [ - Math.sin( angle ) * 2.5, x % 2 === 0 ? 0.8 : - 0.8, Math.cos( angle ) * 2.5, 0 ];

		} );

		this._gpu = new MXP.GPUCompute( { passes: [ pass ] } );

		// インスタンスごとに、計算のテクスチャで読む位置
		const geometry = new MXP.CubeGeometry( { width: 0.1, height: 0.1, depth: 0.1 } );
		const particleUv: number[] = [];

		for ( let i = 0; i < COUNT; i ++ ) {

			particleUv.push( ( i + 0.5 ) / COUNT, 0.5 );

		}

		geometry.setAttribute( 'particleUv', new Float32Array( particleUv ), 2, { instanceDivisor: 1 } );

		const material = new MXP.Material( {
			frag: particlesFrag,
			vert: particlesVert,
			uniforms: MXP.UniformsUtils.merge( {}, pass.outputUniforms ),
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ): void {

		this._delta.value = Math.min( event.timeDelta, 1 / 60 );

		this._gpu.compute( event.renderer as MXP.Renderer );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );
		this._gpu.dispose();

	}

}
```

- `GPUComputePass` には、`engine.renderer.backend` を渡します。
- `particleUv` は `instanceDivisor: 1` を付けた属性なので、箱は `COUNT` 個描かれます。
- マテリアルの `uniforms` に `pass.outputUniforms` を写すと、頂点シェーダーで計算の結果のテクスチャ（`uGPUSampler0`）を読めます。

計算のシェーダーです。前の計算の位置と速度を読み、原点へ引き寄せる力で速度を変えてから、位置を進めます。

```glsl
// project/Resources/Components/Particles/Orbiters/shaders/orbit.glsl
layout (location = 0) out vec4 outColor0;
layout (location = 1) out vec4 outColor1;

// 前の計算の位置と速度
uniform sampler2D uGPUSampler0;
uniform sampler2D uGPUSampler1;
// 1回の計算で進める秒
uniform float uDelta;

in vec2 vUv;

// 原点へ引き寄せる強さ
const float LEADER_STIFFNESS = 6.0;

void main( void ) {

	vec4 position = texture( uGPUSampler0, vUv );
	vec4 velocity = texture( uGPUSampler1, vUv );

	velocity.xyz -= position.xyz * LEADER_STIFFNESS * uDelta;
	position.xyz += velocity.xyz * uDelta;

	outColor0 = position;
	outColor1 = velocity;

}
```

箱を描く頂点シェーダーです。インスタンスごとの `particleUv` で計算の結果から位置を読み、箱を動かします。

```glsl
// project/Resources/Components/Particles/Orbiters/shaders/particles.vs
#include <module:common>
#include <part:vert_h>

layout ( location = 3 ) in vec2 particleUv;

uniform sampler2D uGPUSampler0;
uniform vec2 uGPUResolution;

out vec3 vColor;

// 色相 [0,1) を彩度・明度が最大の色にする
vec3 hueToRgb( float hue ) {

	vec3 k = abs( fract( hue + vec3( 0.0, 2.0 / 3.0, 1.0 / 3.0 ) ) * 6.0 - 3.0 ) - 1.0;

	return clamp( k, 0.0, 1.0 );

}

void main( void ) {

	#include <part:vert_in>

	outPos += texture( uGPUSampler0, particleUv ).xyz;

	vColor = hueToRgb( floor( particleUv.y * uGPUResolution.y ) / uGPUResolution.y ) * 0.8;

	#include <part:vert_out>

}
```

箱を描くフラグメントシェーダーです。

```glsl
// project/Resources/Components/Particles/Orbiters/shaders/particles.fs
#include <module:common>
#include <part:frag_h>

in vec3 vColor;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( vColor, 1.0 );
	outRoughness = 0.4;

	#include <part:frag_out>

}
```

::: info WebGPU
WebGPU の `GPUCompute` は、テクスチャではなく storage buffer に書く compute shader です。`new MXP.GPUCompute( renderer, { name, count, struct, wgsl } )` で作り、`GPUComputePass` は使いません。初期値は `init` で設定し、`compute()` は引数なしで呼びます。マテリアルからは、`storages` に渡して結果を読みます。
:::

## 関連ページ

- [`GPUComputePass`](../components/gpu-compute-pass)
- [`Mesh`](../components/mesh)
- [シェーダーを書く](../../guide/shader)
- [サンプル](../../samples/#GPU-の計算): GPU の計算のシーンです。
