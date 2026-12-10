# Component

`Component` は `MXP.Serializable` を継承したクラスで、エンティティに付けて動きや見た目を加えます。`Component` を継承したクラスを `project/Resources/Components/<グループ>/<名前>/index.ts` から export すると、エディタの **Add Component** から付けられます。

次のコンポーネントは、エンティティを上下に揺らします。振れ幅は、フィールド `amplitude` で変えられます。

```ts
// project/Resources/Components/Objects/Float/index.ts
import * as MXP from 'maxpower';

// エンティティを上下に揺らす。振れ幅はフィールドで変えられる
export class Float extends MXP.Component {

	private amplitude: number;
	private baseY: number;

	constructor( params: MXP.ComponentParams ) {

		super( params );

		this.amplitude = 0.5;
		this.baseY = this.entity.position.y;

		this.field( 'amplitude', () => this.amplitude, ( v: number ) => this.amplitude = v, { step: 0.1, min: 0 } );

	}

	protected updateImpl( event: MXP.ComponentUpdateEvent ) {

		this.entity.position.y = this.baseY + Math.sin( event.timeCode * Math.PI ) * this.amplitude;

	}

}
```

## コンストラクタ

```ts
constructor( params: MXP.ComponentParams<TArgs> )
```

`params` には、付ける先のエンティティ（`entity`）・`Engine`（`engine`）・`addComponent` に渡した引数（`args`）が入っています。継承したクラスのコンストラクタでは、最初に `super( params )` を呼びます。

`addComponent` から値を受け取るときは、`MXP.ComponentParams` に `args` の型を渡します。エディタの **Add Component** から付けたときは、`args` が空になります。次のコンポーネントは、`args` の `count` を受け取り、省いたときは `8` にします。

```ts
import * as MXP from 'maxpower';

// 生成するときに、玉の数を受け取る
export class Balls extends MXP.Component {

	public count: number;

	constructor( params: MXP.ComponentParams<{ count?: number } | void> ) {

		super( params );

		this.count = params.args?.count ?? 8;

	}

}

export const addBalls = ( entity: MXP.Entity ) => {

	entity.addComponent( Balls );
	entity.addComponent( Balls, { count: 32 } );

};
```

`| void` を付けると、`addComponent` で `args` を省けます。

## プロパティ

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `entity` | `MXP.Entity` | このコンポーネントを付けたエンティティです。読み取り専用です。 |
| `engine` | `MXP.EngineContract` | このコンポーネントが属する `Engine` です。`Engine` のメンバーを使うときは、`this.engine as Engine` と型を変換します。読み取り専用です。 |
| `uuid` | `string` | コンポーネントを見分ける ID です。シーンファイルに保存され、読み込み直しても変わりません。読み取り専用です。 |
| `order` | `number` | 同じエンティティのコンポーネントの中で、更新する順番です。小さいものから順に更新します。既定値は `0` です。 |
| `enabled` | `boolean` | `false` にすると、`updateImpl` などのフレームごとのメソッドが呼ばれなくなります。エディタでは、Property パネルのコンポーネント名の横のチェックボックスで切り替えます。 |
| `tag` | `string` | コンポーネントの種類を表す文字列です。エンティティの `getComponentsByTag` で探すときに使います。カメラのコンポーネントは `camera` です。既定値は空の文字列です。読み取り専用です。 |

## メソッド

