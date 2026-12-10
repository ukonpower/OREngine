# GPUComputePass

[`GPUCompute`](../components/gpu-compute) で実行する、1つ分の計算です。フラグメントシェーダーでテクスチャの各ピクセルに値を書き、次の計算でその値を読みます。テクスチャの1ピクセルが、パーティクル1つのような計算の要素1つにあたります。コンポーネントではないので、コンポーネントのコードの中で作ります。

<OpenInEditor scene="compute" />

このシーンの `ComputeParticles` は、群れの先頭の位置と、先頭を追う粒の位置を、2つの `GPUComputePass` で計算しています。

## コンストラクタ

`new MXP.GPUComputePass( backend, param )` で作ります。`backend` には、`( this.engine as Engine ).renderer.backend` を渡します（`Engine` は `orengine` から import します）。

`param` には、次のキーを持つオブジェクトを渡します。

| キー | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `size` | `MTP.Vector` | なし | テクスチャの幅と高さです。幅×高さが、計算する要素の数になります。 |
| `dataLayerCount` | 数値 | なし | 1つの要素に使うテクスチャの枚数です。位置と速度を持つなら `2` にします。 |
| `frag` | 文字列 | なし | 計算のフラグメントシェーダーです。 |
| `name` | 文字列 | なし | パスの名前です。プロファイラーに表示されます。 |
| `uniforms` | オブジェクト | なし | シェーダーへ渡す uniform です。キーは `uDelta` のように、`u` と大文字で始めます。ほかの形のキーは、player ビルドで名前が変わり、シェーダーに値が渡りません。 |
| `textureParam` | オブジェクト | 32bit 浮動小数の RGBA | テクスチャの設定です。既定では、テクスチャを読むときに補間しません。 |

## プロパティ

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `outputUniforms` | オブジェクト | 計算の結果のテクスチャ（`uGPUSampler0` から `dataLayerCount` 枚）と、テクスチャの大きさ（`uGPUResolution`）の uniform です。マテリアルやほかのパスの `uniforms` に入れると、結果を読めます。 |
| `frag` | 文字列 | 計算のフラグメントシェーダーです。書き換えたら `requestUpdate()` を呼びます。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `initTexture( cb: ( layer: number, x: number, y: number ) => number[] )` | 次の計算で読むテクスチャに、初期値を書きます。`cb` は、テクスチャの1枚ごと・ピクセルごとに呼ばれ、そのピクセルの RGBA の4つの値を返します。`layer` は何枚目のテクスチャかです。 |
| `requestUpdate()` | シェーダーを作り直します。 |

## シェーダーで使える値

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `uGPUSampler0`、`uGPUSampler1`、… | `sampler2D` | 前の計算の結果です。`dataLayerCount` 枚あります。 |
| `uGPUResolution` | `vec2` | テクスチャの大きさです。 |
| `uDeltaTime` | `float` | 前の計算からの経過時間（秒）です。値は最大で 1/60 です。 |
| `vUv` | `vec2` | 今計算しているピクセルの中心の UV です。 |

結果は、`layout (location = 0) out vec4` から `dataLayerCount` 個の出力に書きます。`location` の番号が、`uGPUSampler` の番号と対応します。

位置と速度の2枚のテクスチャを読み、原点へ引き寄せる力で速度を変えてから、位置を進めるシェーダーです。`uDelta` は、`uniforms` で渡した値です。

```glsl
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

このシェーダーを使うコンポーネントの全体は、[`GPUCompute`](../components/gpu-compute) のページにあります。

## 動き

- テクスチャを読む側と書く側の2組持ち、計算のたびに入れ替えます。
- `outputUniforms` の値は、計算のたびに、書いたばかりのテクスチャへ差し替わります。同じ `GPUCompute` の後のパスの `uniforms` に、前のパスの `outputUniforms.uGPUSampler0` を入れると、同じ回に前のパスが書いた結果を読めます。
- `initTexture` で書いた値は、次の計算で `uGPUSampler0` などから読まれます。計算の途中で呼ぶと、状態を初期値に戻せます。

::: info WebGPU
WebGPU には `GPUComputePass` がありません。WebGPU の `GPUCompute` は、計算を1つずつ `GPUCompute` として作ります。
:::

## 関連ページ

- [`GPUCompute`](../components/gpu-compute)
- [シェーダーを書く](../../guide/shader)
- [サンプル](../../samples/#GPU-の計算): GPU の計算のシーンです。
