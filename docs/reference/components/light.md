# Light

シーンを照らすライトのコンポーネントです。平行光（`directional`）とスポットライト（`spot`）があり、影を落とせます。

<OpenInEditor scene="light-spot" />

このシーンでは、`Spot` に、`lightType` が `spot` の `Light` が付いています。

## フィールド

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `lightType` | 選択 | `spot` | ライトの種類です。`directional`（平行光）か `spot`（スポットライト）を選びます。 |
| `color` | 色 | 白 | 光の色です。 |
| `intensity` | 数値 | `1` | 光の強さです。`directional` では照度（W/m²）、`spot` では放射束（W）で、Blender の Sun の Strength、Spot の Power と同じ単位です。 |
| `castShadow` | 真偽値 | `true` | 影を落とすかどうかです。 |
| `shadowMapSize` | 数値 | `1024` | シャドウマップの1辺のピクセル数です（1〜4096）。大きいほど影が細かくなり、描画は重くなります。WebGPU では、同じ種類のライトのうち最大の値に揃います。 |
| `angle` | 数値 | π/2（90°） | `spot` の光が広がる円錐の、頂点の角度です。 |
| `blend` | 数値 | `1` | `spot` の光の縁をぼかす幅です。`0` では縁がくっきりし、`1` では中心から縁へなだらかに暗くなります。 |
| `distance` | 数値 | `100` | `spot` の影を計算する範囲の、ライトから遠い側の端までの距離です。 |
| `near` | 数値 | `0.1` | `spot` の影を計算する範囲の、ライトに近い側の端までの距離です。 |
| `shadowDistance` | 数値 | `30` | `directional` の影を付ける範囲です。描いているカメラから、この距離までのものに影が付きます。 |

Property パネルには、`cameraType`・`fov`・`orthHeight`・`focus/fNumber` も表示されます。これらは `Camera` から引き継いだフィールドで、ライトの設定には使いません。既定値のまま使います。

## メソッド

| メソッド | 説明 |
| --- | --- |
| `lookAt( targetWorldPos: MTP.Vector )` | 光の向きを、ワールド座標の `targetWorldPos` の方へ向けます。 |

## 動き

- 光は、エンティティの -Y の方向へ進みます。`directional` では、エンティティの位置は明るさに関係せず、向きだけを使います。
- `spot` の光は、距離の2乗に反比例して弱まります。`distance` の先でも光は届きます。
- `spot` の `angle` を狭めても、照らされたところは明るくなりません。光が円錐の外に届かなくなるだけです。
- `enabled` が `false` のときや、エンティティが非表示のときは、照らしません。

## コードから使う

影のテクスチャの大きさは、フィールドではなく `shadowMapSize` で設定します。既定値は 1024×1024 です。ライトが最初に描画される前に設定します。後から変えても反映されません。

影のテクスチャを 2048×2048 にしたスポットライトを付けるコンポーネントです。

```ts
// project/Resources/Components/Lights/SpotRig/index.ts
import * as MXP from 'maxpower';

// 影の解像度を上げたスポットライトを付ける
export class SpotRig extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const light = this.entity.addComponent( MXP.Light );

		light.shadowMapSize.set( 2048, 2048 );

		light.setField( 'lightType', 'spot' );
		light.setField( 'angle', 0.9 );
		light.setField( 'blend', 0.3 );
		light.setField( 'intensity', 600 );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Light );

	}

}
```

フィールドの値は `setField` で設定します。`angle` や `distance` をプロパティに直接書き込むと、影の範囲が更新されません。

::: info WebGPU
WebGPU では、`shadowMapSize` を使いません。影のテクスチャは 1024×1024 で固定です。また、使えるライトは `directional` と `spot` がそれぞれ4つまでです。
:::

## 関連ページ

- [マテリアルとライトを設定する](../../guide/material-light)
- [キーフレームを打つ](../../guide/keyframe): `intensity` などにキーフレームを打つ手順です。
- [`BLidger`](../components/blidger): Blender から送ったライトの値を `Light` に設定します。
- [サンプル](../../samples/#ライト): ライトのシーンです。
