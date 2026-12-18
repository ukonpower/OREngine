# ポストエフェクトをかける

描いた画面に、露出・トーンマップ・ブルーム・被写界深度などのポストエフェクトをかけます。レンダラーのポストエフェクトは Renderer パネルで切り替え、自作のポストエフェクトは `PostProcessPipeline` で足します。

<OpenInEditor scene="post-user" />

このシーンでは、`Camera` に付けた `Finalize` コンポーネントが、自作のポストエフェクトでレンズの歪み・色収差・周辺減光をかけています。

## 1. Renderer パネルを開く

Property パネルと同じ枠にある **Renderer** タブを押します。**Pipeline** に、レンダラーのポストエフェクトの設定が並びます。設定はシーンごとに、シーンファイルの `renderer` に保存されます。

## 2. 露出を変える

**Pipeline** の `exposure/ev` を `1` にします。画面が2倍の明るさになります。`-1` にすると、半分の明るさになります。

## 3. 露出を自動で合わせる

`exposure/auto` をオンにします。画面の明るさを測り、平均が中間の明るさになるように露出を合わせます。明るさが変わると、再生中は時間をかけて露出が追いつきます。

- `exposure/speedUp` / `exposure/speedDown`: 追いつく速さ（EV/秒）です。画面が明るくなったときは `speedUp`、暗くなったときは `speedDown` の速さで露出が変わります。目標まで 1.5 EV 以内に近づくと、だんだん遅くなって止まります。
- `exposure/min` / `exposure/max`: 自動で決める露出（EV）の範囲です。暗い場面を明るくしすぎないときは `min` を上げます。
- `exposure/ev`: 自動のときは、自動で決めた露出に足す補正になります。

軽量レンダラーでは使えません。

## 4. トーンマップを切り替える

`toneMap/type` を `agx` にします。明るい所の色の残り方が変わります。`aces`・`agx`・`neutral` の3つから選べます。

## 5. 自作のポストエフェクトを足す

次のコンポーネントは、画面の端を暗くするポストエフェクトを足します。シーンのカメラのエンティティに付けて使います。

```ts
// project/Resources/Components/PostProcess/Vignette/index.ts
import * as MXP from 'maxpower';

import vignetteFrag from './shaders/vignette.fs';

// 画面の端を暗くするポストエフェクト。カメラのエンティティに付ける
export class Vignette extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		let pipeline = this.entity.getComponent( MXP.PostProcessPipeline );

		if ( ! pipeline ) {

			pipeline = this.entity.addComponent( MXP.PostProcessPipeline );

		}

		const pass: MXP.PostProcessPipelinePassParam = { name: 'vignette', frag: vignetteFrag };

		pipeline.add( pass );

		this.once( 'dispose', () => {

			pipeline.remove( pass );

		} );

	}

}
```

```glsl
// project/Resources/Components/PostProcess/Vignette/shaders/vignette.fs
#include <module:common>

uniform sampler2D uBackBuffer0;

layout (location = 0) out vec4 outColor;

in vec2 vUv;

void main( void ) {

	vec3 col = texture( uBackBuffer0, vUv ).xyz;

	float len = length( vUv - 0.5 );
	col *= smoothstep( 1.2, 0.3, len );

	outColor = vec4( col, 1.0 );

}
```

ファイルを保存した後、Hierarchy パネルでシーンのカメラのエンティティを選び、Property パネルの **Add Component** から **PostProcess › Vignette** を選ぶと、画面の端が暗くなります。

- `PostProcessPipeline` に `add` したパスは、レンダラーのポストエフェクト（トーンマップ・ブルーム・FXAA）がすべて終わった後に、`add` した順に描かれます。最後のパスの結果が画面に表示されます。
- `uBackBuffer0` は、1つ前のパスの結果です。最初のパスでは、レンダラーのポストエフェクトを終えた画面です。
- `vUv` は画面の座標（0〜1）です。`uTime`（タイムラインの時刻の秒）と `uResolution`（画面の大きさ）も、宣言すれば読めます。
- パスに値を渡すときは、`{ name: 'vignette', frag: vignetteFrag, uniforms: { uStrength: { value: 1, type: "1f" } } }` のように `uniforms` を書きます。
- 1つのエンティティの `PostProcessPipeline` には、ほかのコンポーネントもパスを足せます。外すときは、自分が足したパスだけを `remove` します。

