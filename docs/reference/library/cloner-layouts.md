# ClonerLayouts

[`Cloner`](../components/cloner) の並べ方です。`Cloner` の `layout` で選びます。並べ方の数値は、`Cloner` の `params/<名前>` フィールドとして Property パネルに表示されます。

<OpenInEditor scene="cloner" />

このシーンでは、`Grid` の `Cloner` が `Grid` の並べ方を使っています。`layout` を切り替えると、並べ方と `params/*` のフィールドが入れ替わります。

## Circle

XZ 平面の円周に並べます。+X の位置から始まり、上（+Y）から見て反時計回りに並べます。複製は、ローカルの +X が円の外を向くように回ります。

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `params/count` | 数値 | 12 | 個数です。0 以上の整数です。 |
| `params/radius` | 数値 | 1 | 円の半径です。 |
| `params/arc` | 数値 | 360 | 並べる弧の角度（度）です。360 以上のときは、一周に等間隔に並べます。360 より小さいときは、弧の両端にも置きます。 |

## Grid

3軸の格子に並べます。格子の中心が原点です。番号は x → y → z の順に進みます。

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `params/count` | ベクトル | 3, 3, 3 | 軸ごとの個数です。1 以上の整数です。 |
| `params/spacing` | ベクトル | 1, 1, 1 | 軸ごとの間隔です。 |

## Line

線分の上に等間隔に並べます。線分の中心が原点です。1個のときは原点に置きます。

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `params/count` | 数値 | 10 | 個数です。0 以上の整数です。 |
| `params/length` | 数値 | 4 | 最初の複製から最後の複製までの距離です。 |
| `params/direction` | ベクトル | 1, 0, 0 | 並べる向きです。ベクトルの長さは使いません。0, 0, 0 のときは +X の向きに並べます。 |

## Random

原点が中心の箱の中に、ばらばらに置きます。

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `params/count` | 数値 | 32 | 個数です。0 以上の整数です。 |
| `params/size` | ベクトル | 2, 2, 2 | 箱の軸ごとの幅です。 |
| `params/seed` | 数値 | 0 | 位置を決める乱数の種です。0 以上の整数です。位置は番号ごとに決まるので、`params/count` を増やしても、それまでの複製の位置は変わりません。 |

## Sphere

原点が中心の球面に、ほぼ均等に並べます。番号は上から下へ進みます。

| フィールド | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `params/count` | 数値 | 64 | 個数です。0 以上の整数です。 |
| `params/radius` | 数値 | 1 | 球の半径です。 |

## 並べ方を作る

並べ方は、`project/Resources/Library/ClonerLayouts/<名前>/index.ts` に `export default` で置きます。ディレクトリ名が並べ方の名前になり、`Cloner` の `layout` の選択肢に追加されます。builtin と同じ名前にすると、プロジェクトに置いた並べ方が使われます。

次のファイルは、Y 軸のまわりに、下から上へらせん状に並べる `Spiral` です。

```ts
// project/Resources/Library/ClonerLayouts/Spiral/index.ts
import type { ClonerLayout } from 'orengine/builtin';

// Y 軸のまわりに、下から上へらせん状に並べる
const layout: ClonerLayout = {
	params: { count: 24, radius: 1, turns: 2, height: 2 },
	paramOptions: { count: { int: true, min: 0, step: 1 } },
	count( params ) {

		return params.count as number;

	},
	place( index, count, params ) {

		const radius = params.radius as number;
		const turns = params.turns as number;
		const height = params.height as number;

		// 1個だけのときは真ん中に置く
		let t = 0.5;

		if ( count >= 2 ) {

			t = index / ( count - 1 );

		}

		const angle = t * turns * Math.PI * 2;

		return {
			position: [ Math.cos( angle ) * radius, ( t - 0.5 ) * height, - Math.sin( angle ) * radius ],
			rotation: [ 0, angle, 0 ],
			order: t,
		};

	},
};

export default layout;
```

ファイルを保存すると、エディタが読み込み直されます。`Cloner` を付けたエンティティを選び、Property パネルの `layout` を `Spiral` にすると、`params/count`・`params/radius`・`params/turns`・`params/height` が表示され、子のエンティティがらせん状に並びます。

`ClonerLayout` の項目は次のとおりです。

| 項目 | 説明 |
| --- | --- |
| `params` | 数値の既定値です。キーが、そのまま `Cloner` のフィールド `params/<キー>` になります。数値の配列は、ベクトルとして表示されます。 |
| `paramOptions` | キーごとの入力の決まりです。`int`（整数に丸める）・`min`・`max`・`step` を書けます。省略できます。 |
| `count( params )` | 複製の個数を返します。 |
| `place( index, count, params )` | `index` 番目の複製の位置を返します。`position` は必須です。`rotation`（オイラー角、ラジアン）・`scale`・`order` は省略できます。 |

- `order` は、`delay/order` が `layout` のときの動き出す順番です。値の大小だけを使います。返さないときは、番号順になります。
- `params` の値は、`paramOptions` で丸めた後の値が `count` と `place` に渡されます。
- `ClonerLayout` の型は `import type` で読みます。型だけの import は player ビルドに含まれません。
- player ビルドには、シーンの `Cloner` が使っている並べ方だけが含まれます。

## 関連ページ

- [Cloner](../components/cloner): `delay/*`・`jitter/*` と、テンプレートの扱いです。
- [サンプル](../../samples/#複製): 複製のシーンです。
