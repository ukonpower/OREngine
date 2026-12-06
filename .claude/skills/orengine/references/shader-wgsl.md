# WGSL シェーダーガイド（WebGPU バックエンド）

WebGL のプロジェクトでは読まない（`shader-glsl.md` を読む）。パスの書き方は SKILL.md の「最初に」を参照。

実物: `demo-webgpu/Resources/Components/Samples/*/*/shaders/*.wgsl`、ORShorts の `project/Resources/Components/Objects/Skybox/shaders/skybox.wgsl`。

## 仕組み

1マテリアル = 1つの WGSL。Material の `wgsl` に渡した本体の**先頭に、宣言部をエンジンが自動で前置**して完成形を作る（`packages/maxpower/webgpu/backend/Bindings/index.ts` の `buildShaderSource`）。本体に書くのは entry point と自分の関数だけ。

```ts
import fragWgsl from './shaders/main.wgsl';

const material = new MXP.Material( {
	name: 'MyVisual',
	phase: [ 'shadowMap', 'deferred' ],
	wgsl: MXP.standardVertexWgsl + fragWgsl,
} );
```

- `MXP.standardVertexWgsl` は頂点を動かさない標準の `vsMain`（`packages/maxpower/webgpu/Material/shaders/standardVertex.wgsl`）。頂点を動かさないならこれを前に連結し、フラグメントだけ書く
- `wgsl` を省略すると `packages/maxpower/webgpu/Material/shaders/basic.wgsl`（既定マテリアル）で描かれる

## entry point と phase

`phase` に入れたパスごとに、決まった名前の関数が使われる。**入れた phase の entry point が無いとパイプラインの作成に失敗する**。

| phase | 使う entry point | 戻り値 |
|---|---|---|
| 共通 | `@vertex fn vsMain( input: VertexInput ) -> VertexOutput` | |
| `deferred` | `@fragment fn fsDeferred( input: VertexOutput ) -> GBufferOutput` | `packGBuffer( input, surface )` |
| `forward` / `envMap` | `@fragment fn fsForward( input: VertexOutput ) -> @location(0) vec4f` | 色（forward は Material の `transparent: true` ならアルファブレンドで重なり、不透明なら上書きする） |
| `shadowMap` | `vsMain` だけ（深度を書く） | |

- `fsForward` は上のシグネチャどおりに書く。エンジンがこの宣言を探して別名に書き換え、forward 用の entry point を生成するため（引数名は自由）
- レイマーチのように面と実体の深度がずれる形は、`fsDeferred` の戻り値を `GBufferDepthOutput`（`withDepth( g, depth )` で作る）にし、影用に `fsShadow` を定義して `@builtin(frag_depth)` を返す。詳しくは `Bindings/index.ts` の該当コメントと `Material/index.ts` の `hasShadowFragment`

## deferred の書き方（Surface）

`demo-webgpu/Resources/Components/Samples/Objects/OREngineLogo/shaders/main.wgsl`:

```wgsl
#include <module:noise>

@fragment
fn fsDeferred( input: VertexOutput ) -> GBufferOutput {

	var surface = defaultSurface( input );

	let vNoise = noiseValue( vec3f( frame.uTimeE * 8.0 ) );

	let orPart = step( input.worldPosition.x, - 0.2 );
	let flash = ( 1.0 - smoothstep( 0.0, 0.3, vNoise ) ) * orPart;

	surface.albedo = vec3f( 1.0 );
	surface.emission = vec3f( ( 1.0 - flash * 0.7 ) * 3.0 );
	surface.roughness = 0.3;

	return packGBuffer( input, surface );

}
```

`defaultSurface( input )` で土台を作り、フィールドを書き換えて `packGBuffer` で返す。`Surface` の定義は `packages/maxpower/webgpu/backend/Bindings/shaders/gbuffer.wgsl`:

