# コンポーネントを作成する

コンポーネントは、エンティティに付けて形や動きを足すクラスです。`Geometry` と `Material` から `Mesh` を作ると、形を描けます。

<OpenInEditor scene="component" />

このシーンの `Cube` には、下の手順で書く `SpinCube` が付いています。Timeline パネルの ▶ を押すと、立方体が回ります。

## 1. ファイルを置く

`project/Resources/Components/<グループ>/<名前>/index.ts` に、`MXP.Component` を継承したクラスを export します。

```text
project/Resources/Components/
└── Objects/
    └── SpinCube/
        └── index.ts
```

- 登録名はクラス名です。ディレクトリ名とクラス名はそろえます。
- グループのディレクトリ名は、エディタの **Add Component** のメニューの区分になります。
- `_` で始まるディレクトリは登録されません。書きかけのコンポーネントを置いておくときに使います。

## 2. 立方体を描く

次の内容を `index.ts` に書きます。1m 角の立方体を描き、タイムラインの時刻に合わせて Y 軸まわりに回すコンポーネントです。

```ts
// project/Resources/Components/Objects/SpinCube/index.ts
import * as MXP from 'maxpower';

// 1m 角の立方体を描き、タイムラインの時刻に合わせて Y 軸まわりに回す
export class SpinCube extends MXP.Component {

	constructor( params: MXP.ComponentParams ) {

		super( params );

		const geometry = new MXP.CubeGeometry( { width: 1, height: 1, depth: 1 } );

		const material = new MXP.Material( {
			name: 'SpinCube',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ): void {

		this.entity.euler.y = event.timeCode;

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

- `MXP.CubeGeometry` は立方体の頂点を持つ `Geometry` です。球・円柱・平面などの組み込みの形は [`Geometry`](../reference/api/geometry) にあります。
- `phase` は、このマテリアルを描くパスの一覧です。`deferred` で不透明な面として描き、`shadowMap` を入れると影を落とします。
- `vert` と `frag` を渡さない `Material` は、白い面として描かれます。シェーダーを渡す方法は[シェーダーを書く](./shader)にあります。
- `this.entity.addComponent( MXP.Mesh, { geometry, material } )` で、同じエンティティに `Mesh` を付けます。
- `dispose` で `Mesh` を外します。外さないと、コンポーネントを外した後も立方体が残ります。

## 3. エディタで付ける

ファイルを保存すると、エディタが読み込み直されます。Hierarchy パネルでエンティティを選び、Property パネルの **Add Component** から **Objects › SpinCube** を選びます。Timeline パネルの ▶ を押すと、立方体が回ります。

## 1フレームで呼ばれるメソッド

次のメソッドを override すると、毎フレーム決まった時点で呼ばれます。どれも、コンポーネントが有効なときだけ呼ばれます。

| 順 | メソッド | 呼ばれる時点 | 使う場面 |
| --- | --- | --- | --- |
| 1 | `updateImpl` | 親のエンティティから順に、エンティティごと | 位置・回転・uniform の値を決めます。ほとんどの処理はここに書きます。 |
| 2 | `postUpdateImpl` | 全エンティティの `updateImpl` の後 | ほかのエンティティが動いた後の位置を使って、向きなどを決めます。[`LookAt`](../reference/components/look-at) はここで向きを決めています。 |
| 3 | `prepareRenderImpl` | ワールド座標が確定した後、描画の直前 | 確定したワールド座標を使う計算をします。[`CameraShake`](../reference/components/camera-shake) はここでカメラを揺らしています。 |

同じエンティティに付いたコンポーネントは、`order` の小さい順に呼ばれます。

## 時刻の値

`updateImpl` などが受け取る `event` には、次の時刻が入っています。

| 名前 | 中身 |
| --- | --- |
| `event.timeCode` | タイムラインの時刻（秒）です。再生中だけ進みます。 |
| `event.timeDelta` | 前のフレームからの経過時間（秒）です。 |
| `event.timeElapsed` | エンジンが動き始めてからの時間（秒）です。停止中も進みます。 |

動きを `timeCode` から決めると、タイムラインのどの時刻へ移っても同じ絵になります。`timeDelta` で値を足していく動きは、時刻を戻しても元に戻りません。64KB intro の動きは `timeCode` から決めます。

## ほかのエンティティとコンポーネントに触る

| 書き方 | 中身 |
| --- | --- |
| `this.entity.position` / `euler` / `quaternion` / `scale` | 自分のエンティティの、親から見た位置・回転・大きさです。 |
| `this.entity.matrixWorld` | ワールド行列です。`prepareRenderImpl` で確定しています。 |
| `this.entity.getComponent( MXP.Mesh )` | 同じエンティティに付いたコンポーネントを、クラスで取り出します。 |
| `this.entity.getRootEntity().findEntityByName( 'Name' )` | シーンの中のエンティティを、名前で探します。 |

## コードから値を渡す

コードから `addComponent` するときに、2つめの引数で値を渡せます。エディタから付けたときは何も渡されないので、型に `| void` を付け、渡されなかったときの値を決めておきます。

```ts
// project/Resources/Components/Objects/Box/index.ts
import * as MXP from 'maxpower';

// 一辺 size の立方体を描く。size はコードから addComponent するときに渡す
export class Box extends MXP.Component {

	constructor( params: MXP.ComponentParams<{ size?: number } | void> ) {

		super( params );

		const size = params.args?.size ?? 1;

		const geometry = new MXP.CubeGeometry( { width: size, height: size, depth: size } );

		const material = new MXP.Material( {
			name: 'Box',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

ほかのコンポーネントから使うときは、`this.entity.addComponent( Box, { size: 0.5 } )` のように渡します。

::: warning 注意
player ビルドでは、プロパティ名が短い名前に書き換えられます。`obj[ 'speed' ]` のように、文字列でプロパティを引くコードは player ビルドで動かなくなります。文字列で引く表は `Map` で持ちます。詳しくは[サイズを減らす](./reduce-size)にあります。
:::

## 関連ページ

- [フィールドを足す](./field): コンポーネントの値を、エディタの Property パネルから変えられるようにします。
- [シェーダーを書く](./shader): `Material` に自分のシェーダーを渡します。
- [`Component`](../reference/api/component)・[`Entity`](../reference/api/entity)・[`Material`](../reference/api/material): コンポーネントから使うクラスのリファレンスです。
- [サンプル](../samples/#コンポーネントの例): 形やパーティクルを描くコンポーネントの例です。
