# BLidger

[`BLidgeClient`](../components/blidge-client) が、Blender から送られたオブジェクトごとのエンティティに付けるコンポーネントです。オブジェクトの名前・位置・回転・大きさ・表示と、種類に応じた `Mesh`・`Light`・カメラの画角をエンティティに設定します。自分で付けることはありません。

## 設定するもの

| Blender のオブジェクト | エンティティに設定するもの |
| --- | --- |
| 立方体・球・円柱・平面 | その形のジオメトリの `Mesh` |
| メッシュ | 送られた頂点のジオメトリの `Mesh` |
| glTF で送ったメッシュ | glTF から読み込んだジオメトリの `Mesh`。マテリアルが設定されていなければ、glTF のマテリアルも設定します。 |
| ライト | `Light`（`lightType`・`color`・`intensity`・`castShadow`。スポットライトでは `angle`・`blend` も） |
| カメラ | 同じエンティティの `Camera` の `fov` |

`Mesh` のマテリアルは設定しません。何も設定しなければ、レンダラーの既定のマテリアルで描きます。マテリアルを差し込む方法は [`Mesh`](../components/mesh) のページにあります。

## 動き

- エンティティの `euler` の回転順を `YZX` にします。Blender の回転の値をそのまま使うためです。コードから `euler` を書き換えるときは、この順で回転します。
- Blender からシーンを送り直すたびに、`BLidger` と、エディタでそのエンティティに付けたコンポーネントは付け直されます。コンストラクタで `Mesh` を取得するコンポーネントは、送り直した後の `Mesh` に対しても動きます。

## コードから使う

| プロパティ | 型 | 説明 |
| --- | --- | --- |
| `uniforms` | オブジェクト | Blender から送られた uniform です。値はどれも `vec4` で、Blender でアニメーションを付けていれば、タイムラインの時刻に合わせて変わります。 |
| `node` | オブジェクト | Blender から送られたオブジェクトの情報です。`name`（名前）と `type`（種類）を持ちます。 |

`uniforms` をマテリアルの `uniforms` に写すと、シェーダーで Blender の値を読めます。`BLidger` は値のオブジェクトを置き換えないので、写した後も値は Blender のアニメーションに追従します。

BLidge で送ったメッシュにマテリアルを差し込み、Blender の uniform を渡すコンポーネントです。エディタでそのエンティティに付けます。

```ts
// project/Resources/Components/Objects/BlenderMaterial/index.ts
import * as MXP from 'maxpower';

import fragSrc from './shaders/main.fs';

// BLidge が作った Mesh にマテリアルを差し込み、Blender の uniform を渡す
export class BlenderMaterial extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const mesh = this.entity.getComponent( MXP.Mesh );
		const blidger = this.entity.getComponent( MXP.BLidger );

		if ( ! mesh || ! blidger ) return;

		const material = new MXP.Material( { frag: fragSrc } );

		Object.assign( material.uniforms, blidger.uniforms );

		mesh.material = material;

	}

}
```

`main.fs` では、uniform を `uniform vec4 <名前>;` の形で宣言して読みます。

## 関連ページ

- [Blender からシーンを送る](../../guide/blidge)
- [`BLidgeClient`](../components/blidge-client)
- [`Mesh`](../components/mesh)
- [`Light`](../components/light)