| フィールド | 型 | 初期値 |
|---|---|---|
| `albedo` | vec3f | `vec3f( 0.8 )` |
| `normal` | vec3f | `normalize( input.normal )`（ワールド法線） |
| `roughness` | f32 | `0.5` |
| `metallic` | f32 | `0.0` |
| `emission` | vec3f | `vec3f( 0.0 )` |
| `envIntensity` | f32 | `1.0` |
| `sss` | f32 | `0.0`（SSS の強さ 0〜1。albedo.w に入り、レンダラーの `pipeline/sss/enabled` が true のときだけ効く） |
| `transmission` | f32 | `0.0`（葉・紙のような薄い面が、裏から当たった光を通す割合 0〜1。拡散のうち 1 − transmission を表へ返し、transmission ぶんは裏から抜けてきた光として面の色に染めて出す。material.z に入る。裏から見た面では法線を見ている側へ向けておく） |

## forward でライトを当てる

`fsForward` でも deferred と同じライト・影・環境マップを当てられる。`#include <module:lighting>` して、シェーディングパスと同じ関数を呼ぶ（`demo-webgpu` の `Samples/Objects/Shape/shaders/shape.wgsl`）:

```wgsl
#include <module:lighting>

@fragment
fn fsForward( input: VertexOutput ) -> @location(0) vec4f {

	let normal = normalize( input.normal );
	let viewDir = viewDirection( input.worldPosition );
	let info = surfaceInfo( vec3f( 0.8 ), 0.4, 0.0, 1.0, 0.0 );	// albedo / roughness / metallic / envIntensity / transmission

	// directional / spot の直接光と影
	let direct = directLighting( input.worldPosition, normal, viewDir, info );

	// 環境光。SSR は forward の面に当たらないので、当たりの色と割合は 0 で渡す
	let lit = envLighting( normal, viewDir, info, direct, vec3f( 0.0 ), 0.0 );

	return vec4f( lit.diffuse + lit.specular, 1.0 );

}
```

- 使えるのは forward 系（`fsForward`。`envMap` phase も含む）だけ。SSAO と光の筋は forward には掛からない（WebGL と同じ）
- `envMap` phase では、directional のシャドウマップは前に描いたビューの範囲のものを読む
- `<module:lighting>` は `PI` / `fresnel` / `SurfaceInfo` / `Reflectance` なども宣言するので、本体で同じ名前を宣言しない（WGSL は同じ名前を2回宣言できない）

## 前置される名前

本体から使える名前。定義は `Bindings/index.ts`（`FRAME_FIELDS` / `OBJECT_FIELDS`）と `Bindings/shaders/vertexOutput.wgsl`。

| 名前 | 中身 |
|---|---|
| `VertexInput` | 頂点属性。`position` / `normal` / `uv` の3つだけで、独自の属性は足せない（`backend/GeometryBuffer` の `ATTRIBUTES`） |
| `VertexOutput` | `position`（clip）/ `normal`（ワールド）/ `uv` / `worldPosition` / `positionPrev`（同じ点の前フレームの clip） |
| `frame.<名前>` | `uTime`（タイムラインの秒）/ `uTimeE`（エンジン起動からの秒）/ `uTimeF` / `uTimeEF` / `uTimePrev`（前フレームを描いたときの `uTime`。一時停止中は `uTime` と同じ）/ `uDeltaTime` / `uResolution` / `uAspectRatio` / `uCameraPosition` / `uCameraNear` / `uCameraFar` / カメラの行列 |
| `object.<名前>` | `uModelMatrix` / `uNormalMatrix` / `uModelMatrixPrev` |
| `material.<名前>` | Material の `uniforms` に渡したもの（`component-development.md` の「uniform」） |
| `defaultSurface` / `packGBuffer` / `GBufferOutput` | deferred 用 |
| `projectPrev( worldPositionPrev )` | 前フレームのワールド座標を前フレームのカメラで射影する。`positionPrev` に入れる |
| `refractionTexture` / `refractionSampler` / `envMap` / `envMapSampler` / `lights` / `directionalShadowMap` / `spotShadowMap` / `sampleShadow` | forward 系（`fsForward`）専用の group3。`fsDeferred` から参照するとパイプライン作成に失敗する。ライティングは `<module:lighting>` の関数で当てる（上の「forward でライトを当てる」）。`refractionTexture` は forward パス開始時のシーンの写しで、先に描かれた forward も背後に含めたいときは Material の `readsScene: true` で描く直前に写し直す |

