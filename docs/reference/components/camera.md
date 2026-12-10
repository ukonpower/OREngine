# Camera

シーンを描く視点を決めるコンポーネントです。投影の種類・画角・描く範囲と、被写界深度のピントを設定します。

<OpenInEditor scene="camera-orthographic" />

このシーンでは、`Camera` の `cameraType` が `orthographic`、`orthHeight` が `4` になっています。

## フィールド

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `cameraType` | 選択 | `perspective` | 投影の種類です。`perspective`（透視投影）か `orthographic`（平行投影）を選びます。 |
| `fov` | 数値 | `50` | `perspective` のときの、縦方向の画角です。単位は度です。 |
| `near` | 数値 | `0.1` | 描く範囲の、カメラに近い側の端までの距離です。 |
| `far` | 数値 | `1000` | 描く範囲の、カメラから遠い側の端までの距離です。 |
| `orthHeight` | 数値 | `1` | `orthographic` のときに映る、縦方向の幅です。横方向の幅は、画面の縦横比から決まります。 |
| `focus/mode` | 選択 | `auto` | ピントを合わせる距離の決め方です。`auto` は画面の中心に映っているものまでの距離、`target` は `focus/target` のエンティティまでの距離、`manual` は `focus/distance` の値を使います。WebGL では、`auto` は `target` と同じ動きになります。 |
| `focus/target` | エンティティ | なし | `focus/mode` が `target` のときに、ピントを合わせるエンティティです。 |
| `focus/distance` | 数値 | `5` | `focus/mode` が `manual` のときの、ピントを合わせる距離です。 |
| `focus/speed` | 数値 | `8` | ピントが目標の距離へ近づく速さです。大きいほど早く合います。`0` 以下にすると、すぐに合います。 |
| `focus/fNumber` | 数値 | `0.3` | 絞りの値です。小さいほど、ピントの外が大きくぼけます。 |

## 動き

- カメラは、エンティティの -Z の方向を向きます。
- シーンに `Camera` が複数あるときは、Hierarchy パネルで上にある `Camera` から描きます。
- 画面の縦横比は、描画先の大きさから毎フレーム決まります。
- `focus/*` のフィールドは、レンダラーの `pipeline/dof/enabled` が `true` のときの被写界深度に使います。
- ピントの距離は、カメラの向いている方向に測った奥行きです。`focus/target` のエンティティがカメラの正面から外れていても、そのエンティティと同じ奥行きのものにピントが合います。
- `focus/mode` が `auto` か `target` で、`focus/target` を設定していないときは、ピントの距離が変わりません。

## コードから使う

コードから `cameraType`・`fov`・`near`・`far`・`orthHeight` を書き換えたときは、`needsUpdateProjectionMatrix` を `true` にします。`true` にしないと、書き換えた値が描画に使われません。

タイムラインの時刻に合わせて `fov` を変えるコンポーネントです。`Camera` と同じエンティティに付けます。

```ts
// project/Resources/Components/Camera/FovWave/index.ts
import * as MXP from 'maxpower';

// タイムラインの時刻に合わせて、Camera の fov を 30 から 60 の間で変える
export class FovWave extends MXP.Component {

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		const camera = this.entity.getComponent( MXP.Camera );

		if ( ! camera ) return;

		camera.fov = 45 + Math.sin( event.timeCode ) * 15;
		camera.needsUpdateProjectionMatrix = true;

	}

}
```

::: info WebGPU
WebGPU では、`focus/mode` の `auto` は、画面の中心に映っているものまでの距離にピントを合わせます。画面の中心に何も描かれていないときは、`focus/target` のエンティティまでの距離を使います。
:::

## 関連ページ

- [`LookAt`](../components/look-at): カメラを被写体へ向けます。
- [`OrbitControls`](../components/orbit-controls)
- [`CameraOrbitAnim`](../components/camera-orbit-anim)
- [`CameraShake`](../components/camera-shake)
- [ポストエフェクトをかける](../../guide/post-effect): 被写界深度などのポストエフェクトの設定です。
- [サンプル](../../samples/#カメラ): カメラのシーンです。
