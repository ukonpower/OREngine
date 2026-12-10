# Resources

`Resources` は `EventEmitter` を継承したクラスで、登録したコンポーネント・ライブラリ・テクスチャを名前で引けるようにします。`Engine.resources` に1つだけあり、コンポーネントからは `import { Engine } from 'orengine'` で参照します。

プロジェクトの `Resources/` に置いたファイルは、エディタと player ビルドが起動するときに `Engine.resources` に登録されます。

| 置き場所 | 登録されるもの | 登録名 |
| --- | --- | --- |
| `Resources/Components/<グループ>/<名前>/index.ts` | コンポーネント | export したクラスの名前 |
| `Resources/Library/<種類>/<名前>/index.ts` | ライブラリ（`export default` した値） | 種類と、`<名前>` のディレクトリ名 |
| `Resources/Textures/<名前>.tex` | テクスチャ | `.tex` を除いたファイル名 |

ライブラリは、コンポーネントが名前で選んで使う値です。次のコンポーネントは、種類 `Motions` のライブラリから選んだ関数で、エンティティを上下に動かします。

```ts
// project/Resources/Library/Motions/Sine/index.ts
export default ( time: number ) => Math.sin( time * Math.PI );
```

```ts
// project/Resources/Library/Motions/Bounce/index.ts
export default ( time: number ) => Math.abs( Math.sin( time * Math.PI ) );
```

```ts
// project/Resources/Components/Objects/Motion/index.ts
import * as MXP from 'maxpower';
import { Engine } from 'orengine';

type MotionFunc = ( time: number ) => number;

// ライブラリの Motions から選んだ関数で、エンティティを上下に動かす
export class Motion extends MXP.Component {

	private motionName = 'Sine';

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.field( 'motion', () => this.motionName, ( v: string ) => this.motionName = v, {
			format: { type: 'select', list: () => Engine.resources.getLibraryItemNames( 'Motions' ) },
		} );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		const motion = Engine.resources.getLibraryItem<MotionFunc>( 'Motions', this.motionName );

		if ( ! motion ) return;

		this.entity.position.y = motion( event.timeCode );

	}

}
```

- `getLibraryItemNames( 'Motions' )` は、登録した `Motions` の名前（`Sine`・`Bounce`）の配列を返します。Property パネルの `motion` の一覧に表示されます。
- ライブラリの値の型は、登録する側と使う側で決めます。`getLibraryItem` の型引数で指定します。

player ビルドでライブラリを使うには、コンポーネントの `index.ts` と同じディレクトリに `player.ts` を置きます。`player.ts` の `collectLibraryRefs` は、シーンファイルに保存されたフィールドの値（`props`）を受け取り、そのコンポーネントが使うライブラリの種類と名前を返します。

```ts
// project/Resources/Components/Objects/Motion/player.ts
export const collectLibraryRefs = ( props: Record<string, unknown> ) => {

	if ( typeof props.motion !== 'string' || props.motion === '' ) return [];

	return [ { kind: 'Motions', name: props.motion } ];

};
```

`player.ts` は、player ビルドのときに Node.js が読み込みます。ブラウザでしか動かないモジュールを import しません。

## コンストラクタ

`Resources` は `Engine.resources` に1つだけあります。コンストラクタは呼びません。

## プロパティ

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `componentList` | `{ name: string, component: typeof MXP.Component }[]` | 登録したコンポーネントの配列です。読み取り専用です。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `getComponent( name: string ): { name: string, component: typeof MXP.Component } \| undefined` | 登録名が `name` のコンポーネントを返します。`component` がクラスです。 |
| `getComponentName( component: MXP.Component ): string` | コンポーネントのインスタンスから、登録名を返します。 |
| `addComponentGroup( name: string ): ComponentGroup` | コンポーネントのグループを作って返します。同じ名前のグループがあるときは、それを返します。グループの `addComponent( name: string, component: typeof MXP.Component )` で、コンポーネントを登録します。 |
| `getLibraryItem<T>( kind: string, name: string ): T \| undefined` | 種類が `kind`、名前が `name` のライブラリの値を返します。 |
| `getLibraryItemNames( kind: string ): string[]` | 種類が `kind` のライブラリの名前を、登録した順に返します。 |
| `addLibraryItem( kind: string, name: string, item: unknown ): void` | ライブラリの値を登録します。同じ種類と名前の値があるときは置き換えます。 |
| `getTexture( name: string ): MXP.TextureContract \| undefined` | 名前が `name` のテクスチャを返します。WebGL のレンダラーでは、`Material` の uniform に `type: '1i'` で渡せます。 |
| `buildTextureInstances( renderer: MXP.RendererContract ): void` | 登録した `.tex` のテクスチャを作ります。エディタと player ビルドは、シーンを読み込む前に呼んでいます。自分で `Engine` を作るときは、`load` の前に呼びます。 |
| `on( event: string, cb: () => void ): void` | イベントを受け取る関数を登録します。登録の内容が変わると、`update` イベントが出ます。 |

## 動き

- player ビルドには、シーンファイルで使っているコンポーネントだけが含まれ、`Player` という名前のグループに登録されます。シーンで使っていないコンポーネントは、`getComponent` で引くと `undefined` になります。
- player ビルドには、`player.ts` の `collectLibraryRefs` が返したライブラリだけが含まれます。`player.ts` が無いコンポーネントが使うライブラリは含まれず、`getLibraryItem` が `undefined` を返します。`collectLibraryRefs` が登録されていない名前を返すと、player ビルドが失敗します。
- プロジェクトのライブラリに、組み込みのライブラリと同じ種類と名前のものを置くと、プロジェクトのものに置き換わります。
- `.tex` のテクスチャは、シーンで使っているかどうかにかかわらず、すべて player ビルドに含まれます。

## 関連ページ

- [Engine](./engine): `Engine.resources` を持つクラスです。
- [Cloner の並べ方](../library/cloner-layouts): 組み込みのライブラリの例です。
- [player ビルドを作る](../../guide/player-build): player ビルドを作る手順です。