## レンダラーのポストエフェクトの設定

| 設定 | 既定値 | 説明 |
| --- | --- | --- |
| `exposure/ev` | 0 | 露出です。明るさを 2^ev 倍にします。トーンマップを無効にしても掛かります。 |
| `exposure/auto` | 無効 | 自動露出です。画面の明るさの平均が中間の明るさになるように露出を合わせます。 |
| `exposure/speedUp` | 3 | 画面が明るくなったときに、自動露出が追いつく速さ（EV/秒）です。 |
| `exposure/speedDown` | 1 | 画面が暗くなったときに、自動露出が追いつく速さ（EV/秒）です。 |
| `exposure/min` / `exposure/max` | -6 / 6 | 自動露出が決める露出（EV）の範囲です。 |
| `toneMap/enabled` | 有効 | 明るさを画面に表示できる範囲に収めます。 |
| `toneMap/type` | `aces` | トーンマップの式です。`aces`・`agx`・`neutral` から選びます。 |
| `bloom/enabled` | 有効 | 明るい所の光をにじませます。 |
| `bloom/threshold` | 1 | 露出を掛けた後の明るさがこの値を超えた所を、にじませます。 |
| `bloom/brightness` | 0.1 | にじませる光の強さです。 |
| `dof/enabled` | 有効 | 被写界深度です。ピントの合っていない所をぼかします。 |
| `ssao/enabled` | 有効 | 物の隙間やくぼみを暗くします。 |
| `ssr/enabled` | 有効 | 画面に映っている物を、粗さの低い面に映り込ませます。 |
| `lightShaft/enabled` | 有効 | ライトの光の筋を描きます。 |
| `motionBlur/enabled` | 有効 | 動いている物をぶらします。 |
| `motionBlur/power` | 1 | ぶれの長さの倍率です。 |

ポストエフェクトは、露出 → 被写界深度・モーションブラー → ブルーム → トーンマップ → FXAA の順にかかります。トーンマップより前は、1 を超える明るさを残したまま処理します。

**Sky** の `sky/skyColor`・`sky/groundColor`・`sky/intensity` は、空と環境マップの色です。[マテリアルとライトを設定する](./material-light#環境マップ)で説明しています。

## 被写界深度のピント

被写界深度のピントは、シーンのカメラの `Camera` コンポーネントの `focus` で設定します。

| フィールド | 説明 |
| --- | --- |
| `focus/mode` | ピントの合わせ方です。`auto` は画面の中心の物、`target` は `focus/target` のエンティティ、`manual` は `focus/distance` の距離に合わせます。 |
| `focus/target` | `focus/mode` が `target` のときに、ピントを合わせるエンティティです。 |
| `focus/distance` | `focus/mode` が `manual` のときの、ピントを合わせる距離です。 |
| `focus/speed` | ピントが目標の距離へ寄る速さです。 |
| `focus/fNumber` | 絞りの値です。小さいほど、ピントの合っていない所が大きくぼけます。 |

::: warning 注意
`PostProcessPipeline` は、軽量レンダラー（`rendererType` が `lite` のシーン）では使えません。軽量レンダラーのポストエフェクトは、露出とトーンマップだけです。
:::

## 関連ページ

- [PostProcessPipeline](../reference/components/post-process-pipeline): 自作のポストエフェクトを足すコンポーネントのメソッドです。
- [Camera](../reference/components/camera): 被写界深度のピントを含む、カメラのフィールドです。
- [軽量レンダラーを使う](./lite-renderer): ポストエフェクトを持たない軽量のレンダラーです。
- [サンプル](../samples/#ポストエフェクト): ポストエフェクトを1つずつ有効にしたシーンです。
