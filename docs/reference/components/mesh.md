# Mesh

エンティティに、描く形（ジオメトリ）と描き方（マテリアル）を設定するコンポーネントです。レンダラーは、`Mesh` が付いたエンティティを描きます。

<OpenInEditor scene="material-pbr" />

このシーンの床と球は、`Shape` コンポーネントが付けた `Mesh` で描かれています。球ごとに、マテリアルの粗さ・金属・発光の値が違います。

## フィールド

エディタで設定するフィールドはありません。ジオメトリとマテリアルは、コンポーネントのコードから設定します。

## 動き

- 1つのエンティティに付く `Mesh` は1つです。`addComponent( MXP.Mesh, ... )` を呼ぶと、付いていた `Mesh` は外れ、新しい `Mesh` に置き換わります。
- `material` を設定しないと、レンダラーの既定のマテリアルで描きます。
- どの描画パス（deferred・forward・シャドウマップなど）で描くかは、マテリアルの `phase` で決まります。
- エンティティか、その親のどれかが非表示のときは描きません。
- コンポーネントが付けた `Mesh` は、そのコンポーネントを外しても残ります。外すときは、コンポーネントの `dispose` で `removeComponent( MXP.Mesh )` を呼びます。

## コードから使う

`addComponent` の2つ目の引数に、ジオメトリとマテリアルを渡します。

| 引数 | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `geometry` | `MXP.Geometry` | 頂点の無いジオメトリ | 描く形です。 |
| `material` | `MXP.Material` | なし | 描き方です。省略すると、レンダラーの既定のマテリアルで描きます。 |
| `instanceCount` | 数値 | `1` | インスタンス描画で描く数です。WebGPU でだけ使います。 |

付けた後も、`mesh.geometry` と `mesh.material` を書き換えると、次の描画から書き換えた形とマテリアルで描きます。

エンティティに立方体の `Mesh` を付けるコンポーネントです。

```ts
// project/Resources/Components/Objects/Box/index.ts
import * as MXP from 'maxpower';

// エンティティに立方体の Mesh を付ける
export class Box extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.CubeGeometry( { width: 1, height: 1, depth: 1 } );
		const material = new MXP.Material();

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

BLidge で Blender から送ったオブジェクトには、`Mesh` がすでに付いています。そのマテリアルを差し替えるコンポーネントです。エディタでそのエンティティに付けます。

```ts
// project/Resources/Components/Objects/CustomMaterial/index.ts
import * as MXP from 'maxpower';

import fragSrc from './shaders/main.fs';

// 同じエンティティの Mesh のマテリアルを差し替える
export class CustomMaterial extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const mesh = this.entity.getComponent( MXP.Mesh );

		if ( mesh ) {

			mesh.material = new MXP.Material( { frag: fragSrc } );

		}

	}

}
```

WebGL でインスタンス描画をするときは、ジオメトリに `instanceDivisor` を付けた属性を足します。インスタンスの数は、その属性の要素の数になります。例は [`GPUCompute`](../components/gpu-compute) のページにあります。

::: info WebGPU
WebGPU では、インスタンスの数を `instanceCount` で決めます。`instanceDivisor` を付けた属性の要素の数では決まりません。
:::

## 関連ページ

- [`Geometry`](../api/geometry): ジオメトリの作り方です。
- [`Material`](../api/material): マテリアルの作り方と `phase` です。
- [`MaterialOverride`](../components/material-override): `Mesh` のマテリアルを残したまま、別のマテリアルで描きます。
- [マテリアルとライトを設定する](../../guide/material-light)
- [サンプル](../../samples/#マテリアル): マテリアルのシーンです。
