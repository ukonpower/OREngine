# 軽量レンダラーを使う

シーンのレンダラーを軽量レンダラーにすると、マテリアルのシェーダーの中でライト・影・環境光・トーンマップまでを計算し、画面へ直接描きます。描画が軽くなり、player ビルドに deferred とポストエフェクトのコードが含まれなくなります。

<OpenInEditor scene="renderer-lite" />

このシーンは、[マテリアルとライトを設定する](./material-light)のシーンと同じ球を、軽量レンダラーで描いています。

## 1. レンダラーを切り替える

Property パネルと同じ枠にある **Renderer** タブを押し、**Renderer** の `type` を `lite` にします。`deferred` に戻すと、ふつうのレンダラーで描きます。

- 切り替えると、エンジンとエディタが作り直されます。
- 種類はシーンごとに、シーンファイルの `"rendererType": "lite"` として保存されます。`deferred` のときは書かれません。
- エディタのデモでは切り替えられません。

## 2. シェーダーをライティングに対応させる

軽量レンダラーは、`phase` に `deferred` を入れたマテリアルを、そのシェーダーの中でライティングして描きます。シェーダーには、次のように `lite_h` と `lite_out` の part を入れます。

```glsl
#include <part:frag_h>
#include <module:common>
#include <part:lite_h>

uniform vec3 uColor;
uniform float uRoughness;

void main( void ) {

	#include <part:frag_in>

	outColor = vec4( uColor, 1.0 );
	outRoughness = uRoughness;

	#include <part:lite_out>
	#include <part:frag_out>

}
```

- `frag_h`・`module:common`・`lite_h` の順に include します。`frag_h` を module より前に置かないと、player ビルドでシェーダーの minify の後にコンパイルが失敗することがあります。
- `lite_out` は `frag_out` の直前に置きます。`outColor`・`outNormal`・`outRoughness`・`outMetallic`・`outEmission` の値からライティングします。
- `lite_h` と `lite_out` は、ふつうのレンダラーでは何もしません。同じシェーダーを、どちらのレンダラーのシーンでも使えます。
- `lite_out` を入れていないシェーダーは、`outColor` がそのまま画面に描かれます。
- `frag` を指定しない `Material` と、GLB から読み込んだマテリアルは、そのままライティングされます。

## ふつうのレンダラーとの違い

軽量レンダラーには、次のものがありません。

- SSAO・SSR・被写界深度・モーションブラー・ブルーム・光の筋などのポストエフェクト。使えるのは、露出（`pipeline/exposure/ev`）とトーンマップ（`pipeline/toneMap/enabled`・`pipeline/toneMap/type`）だけです。
- 環境マップ。面が周りから受ける光は、`sky/skyColor`・`sky/groundColor`・`sky/intensity` の2色を、面の向きで混ぜた色です。
- 背景の空。背景は黒で描かれます。
- `PostProcessPipeline` による自作のポストエフェクト。

くぼみを暗くするときは、SSAO の代わりに、シェーダーで計算した値を `lite_out` の前に `outOcclusion` へ入れます。1 で暗くならず、0 で真っ暗になります。

`phase` に `forward` を入れたマテリアルは、`outColor` がそのまま描かれ、トーンマップも掛かりません。背後の画面（`uDeferredTexture`）は読めません。

エディタでは輪郭のアンチエイリアスが効かないので、player ビルドとは輪郭の滑らかさが少し違います。

## player ビルド

player ビルドで焼き込むシーンの `rendererType` が `lite` なら、player ビルドは軽量レンダラーで作られます。deferred・ポストエフェクト・環境マップのコードとシェーダーは含まれません。

::: warning 注意
軽量レンダラーは WebGL のプロジェクトでだけ使えます。WebGPU のプロジェクトでは、`rendererType` が `lite` のシーンも、ふつうのレンダラーで描かれます。
:::

## 関連ページ

- [マテリアルとライトを設定する](./material-light): シェーダーで設定する面の値と、ライトの設定です。
- [ポストエフェクトをかける](./post-effect): ふつうのレンダラーのポストエフェクトです。
- [player ビルドを作る](./player-build): シーンを `out.html` に出力する手順です。
- [サンプル](../samples/#軽量レンダラー): 軽量レンダラーで描いたシーンです。
