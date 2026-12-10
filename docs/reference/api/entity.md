# Entity

`Entity` は `MXP.Serializable` を継承したクラスで、シーンの中の1つのものを表します。位置・回転・拡大率と、親子の関係と、付けたコンポーネントを持ちます。

次のコンポーネントは、子のエンティティを作り、自分のエンティティの 1m 上に球を置きます。

```ts
// project/Resources/Components/Objects/SphereChild/index.ts
import * as MXP from 'maxpower';

// 子のエンティティを作り、自分のエンティティの 1m 上に球を置く
export class SphereChild extends MXP.Component {

	private child: MXP.Entity;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.child = this.engine.createEntity( { name: 'Sphere' } );
		this.child.position.set( 0, 1, 0 );
		this.child.addComponent( MXP.Mesh, {
			geometry: new MXP.SphereGeometry( { radius: 0.3, widthSegments: 32, heightSegments: 16 } ),
			material: new MXP.Material(),
		} );

		this.entity.add( this.child );

	}

	public dispose(): void {

		super.dispose();
		this.child.disposeRecursive();

	}

}
```

- コンポーネントの `dispose` は、コンポーネントを外したときに呼ばれます。作った子のエンティティは、ここで破棄します。
- コードで作ったエンティティとコンポーネントは、シーンファイルに保存されません。シーンを読み込むたびに、コンポーネントのコンストラクタが作り直します。

## コンストラクタ

```ts
new MXP.Entity( params: { engine: MXP.EngineContract, name?: string } )
```

エンティティは、コンストラクタを直接呼ばずに `Engine` の `createEntity` で作ります。コンポーネントの中では `this.engine.createEntity( { name } )` と書きます。

## プロパティ

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `name` | `string` | エンティティの名前です。Hierarchy パネルに表示されます。 |
| `uuid` | `string` | エンティティを見分ける ID です。シーンファイルに保存され、読み込み直しても変わりません。読み取り専用です。 |
| `position` | `MTP.Vector` | 親から見た位置です。 |
| `euler` | `MTP.Euler` | 親から見た回転（ラジアン）です。既定の回転の順番は XYZ です。 |
| `quaternion` | `MTP.Quaternion` | 親から見た回転のクォータニオンです。 |
| `scale` | `MTP.Vector` | 親から見た拡大率です。 |
| `matrix` | `MTP.Matrix` | `position`・`quaternion`・`scale` から作った、親から見た変換の行列です。 |
| `matrixWorld` | `MTP.Matrix` | ワールド座標への変換の行列です。 |
| `autoMatrixUpdate` | `boolean` | `false` にすると、`matrix` と `matrixWorld` を毎フレーム作り直しません。既定値は `true` です。 |
| `visible` | `boolean` | `false` にすると、このエンティティと子孫を描きません。シーンファイルに保存されます。 |
| `renderHidden` | `boolean` | `true` にすると、このエンティティと子孫を描きません。`visible` と違い、シーンファイルに保存されません。 |
| `parent` | `MXP.Entity \| null` | 親のエンティティです。 |
| `children` | `MXP.Entity[]` | 子のエンティティの配列です。追加と削除は `add` と `remove` で行います。 |
| `components` | `Map<typeof MXP.Component, MXP.Component>` | 付けたコンポーネントを、クラスから引く `Map` です。 |
| `engine` | `MXP.EngineContract` | このエンティティが属する `Engine` です。読み取り専用です。 |
| `userData` | `any` | 自由に値を入れられるオブジェクトです。シーンファイルに保存されません。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `add( entity: MXP.Entity ): void` | `entity` を子にします。`entity` にほかの親があるときは、その親から外してから子にします。 |
| `remove( entity: MXP.Entity ): void` | 子の `entity` を外します。`entity` は破棄されません。 |
| `addComponent( component: typeof MXP.Component, args? ): InstanceType<typeof component>` | `component` のクラスのコンポーネントを作って付け、作ったコンポーネントを返します。`args` は、コンポーネントのコンストラクタに `params.args` として渡されます。 |
| `removeComponent( component: typeof MXP.Component ): void` | `component` のクラスのコンポーネントを外し、`dispose` を呼びます。 |
| `getComponent( component: typeof MXP.Component ): InstanceType<typeof component> \| undefined` | `component` のクラスのコンポーネントを返します。付いていないときは `undefined` を返します。 |
| `getComponentsByTag<T>( tag: string ): T[]` | `tag` が一致するコンポーネントをすべて返します。 |
| `getComponentByTag<T>( tag: string ): T \| null` | `tag` が一致するコンポーネントを1つ返します。 |
| `findEntityByName( name: string ): MXP.Entity \| undefined` | 自分と子孫から、名前が `name` のエンティティを探して返します。同じ名前が複数あるときは、最初に見つかったものを返します。 |
| `findEntityByUUID( uuid: string ): MXP.Entity \| undefined` | 自分と子孫から、`uuid` が一致するエンティティを探して返します。 |
| `getRootEntity(): MXP.Entity` | 親をたどった、いちばん上のエンティティを返します。シーンの中のエンティティでは、`Engine` の `root` です。 |
| `traverse( cb: ( entity: MXP.Entity ) => void ): void` | 自分と子孫のすべてのエンティティで `cb` を呼びます。 |
| `lookAt( targetWorldPos: MTP.Vector ): void` | ワールド座標の `targetWorldPos` の方へ、エンティティの -Z の向きを向けます。 |
| `updateMatrix( updateParent?: boolean ): void` | `matrix` と `matrixWorld` を、今の `position`・回転・`scale` から作り直します。`updateParent` を `true` にすると、親から順に作り直します。 |
| `isVisibleTraverse(): boolean` | 自分と祖先の `visible` がすべて `true` なら `true` を返します。 |
| `dispose(): void` | 親から外し、付けたコンポーネントの `dispose` を呼びます。子のエンティティは破棄しません。 |
| `disposeRecursive(): void` | 自分と子孫のエンティティをすべて破棄します。 |
| `on( event: string, cb: ( ...args: any[] ) => void ): void` | イベントを受け取る関数を登録します。`once` は1回だけ受け取り、`off` は登録を外します。 |

