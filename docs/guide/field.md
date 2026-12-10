# フィールドを足す

フィールドは、コンポーネントの値を Property パネルに表示し、シーンに保存する仕組みです。フィールドにした値は、エディタで変えられ、キーフレームも打てます。

<OpenInEditor scene="field" />

このシーンの `Cube` には、下の手順で書く `FieldCube` が付いています。`Ball` には、フィールドの表示を差し替えた `FieldUISample` が付いています。

## 1. フィールドを登録する

コンストラクタで `this.field` を呼ぶと、値がフィールドになります。次のコンポーネントは、回る速さ・回す軸・弾ませるかの3つのフィールドを持つ立方体です。

```ts
// project/Resources/Components/Objects/FieldCube/index.ts
import * as MXP from 'maxpower';

// 回る速さ・回す軸・弾ませるかをフィールドで変えられる立方体
export class FieldCube extends MXP.Component {

	private speed: number;
	private axis: string;
	private bounce: boolean;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.speed = 1;
		this.axis = 'y';
		this.bounce = false;

		this.field( 'speed', () => this.speed, ( v: number ) => this.speed = v, { step: 0.1, min: 0, max: 10 } );
		this.field( 'axis', () => this.axis, ( v: string ) => this.axis = v, { format: { type: 'select', list: [ 'x', 'y', 'z' ] } } );
		this.field( 'bounce', () => this.bounce, ( v: boolean ) => this.bounce = v );

		const geometry = new MXP.CubeGeometry( { width: 1, height: 1, depth: 1 } );

		const material = new MXP.Material( {
			name: 'FieldCube',
			phase: [ 'shadowMap', 'deferred' ],
		} );

		this.entity.addComponent( MXP.Mesh, { geometry, material } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ): void {

		const angle = event.timeCode * this.speed;

		this.entity.euler.set(
			this.axis === 'x' ? angle : 0,
			this.axis === 'y' ? angle : 0,
			this.axis === 'z' ? angle : 0,
		);

		this.entity.position.y = 0.5 + ( this.bounce ? Math.abs( Math.sin( event.timeCode * 3.0 ) ) : 0 );

	}

	public dispose(): void {

		super.dispose();
		this.entity.removeComponent( MXP.Mesh );

	}

}
```

`this.field( 名前, 値を返す関数, 値を設定する関数, オプション )` の形で登録します。Property パネルの入力の種類は、値の型とオプションの `format` で決まります。

| フィールド | 値の型 | Property パネルの入力 |
| --- | --- | --- |
| `speed` | 数値 | 数値の欄。横にドラッグすると値が変わります。 |
| `axis` | 文字列と `format: { type: 'select' }` | `list` の値から選ぶメニュー |
| `bounce` | 真偽値 | チェックボックス |

## 2. エディタで値を変える

Hierarchy パネルで `Cube` を選びます。Property パネルの `FieldCube` で `axis` を `x` に、`bounce` をオンにします。Timeline パネルの ▶ を押すと、立方体が X 軸まわりに回りながら弾みます。

フィールドの行にポインタを置いて I キーを押すと、その値にキーフレームを打てます。操作は[キーフレームを打つ](./keyframe)にあります。

## 数値のオプション

| オプション | 効き方 |
| --- | --- |
| `step` | 数値の欄を横にドラッグしたときに、値が変わる量の目安です。省略すると 1 です。 |
| `min` / `max` | 値の範囲です。エディタ・シーンファイル・シーン CLI のどこから入った値も、この範囲に収めてから設定する関数に渡されます。 |
| `int` | `true` にすると、値を整数に丸めます。個数や分割数に使います。 |

`min` と `max` を付けると、ドラッグで負の半径や 1 を超える割合が入ることを防げます。

## 値の書式

`format` で、値の種類を指定します。

| `format` の `type` | 値 | Property パネルの入力 |
| --- | --- | --- |
| `select` | `list` に並べた値の1つ | メニュー |
| `vector` | 数値の配列 | 要素ごとの数値の欄 |
| `color` | 0〜1 の RGB の配列（リニア） | カラーピッカー |
| `entity` | エンティティの uuid | シーンのエンティティの一覧 |

`color` は、ピッカーの表示だけが sRGB です。値はリニアのまま、シェーダーへ渡せます。

