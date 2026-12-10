# Geometry

`Geometry` は `MXP.Serializable` を継承したクラスで、メッシュの頂点の配列（attribute）を持ちます。`Mesh` コンポーネントの `geometry` に渡して描きます。立方体・球などの形は、`Geometry` を継承した組み込みのクラスで作れます。

次のコンポーネントは、三角形1枚のジオメトリを作り、メッシュとして描きます。

```ts
// project/Resources/Components/Objects/Triangle/index.ts
import * as MXP from 'maxpower';

// 三角形1枚のジオメトリを作り、メッシュとして描く
export class Triangle extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.Geometry();

		geometry.setAttribute( 'position', new Float32Array( [
			- 0.5, - 0.5, 0,
			0.5, - 0.5, 0,
			0, 0.5, 0,
		] ), 3 );
		geometry.setAttribute( 'normal', new Float32Array( [
			0, 0, 1,
			0, 0, 1,
			0, 0, 1,
		] ), 3 );
		geometry.setAttribute( 'uv', new Float32Array( [
			0, 0,
			1, 0,
			0.5, 1,
		] ), 2 );
		geometry.setAttribute( 'index', new Uint16Array( [ 0, 1, 2 ] ), 1 );

		this.entity.addComponent( MXP.Mesh, { geometry, material: new MXP.Material() } );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

- `position`・`uv`・`normal` は、シェーダーの `#include <part:vert_h>` が宣言する頂点の入力の名前です。
- `index` は、頂点を結ぶ順番の配列です。`index` を省くと、`position` の頂点を前から3つずつ結びます。
- 頂点の数が 65,536 以上のときは、`index` に `Uint16Array` ではなく `Uint32Array` を使います。

## コンストラクタ

```ts
new MXP.Geometry()
```

attribute を持たない、空のジオメトリを作ります。

## プロパティ

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `attributes` | `Map<string, { array, size, opt }>` | attribute の名前から、配列・1頂点あたりの要素数・オプションを引く `Map` です。追加は `setAttribute` で行います。 |
| `vertCount` | `number` | 頂点の数です。`index` とインスタンスごとの attribute を除いた attribute のうち、いちばん少ない頂点の数です。 |
| `boundingBox` | `{ min: MTP.Vector, max: MTP.Vector } \| null` | `position` の頂点を囲む箱です。`position` が無いときは `null` です。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `setAttribute( name: string, array: TypedArray, size: number, opt?: { instanceDivisor?: number } ): this` | attribute を設定します。`size` は1頂点あたりの要素数です。同じ名前の attribute があるときは置き換えます。`name` が `position` のときは、`boundingBox` も作り直します。 |
| `getAttribute( name: string ): { array, size, opt } \| undefined` | `name` の attribute を返します。 |
| `requestUpdate(): void` | attribute の配列の中身を書き換えた後に呼びます。次に描くときに、GPU に送った頂点のデータを作り直します。 |
| `computeBoundingBox(): void` | `position` の頂点から `boundingBox` を作り直します。 |

## 組み込みの形

どれも引数のオブジェクトを省けます。省いた項目は既定値になります。どの形も `position`・`normal`・`uv`・`index` の attribute を持ちます。

| クラス | 引数（既定値） | 形 |
| --- | --- | --- |
| `MXP.CubeGeometry` | `width`（`1`）・`height`（`1`）・`depth`（`1`）・`segmentsWidth`（`1`）・`segmentsHeight`（`1`）・`segmentsDepth`（`1`） | 原点を中心にした直方体です。 |
| `MXP.SphereGeometry` | `radius`（`0.5`）・`widthSegments`（`8`）・`heightSegments`（`8`） | 原点を中心にした球です。 |
| `MXP.PlaneGeometry` | `width`（`1`）・`height`（`1`）・`widthSegments`（`1`）・`heightSegments`（`1`）・`floor`（`false`） | 原点を中心にした、XY 平面の板です。表は +Z を向きます。`floor` を `true` にすると、XZ 平面の、+Y を向いた板になります。 |
| `MXP.CylinderGeometry` | `height`（`1`）・`radiusTop`（`1`）・`radiusBottom`（`1`）・`radSegments`（`8`）・`heightSegments`（`1`）・`caps`（`true`） | 原点を中心にした、Y 軸に沿った円柱です。`caps` を `false` にすると、上下の面を作りません。 |
| `MXP.RingGeometry` | `innerRadius`（`0.4`）・`outerRadius`（`0.5`）・`thetaSegments`（`12`）・`phiSegments`（`1`）・`extrude`（`0`） | XY 平面の輪です。`extrude` に厚みを設定すると、Z の方向に厚みのある輪になります。 |
| `MXP.CurveGeometry` | `curve`・`radius`（`1`）・`curveSegments`（`24`）・`radSegments`（`8`） | `curve`（`MXP.Curve`）に沿った管です。 |

`CubeGeometry` は、ほかに `posY`（1頂点あたり1要素）の attribute も持ちます。

## インスタンスごとの attribute

`setAttribute` の `opt` に `{ instanceDivisor: 1 }` を渡すと、その attribute は頂点ごとではなく、インスタンス（同じ形を複数並べて描くときの1つ1つ）ごとの値になります。次のコードは、立方体を X の方向に10個並べるための attribute を設定します。

```ts
const geometry = new MXP.CubeGeometry( { width: 0.2, height: 0.2, depth: 0.2 } );
const positions: number[] = [];

for ( let i = 0; i < 10; i ++ ) {

	positions.push( i - 4.5, 0, 0 );

}

geometry.setAttribute( 'instancePos', new Float32Array( positions ), 3, { instanceDivisor: 1 } );
```

頂点シェーダーでは、attribute と同じ名前の入力を宣言して使います。

```glsl
#include <module:common>
#include <part:vert_h>

layout (location=3) in vec3 instancePos;

void main( void ) {

	#include <part:vert_in>

	outPos += instancePos;

	#include <part:vert_out>

}
```

WebGL のレンダラーでは、描くインスタンスの数は、インスタンスごとの attribute の要素の数で決まります（`instancePos` なら、配列の長さ ÷ 3）。インスタンスごとの attribute が複数あるときは、いちばん少ないものに合わせます。

## 動き

- 組み込みの形は、`index` を `Uint16Array` で作ります。分割数を増やして頂点の数が 65,536 以上になると、正しく描かれません。`SphereGeometry` の頂点の数は（`widthSegments` + 1）×（`heightSegments` + 1）です。
- attribute の配列の中身を書き換えても、`requestUpdate` を呼ぶまで描画は変わりません。`setAttribute` で配列ごと置き換えたときは、`requestUpdate` を呼ばなくても描画に反映されます。
- `requestUpdate` を呼ぶと、そのジオメトリのすべての attribute を GPU に送り直します。毎フレーム書き換えると、頂点の数に応じて時間がかかります。

## 関連ページ

- [Mesh](../components/mesh): ジオメトリとマテリアルを組にして描くコンポーネントです。
- [Material](./material): ジオメトリを描くシェーダーと描き方を持つクラスです。
- [シェーダーを書く](../../guide/shader): 頂点シェーダーで attribute を読む書き方です。