`frame` / `object` / `material` は GLSL と違い構造体のメンバーなので、`uTime` ではなく `frame.uTime` と書く。

外から名前を与えるシェーダーは、冒頭コメントに前置される名前を書いておく（demo の慣習）:

```wgsl
// 前置される宣言: VertexOutput / frame（Bindings）
```

## 頂点を動かす（独自の vsMain）

`standardVertexWgsl` を連結せず、自分で `vsMain` を書く。`VertexOutput` のメンバーをすべて埋める。書き方は `standardVertex.wgsl` と `demo-webgpu` の `Samples/Particles/YakiSoba/shaders/yakiSoba.wgsl`（`@builtin(instance_index)` でインスタンスごとに位置を変える例）を読む。

`positionPrev` には、同じ頂点を前フレームの状態で置いた位置を `projectPrev( worldPositionPrev )` で入れる。画面上の移動量（gBuffer の velocity）はフラグメントでこれと今の画素から出され（`gbuffer.wgsl` の `screenVelocity`）、モーションブラーと SSR の再投影が読む。0 のままだとカメラが動いても移動量 0 になり、SSR の反射がずれる。前フレームの状態の作り方:

- エンティティの変形: `object.uModelMatrixPrev` を掛ける
- 時刻で動かす頂点: 同じ式を `frame.uTimePrev` でもう一度計算する（`demo-webgpu` の `VaryingCubes`）。周期で折り返して飛ぶフレームは、今と同じ時刻にして動かなかったことにする
- GPUCompute で動かす頂点: Material の `storages` に `gpu.prev`（1つ前の計算結果）も渡し、同じ頂点をそれで組み直す。毎フレーム `compute()` する前提
- フラグメントで面の位置を決める（レイマーチ等）: `packGBuffer` に渡す入力の `positionPrev` を `projectPrev( 当たった点 )` で上書きする（カメラの動きだけが乗る）
- 筋などで動きのぶれを自前で描いたもの: `positionPrev = position` にしてモーションブラーに乗せない

## include

同じファイルは1回だけ展開される。

- `#include "./相対パス.wgsl"` — 近くのファイルへの分割
- `#include <module:名前>` — `<projectDir>/Resources/shaders/名前.wgsl` → エンジンの `packages/maxpower/webgpu/shaderModules/名前.wgsl` の順に探す（同名ならプロジェクト側が勝つ）。ファイルを置くだけで使える（登録は不要）。見つからなければビルドエラー

エンジン側の WGSL モジュールは `<module:sky>`（`skyPosition( input.normal )` — 空の模様用の仮想ワールド座標）、`<module:view>`（`viewDirection( position )` / `isBackground( position )`）、`<module:lighting>`（`surfaceInfo` / `directLighting` / `envLighting` / `sampleEnvMap`。forward 系専用。view も読み込む）。ノイズ等はプロジェクトの `Resources/shaders/` に自分で置く（`demo-webgpu/Resources/shaders/noise.wgsl` に `noiseValue` / `noiseFbm` / `rotate2d` がある）。

## HMR

`.wgsl` を import したコンポーネントで `import.meta.hot.accept` し、`material.wgsl` を差し替えて `MXP.requestShaderReload()` を呼ぶ（`component-development.md` の「シェーダーの HMR」）。`standardVertexWgsl` を連結しているなら、差し替え時も同じく連結する。

## 確認

- WGSL のコンパイルエラー・パイプライン作成の失敗は `npx orengine-cli errors` の **`gpu`** に出る（`shader` は GLSL 用）
- WGSL は minify されない（shader_minifier は GLSL 専用）