## イベント

| イベント | 引数 | 説明 |
| --- | --- | --- |
| `componentAdded` | 付けたコンポーネント | `addComponent` でコンポーネントを付けたときに出ます。 |
| `componentRemoved` | 外したコンポーネント | `removeComponent` でコンポーネントを外したときに出ます。 |
| `dispose` | なし | `dispose` を呼んだときに出ます。 |

## 動き

- 1つのエンティティには、同じクラスのコンポーネントを1つだけ付けられます。`addComponent` に付いているのと同じクラスを渡すと、付いているコンポーネントを外して `dispose` を呼んでから、新しく作ります。
- `getComponent` は、渡したクラスと同じクラスのコンポーネントだけを返します。継承したクラスのコンポーネントは返しません。`Camera` を継承したカメラのように、種類でまとめて探すときは `getComponentsByTag` を使います。カメラのコンポーネントの `tag` は `camera` です。
- 回転は `euler` と `quaternion` の両方で持ちます。`quaternion` のメソッド（`set`・`multiply`・`setFromEuler` など）で回転を変えると、次に行列を作り直すときに `quaternion` から `euler` を求めます。それ以外のときは、`euler` から `quaternion` を求めます。
- 行列は、毎フレーム、そのエンティティのコンポーネントの `updateImpl` を呼んだ後に作り直されます。`updateImpl` の中で自分のエンティティの `matrixWorld` を読むと、前のフレームの値です。`postUpdateImpl` の中では、このフレームの値です。

## 関連ページ

- [エンティティを組む](../../guide/entity): エディタでエンティティを追加し、親子にする手順です。
- [Component](./component): エンティティに付けるコンポーネントのクラスです。
- [Engine](./engine): エンティティを作る `createEntity` と、シーンのいちばん上の `root` を持つクラスです。