| メソッド | 説明 |
| --- | --- |
| `field( path: string, getter: () => T, setter?: ( v: T ) => void, opt?: SerializableFieldOpt ): void` | フィールドを登録します。登録したフィールドは、Property パネルに表示され、シーンファイルに保存されます。数値と数値の配列のフィールドには、キーフレームを打てます。`setter` を省くと、読み取り専用で、シーンファイルに保存されないフィールドになります。`opt` は「[フィールドのオプション](#フィールドのオプション)」を見てください。 |
| `fieldDir( name: string ): { field, dir }` | フィールドをまとめるフォルダを作ります。返したオブジェクトの `field` で登録すると、パスが `<name>/<名前>` のフィールドになり、Property パネルではフォルダの中に表示されます。`dir` は、フォルダの中にフォルダを作ります。 |
| `getField<T>( path: string ): T \| undefined` | `path` のフィールドの値を返します。 |
| `setField( path: string, value: SerializeFieldValue ): void` | `path` のフィールドの `setter` を呼んで値を設定し、エディタの表示を更新します。登録していない `path` を渡すと、例外を投げます。 |
| `dispose(): void` | コンポーネントをエンティティから外したときに呼ばれます。継承したクラスでは、最初に `super.dispose()` を呼び、コンポーネントが作ったもの（追加した `Mesh`・子のエンティティなど）を片付けます。 |
| `on( event: string, cb: ( ...args: any[] ) => void ): void` | イベントを受け取る関数を登録します。`once` は1回だけ受け取り、`off` は登録を外します。`dispose` を呼ぶと、`dispose` イベントが出ます。 |

## フレームごとに呼ばれるメソッド

継承したクラスで次のメソッドを上書きすると、毎フレーム呼ばれます。どれも `protected` で、引数は `MXP.ComponentUpdateEvent` です。`enabled` が `false` のときは呼ばれません。

| メソッド | 呼ばれるとき |
| --- | --- |
| `updateImpl( event )` | フレームの更新で、エンティティの位置・回転・拡大率から行列を作り直す前に呼ばれます。動きはここに書きます。 |
| `postUpdateImpl( event )` | シーンのすべてのコンポーネントの `updateImpl` が終わった後に呼ばれます。ほかのコンポーネントが動かした結果を使うとき（向きを最後に決めるときなど）に使います。 |
| `prepareRenderImpl( event )` | すべてのエンティティの行列を作り直した後、描画の前に呼ばれます。描画に使う値を、確定した行列から作るときに使います。 |
| `commitFrameImpl( event )` | 次のフレームの最初、`updateImpl` より前に呼ばれます。前のフレームの値を残すときに使います。 |

1フレームの中では、次の順に呼ばれます。

1. `commitFrameImpl`
2. `updateImpl`（親のエンティティから子へ順に）
3. `postUpdateImpl`
4. エンティティの行列を作り直す
5. `prepareRenderImpl`
6. 描画

## ComponentUpdateEvent

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `timeCode` | `number` | タイムラインの時刻（秒）です。再生中だけ進みます。 |
| `timeCodeFrame` | `number` | タイムラインの時刻（フレーム）です。1秒を60として数えます。 |
| `timeElapsed` | `number` | `Engine` を作ってからの経過時間（秒）です。停止中も進みます。 |
| `timeDelta` | `number` | 前のフレームからの経過時間（秒）です。停止中も進みます。 |
| `playing` | `boolean` | タイムラインを再生中かどうかです。 |
| `resolution` | `MTP.Vector` | 描画の解像度です。 |
| `renderer` | `MXP.RendererContract` | シーンを描くレンダラーです。 |

## フィールドのオプション

`field` の `opt` に渡せる値です。

| 名前 | 型 | 説明 |
| --- | --- | --- |
| `step` | `number` | 数値の欄を横にドラッグしたときに値が変わる量の目安です。 |
| `min` / `max` | `number` | 数値の下限と上限です。エディタ・シーン CLI・シーンファイルのどこから設定した値も、この範囲に丸めます。数値の配列では、要素ごとに丸めます。 |
| `int` | `boolean` | `true` にすると、数値を整数に丸めます。 |
| `label` | `string` | Property パネルに表示する名前です。省くと、パスの最後の部分を表示します。 |
| `readOnly` | `boolean` | `true` にすると、Property パネルで値を変えられなくなります。 |
| `hidden` | `boolean \| ( value ) => boolean` | `true` にすると、Property パネルに表示しません。関数を渡すと、値から表示するかを決めます。 |
| `noExport` | `boolean` | `true` にすると、シーンファイルに保存しません。 |
| `format` | `object` | 値の種類と、Property パネルでの入力の形です。次の表を見てください。 |

| `format` | 値 | Property パネルの入力 |
| --- | --- | --- |
| `{ type: 'vector' }` | 数値の配列 | 要素ごとの数値の欄 |
| `{ type: 'color' }` | 0〜1 のリニアの RGB の配列 | カラーピッカー |
| `{ type: 'select', list }` | `list` のどれか | 選択の一覧。`list` は文字列か `{ value, label }` の配列で、配列を返す関数も渡せます。 |
| `{ type: 'entity' }` | エンティティの `uuid`（文字列）か `null` | シーンのエンティティの一覧 |
| `{ type: 'array', labels? }` | 配列 | 要素ごとの欄。`labels` に、要素から表示名を返す関数を渡せます。 |

`format` を省くと、値の型（数値・真偽値・文字列）から入力の形が決まります。`getter` が関数を返すフィールドは、ボタンとして表示され、押すとその関数が呼ばれます。ボタンの文字は `label` で、省くと `Run` です。

## 動き

- コードの `addComponent` で付けたコンポーネントは、シーンファイルに保存されず、Property パネルで編集できません。保存されるのは、エディタの **Add Component** で付けたコンポーネントだけです。
- `order` は、同じエンティティに付いたコンポーネントの中での順番です。親のエンティティのコンポーネントは、`order` にかかわらず、子のエンティティのコンポーネントより先に更新されます。`order` は、コンストラクタの中で設定します。
- `timeDelta` と `timeElapsed` は、タイムラインを止めていても進みます。タイムラインの時刻から値を決めたいとき（同じ時刻ではいつも同じ見た目にしたいとき）は、`timeCode` を使います。
- `entity` 形式のフィールドの値は `uuid` です。シーンを読み込むとき、コンポーネントのコンストラクタの時点では、エンティティがまだシーンにつながっていません。`uuid` からエンティティを探すのは、`updateImpl` の中で `this.entity.getRootEntity().findEntityByUUID( uuid )` を呼んで行います。

## 関連ページ

- [コンポーネントを作成する](../../guide/component): コンポーネントのファイルを置いて、エディタで付ける手順です。
- [フィールドを足す](../../guide/field): `field` でフィールドを登録し、Property パネルで値を変える手順です。
- [Entity](./entity): コンポーネントを付けるエンティティのクラスです。
- [LookAt](../components/look-at): `postUpdateImpl` で向きを決めるコンポーネントです。
