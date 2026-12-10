# MaterialOverride

同じエンティティの `Mesh` を、`Mesh` のマテリアルの代わりに別のマテリアルで描かせるコンポーネントです。`Mesh` の `material` は書き換えずに残ります。エディタには登録されていないので、コンポーネントのコードから付けます。

## コードから使う

`addComponent` の2つ目の引数に、代わりに使うマテリアルを渡します。オブジェクトに包まずに、マテリアルをそのまま渡します。

| 引数 | 型 | 説明 |
| --- | --- | --- |
| マテリアル | `MXP.Material` | `Mesh` のマテリアルの代わりに使うマテリアルです。省略できません。 |

| プロパティ | 型 | 説明 |
| --- | --- | --- |
| `material` | `MXP.Material \| null` | 代わりに使うマテリアルです。`null` にすると、`Mesh` のマテリアルで描きます。 |

`Mesh` のマテリアルを残したまま、別のマテリアルで描くコンポーネントです。外すと、`Mesh` のマテリアルで描く状態に戻ります。

```ts
// project/Resources/Components/Objects/OverrideMaterial/index.ts
import * as MXP from 'maxpower';

import fragSrc from './shaders/override.fs';

// Mesh のマテリアルを残したまま、別のマテリアルで描く
export class OverrideMaterial extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.entity.addComponent( MXP.MaterialOverride, new MXP.Material( { frag: fragSrc } ) );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.MaterialOverride );

	}

}
```

## 動き

- どの描画パス（deferred・forward・シャドウマップなど）で描くかは、`Mesh` のマテリアルの `phase` と `transparent` で決まります。`MaterialOverride` のマテリアルの `phase` は使いません。
- `Mesh` のマテリアルがシャドウマップにも描かれる設定なら、シャドウマップも `MaterialOverride` のマテリアルで描きます。
- `enabled` を `false` にしても、マテリアルは置き換わったままです。元に戻すときは、`material` を `null` にするか、コンポーネントを外します。

::: info WebGPU
WebGPU のレンダラーは `MaterialOverride` を使いません。マテリアルを変えるときは、`Mesh` の `material` を書き換えます。
:::

## 関連ページ

- [`Mesh`](../components/mesh)
- [`Material`](../api/material): マテリアルの作り方と `phase` です。