## フィールドをまとめる

`this.fieldDir( 名前 )` で、フィールドを1つの見出しの下にまとめられます。まとめたフィールドの名前は `focus/mode` のように `/` でつながります。

```ts
const focus = this.fieldDir( 'focus' );

focus.field( 'mode', () => this.mode, ( v: string ) => this.mode = v, { format: { type: 'select', list: [ 'auto', 'manual' ] } } );
focus.field( 'distance', () => this.distance, ( v: number ) => this.distance = v, { step: 0.1, min: 0 } );
```

## エンティティを参照する

`format: { type: 'entity' }` のフィールドは、エンティティの uuid を値に持ちます。シーンを読み込む途中では参照先のエンティティがまだ無いことがあるので、uuid からエンティティを探すのは `updateImpl` で行います。[`LookAt`](../reference/components/look-at) がこの形で `target` を持っています。

```ts
// project/Resources/Components/Objects/Follow/index.ts
import * as MXP from 'maxpower';

// target に選んだエンティティの位置へ、毎フレーム移る
export class Follow extends MXP.Component {

	private targetUUID: string | null;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.targetUUID = null;

		this.field( 'target', () => this.targetUUID, ( v: string | null ) => this.targetUUID = v, { format: { type: 'entity' } } );

	}

	protected updateImpl(): void {

		if ( ! this.targetUUID ) return;

		const target = this.entity.getRootEntity().findEntityByUUID( this.targetUUID );

		if ( target ) this.entity.position.copy( target.position );

	}

}
```

## フィールドの表示を差し替える

コンポーネントの `index.ts` の隣に `editor.tsx` を置くと、フィールドの Property パネルでの表示を、自分で書いた React の部品に差し替えられます。`editor.tsx` はエディタだけが読み込み、player ビルドには含まれません。

次の `editor.tsx` は、`FieldCube` の `speed` を、0.5・1・2 のボタンで選ぶ表示に差し替えます。

```tsx
// project/Resources/Components/Objects/FieldCube/editor.tsx
import { defineFieldUIs, type FieldUIProps } from 'orengine/react';
import { Button } from 'uipower';

import { FieldCube } from '.';

// speed を 0.5 / 1 / 2 のボタンで選ぶフィールド UI
const SpeedButtons = ( { value, setValue }: FieldUIProps<number> ) => (
	<div>
		{[ 0.5, 1, 2 ].map( ( speed ) => (
			<Button key={speed} active={speed === value} onClick={() => setValue( speed )}>{speed}</Button>
		) )}
	</div>
);

export const fieldUIs = defineFieldUIs( FieldCube, {
	speed: SpeedButtons,
} );
```

- 部品は `value`（今の値）と `setValue`（値を設定する関数）を受け取ります。`setValue` で設定した値は、undo で戻せます。
- ドラッグのように続けて値を変える部品は、`beginEdit()` で編集を始め、返った値の `set` で値を変え、`commit` で確定します。確定するまでの変更が、undo の1回ぶんになります。
- 幅の要る部品は `{ ui: 部品, layout: 'block' }` と書くと、ラベルの下に行いっぱいの幅で表示されます。
- `index.ts` から `editor.tsx` を import しないでください。player ビルドにエディタのコードが含まれます。

開いたシーンの `Ball` に付いた `FieldUISample` は、数値の変化をグラフで表示する部品に差し替えた例です。

::: info 情報
`uipower` は、エディタと同じ見た目のボタンや入力欄の部品です。プロジェクトの `tsconfig.json` の `paths` に `uipower` を足すと import できます。
:::

## フィールドの名前を変えたとき

シーンファイルには、フィールドの名前で値が保存されています。名前を変えると、それまでに保存した値は読み込まれなくなります。古い名前の値はシーンファイルに残るので、要らなければ[シーン CLI](./scene-cli) の `drop-unknown-fields` で消します。

## 関連ページ

- [コンポーネントを作成する](./component): フィールドを持たせるコンポーネントの書き方です。
- [キーフレームを打つ](./keyframe): フィールドの値を、タイムラインに合わせて変えます。
- [`Component`](../reference/api/component): `field` と `fieldDir` のリファレンスです。
